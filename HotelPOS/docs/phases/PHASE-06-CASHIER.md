# Phase 6 — Cashier terminal (full developer LLD)

> **Source of truth:** PDF §5.3. This doc contains the **complete code** for every file plus the
> **logic, edge cases, and reasoning** — read it as a developer, not a summary.
>
> Scope of this phase: list open tables → pull an itemised **check** (CGST+SGST) → **split** →
> **pay** (mock) → **receipt** → mark **paid** → **free the table live** on the waiter → **Z-report**.

---

## 0. Data flow (one picture)

```
                    ┌────────────────────── backend ──────────────────────┐
/cashier (React)    │  routes/cashier.js          services/billing.service │
   │                │       │                           │                   │
   │ GET open-tables│───────► open tables query ────────┤                   │
   │ GET check ─────│───────► buildCheck(orderId) ───────► reads Order+Items │
   │ POST pay ──────│───────► create Payment ─────────────► (re)compute paid │
   │                │             │ if fully paid:                           │
   │                │             │   order.status='paid', table.status='paid'
   │                │             │   emitToOutlet('table:freed')            │
   │                │             ▼                                          │
   └── receipt ◄────┤        Payment rows (split = many rows per order)      │
                    └──────────────────────────────────────────────────────┘
                                    │ table:freed
                                    ▼
                          Waiter.jsx flips table → 'free'
```

---

## 1. The money model (read this first)

**A "check" is never stored.** There is no `bills` table. The check is a **pure function** of the
order's items + the GST rate, computed on every request. Benefits: always reflects the current order;
no stale totals; nothing to keep in sync.

**Prices come from the DB, never the client.** The request only sends an order id. The server reads
the real `menu_items.price`. A tampered client cannot under/over-charge.

**Money is `DECIMAL` in the DB but arrives as a string in JS.** Sequelize returns `DECIMAL` columns
as **strings** (`"250.00"`) to avoid float precision loss. So in JS we must `Number(...)` before
arithmetic, and round the final values with a money-safe round. We centralise that.

```js
// a money-safe round to 2 decimals (avoids 6.249999 type float errors)
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
```

---

## 2. `services/billing.service.js` — the full code

```js
// services/billing.service.js — all bill math in one place (no HTTP, no sockets).
const db = require('../models');

const GST_RATE = 0.05;                 // food GST = 5% total
const CGST_RATE = GST_RATE / 2;        // 2.5% central
const SGST_RATE = GST_RATE / 2;        // 2.5% state
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Build an itemised check for ONE order.
// Returns: { orderId, tableId, table, items[], subtotal, cgst, sgst, total, paid, balance }
async function buildCheck(orderId) {
  const order = await db.Order.findByPk(orderId, {
    include: [
      { model: db.OrderItem, include: [{ model: db.MenuItem, attributes: ['name', 'price'] }] },
      { model: db.DiningTable, attributes: ['id', 'label'] },
      { model: db.Payment },
    ],
  });
  if (!order) throw new Error('Order not found');

  // Per-item line totals. Price comes from the DB MenuItem, not the client.
  const items = order.OrderItems.map((it) => {
    const base = Number(it.MenuItem.price);                       // "250.00" -> 250
    const mods = (it.modifiers || []).reduce(                     // sum modifier deltas
      (s, m) => s + Number(m.price_delta || 0), 0);
    const lineTotal = round2((base + mods) * it.qty);
    return {
      id: it.id,
      name: it.MenuItem.name,
      qty: it.qty,
      unitPrice: round2(base + mods),
      modifiers: it.modifiers || [],
      lineTotal,
    };
  });

  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const cgst = round2(subtotal * CGST_RATE);
  const sgst = round2(subtotal * SGST_RATE);
  const total = round2(subtotal + cgst + sgst);

  // How much has already been paid (sum of Payment rows — supports split bills).
  const paid = round2((order.Payments || []).reduce((s, p) => s + Number(p.amount), 0));
  const balance = round2(total - paid);

  return {
    orderId: order.id,
    tableId: order.DiningTable?.id,
    table: order.DiningTable?.label,
    items, subtotal, cgst, sgst, total, paid, balance,
  };
}

// End-of-night Z-report for an outlet: totals grouped by payment method + reconcile check.
async function zreport(outletId) {
  // All payments today for this outlet (join Payment -> Order to filter by outlet).
  const orders = await db.Order.findAll({
    where: { outlet_id: outletId, status: 'paid' },
    include: [{ model: db.Payment }],
  });

  const byMethod = { cash: 0, card: 0, upi: 0 };
  let collected = 0;
  for (const o of orders) {
    for (const p of o.Payments) {
      byMethod[p.method] = round2(byMethod[p.method] + Number(p.amount));
      collected = round2(collected + Number(p.amount));
    }
  }

  // Reconcile: does collected money equal the sum of each paid order's computed total?
  let billed = 0;
  for (const o of orders) {
    const check = await buildCheck(o.id);
    billed = round2(billed + check.total);
  }

  return {
    orderCount: orders.length,
    byMethod,
    collected,
    billed,
    reconciled: Math.abs(collected - billed) < 0.01,   // float-safe equality
  };
}

module.exports = { buildCheck, zreport, round2 };
```

**Logic notes / edge cases:**
- `buildCheck` is reused by the check route, the pay route (to know the balance), and the Z-report —
  one source of truth for totals.
- `Number(it.MenuItem.price)` — the DECIMAL-as-string gotcha. Forgetting this gives `"250" + 6.25`
  = `"2506.25"` string-concatenation bugs.
- `balance` lets split payments work: each payment reduces the balance; the order is settled when
  `balance <= 0`.
- `reconciled` uses `< 0.01` not `=== 0` because float sums can be off by a hair.

---

## 3. `routes/cashier.js` — the full code

```js
// routes/cashier.js — cashier REST endpoints. Thin: parse request, call service, emit, respond.
const express = require('express');
const router = express.Router();
const db = require('../models');
const { buildCheck, zreport } = require('../services/billing.service');
const { emitToOutlet } = require('../sockets/io');

// GET /api/cashier/outlet/:id/open-tables
// Tables that currently have an unpaid (open/sent/served) order.
router.get('/outlet/:id/open-tables', async (req, res) => {
  try {
    const orders = await db.Order.findAll({
      where: { outlet_id: req.params.id, status: ['open', 'sent', 'served'] },
      include: [{ model: db.DiningTable, attributes: ['id', 'label'] }],
      order: [['createdAt', 'ASC']],
    });
    // Shape: one row per open order with its table.
    res.json(orders.map((o) => ({
      orderId: o.id,
      tableId: o.DiningTable?.id,
      table: o.DiningTable?.label,
    })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/cashier/orders/:id/check — itemised bill with CGST+SGST+total+balance.
router.get('/orders/:id/check', async (req, res) => {
  try {
    res.json(await buildCheck(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cashier/orders/:id/pay  body: { method, amount, splitGroup }
// Records ONE payment. If the bill is now fully covered, close the order + free the table.
router.post('/orders/:id/pay', async (req, res) => {
  try {
    const { method, amount, splitGroup = 1 } = req.body;
    const orderId = req.params.id;

    // 1) Record this payment (one row — split bills produce several rows).
    await db.Payment.create({
      order_id: orderId, method, amount, split_group: splitGroup,
    });

    // 2) Recompute the balance after this payment.
    const check = await buildCheck(orderId);

    let freed = false;
    if (check.balance <= 0) {
      // 3) Fully paid → close the order and free the table.
      await db.Order.update({ status: 'paid' }, { where: { id: orderId } });
      await db.DiningTable.update({ status: 'paid' }, { where: { id: check.tableId } });

      // 4) Tell the outlet room → the waiter frees the table on the floor plan.
      const order = await db.Order.findByPk(orderId, { attributes: ['outlet_id'] });
      emitToOutlet(order.outlet_id, 'table:freed', { tableId: check.tableId });
      freed = true;
    }

    // 5) Return a receipt snapshot (the check + this payment).
    res.json({ receipt: check, payment: { method, amount, splitGroup }, freed });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/cashier/outlet/:id/zreport
router.get('/outlet/:id/zreport', async (req, res) => {
  try {
    res.json(await zreport(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
```

Mount in `index.js`:
```js
const cashierRoutes = require('./routes/cashier');
app.use('/api/cashier', cashierRoutes);
```

**Logic notes:**
- The table is set to `'paid'` (not directly `'free'`) so the floor-plan briefly shows it was settled;
  the waiter listener flips it to `'free'` on `table:freed`. (You could also set `'free'` directly —
  design choice; `'paid'` keeps an honest intermediate state.)
- `check.balance <= 0` is the "fully paid" test — works for a single payment or the last of N splits.
- The receipt is just the computed check + the payment; no separate receipt storage needed.

---

## 4. Splitting — the logic (no extra backend needed)

Splitting is a **frontend concern over the same pay endpoint.** The backend already accepts one
payment at a time and tracks the running balance, so:

- **Even split into N:** `perGuest = round2(total / N)`. Call `POST pay` N times, each with
  `amount = perGuest`, `splitGroup = 1..N`, `method` chosen per guest. The last payment drives
  `balance <= 0` → table frees.
- **Rounding the last share:** `total / N` may not divide evenly (e.g. 262.50 / 3 = 87.50 ✓, but
  100 / 3 = 33.33×3 = 99.99). Fix: last guest pays `total - (perGuest * (N-1))` so the sum is exact.

```js
// frontend split helper
function evenShares(total, n) {
  const per = Math.round((total / n) * 100) / 100;
  const shares = Array(n).fill(per);
  shares[n - 1] = Math.round((total - per * (n - 1)) * 100) / 100; // absorb rounding
  return shares;
}
```

> Interview line: "Split is N payments against one order. The backend tracks balance, so I don't need
> a split table — each guest is a Payment row with a split_group, and I fix the last share so the sum
> is exact to the paisa."

---

## 5. Frontend — `pages/Cashier.jsx` (full code)

```jsx
import { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import CheckView from '../components/CheckView';
import SplitModal from '../components/SplitModal';
import Receipt from '../components/Receipt';

const OUTLET_ID = 1;

export default function Cashier() {
  const [openTables, setOpenTables] = useState([]);
  const [check, setCheck] = useState(null);      // the pulled bill
  const [splitting, setSplitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  // Load open tables (and refresh after a payment).
  function loadOpen() {
    get(`/api/cashier/outlet/${OUTLET_ID}/open-tables`).then(setOpenTables);
  }
  useEffect(loadOpen, []);

  // Pull a table's check.
  async function openCheck(orderId) {
    setReceipt(null);
    setCheck(await get(`/api/cashier/orders/${orderId}/check`));
  }

  // Pay the whole bill in one go (single payer).
  async function payFull(method) {
    const r = await post(`/api/cashier/orders/${check.orderId}/pay`, {
      method, amount: check.balance, splitGroup: 1,
    });
    finishPayment(r);
  }

  // Pay as an even split across N guests (sequential payments).
  async function paySplit(n, method) {
    const shares = evenShares(check.total, n);
    let r;
    for (let i = 0; i < n; i++) {
      r = await post(`/api/cashier/orders/${check.orderId}/pay`, {
        method, amount: shares[i], splitGroup: i + 1,
      });
    }
    setSplitting(false);
    finishPayment(r);
  }

  function finishPayment(r) {
    setReceipt(r.receipt);     // show receipt
    setCheck(null);            // close the check view
    loadOpen();                // refresh open tables (paid one is gone)
  }

  // ---- views ----
  if (receipt) return <Receipt receipt={receipt} onDone={() => setReceipt(null)} />;

  if (check) return (
    <div className="max-w-lg mx-auto p-4">
      <CheckView check={check} />
      <div className="flex gap-2 mt-4">
        {['cash', 'card', 'upi'].map((m) => (
          <button key={m} onClick={() => payFull(m)}
            className="flex-1 py-3 rounded-lg bg-green-600 text-white font-bold uppercase">{m}</button>
        ))}
      </div>
      <button onClick={() => setSplitting(true)}
        className="w-full mt-2 py-3 rounded-lg border font-semibold">Split bill</button>
      <button onClick={() => setCheck(null)} className="w-full mt-2 text-gray-500">← Back</button>
      {splitting && <SplitModal total={check.total} onSplit={paySplit} onClose={() => setSplitting(false)} />}
    </div>
  );

  return (
    <div className="max-w-lg mx-auto p-4">
      <h1 className="text-xl font-bold mb-3">Cashier · Rooftop Bar</h1>
      <h2 className="text-sm text-gray-500 mb-2">Open tables</h2>
      {openTables.length === 0 && <p className="text-gray-400">No open tables.</p>}
      <div className="flex flex-col gap-2">
        {openTables.map((t) => (
          <button key={t.orderId} onClick={() => openCheck(t.orderId)}
            className="flex justify-between p-4 rounded-lg border bg-white">
            <span className="font-bold">{t.table}</span><span className="text-gray-500">View check →</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function evenShares(total, n) {
  const per = Math.round((total / n) * 100) / 100;
  const shares = Array(n).fill(per);
  shares[n - 1] = Math.round((total - per * (n - 1)) * 100) / 100;
  return shares;
}
```

---

## 6. Frontend — the three components (full code)

```jsx
// components/CheckView.jsx — the itemised bill.
export default function CheckView({ check }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <h2 className="text-lg font-bold mb-2">Table {check.table}</h2>
      {check.items.map((i) => (
        <div key={i.id} className="flex justify-between text-sm py-1">
          <span>{i.qty}× {i.name}
            {i.modifiers.map((m) => <em key={m.name} className="text-gray-400"> · {m.name}</em>)}
          </span>
          <span>₹{i.lineTotal.toFixed(2)}</span>
        </div>
      ))}
      <hr className="my-2" />
      <Row label="Subtotal" v={check.subtotal} />
      <Row label="CGST (2.5%)" v={check.cgst} />
      <Row label="SGST (2.5%)" v={check.sgst} />
      <div className="flex justify-between font-bold text-lg mt-1">
        <span>TOTAL</span><span>₹{check.total.toFixed(2)}</span>
      </div>
    </div>
  );
}
const Row = ({ label, v }) => (
  <div className="flex justify-between text-sm text-gray-600"><span>{label}</span><span>₹{v.toFixed(2)}</span></div>
);
```

```jsx
// components/SplitModal.jsx — choose number of guests + method, then even-split.
import { useState } from 'react';
export default function SplitModal({ total, onSplit, onClose }) {
  const [n, setN] = useState(2);
  const per = (total / n);
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-5 w-full max-w-sm">
        <h3 className="font-bold mb-2">Split ₹{total.toFixed(2)}</h3>
        <div className="flex items-center gap-3 my-3">
          <button onClick={() => setN(Math.max(2, n - 1))} className="px-3 py-1 border rounded">−</button>
          <span className="text-lg font-bold">{n} guests</span>
          <button onClick={() => setN(n + 1)} className="px-3 py-1 border rounded">+</button>
        </div>
        <p className="text-sm text-gray-600 mb-3">≈ ₹{per.toFixed(2)} each</p>
        <div className="flex gap-2">
          {['cash', 'card', 'upi'].map((m) => (
            <button key={m} onClick={() => onSplit(n, m)}
              className="flex-1 py-2 rounded bg-green-600 text-white uppercase text-sm">{m}</button>
          ))}
        </div>
        <button onClick={onClose} className="w-full mt-3 text-gray-500 text-sm">Cancel</button>
      </div>
    </div>
  );
}
```

```jsx
// components/Receipt.jsx — shown after payment.
export default function Receipt({ receipt, onDone }) {
  return (
    <div className="max-w-sm mx-auto p-4 text-center">
      <div className="rounded-xl border bg-white p-5 text-left">
        <h2 className="text-center font-bold text-lg">RECEIPT · {receipt.table}</h2>
        <hr className="my-2" />
        {receipt.items.map((i) => (
          <div key={i.id} className="flex justify-between text-sm">
            <span>{i.qty}× {i.name}</span><span>₹{i.lineTotal.toFixed(2)}</span>
          </div>
        ))}
        <hr className="my-2" />
        <div className="flex justify-between text-sm"><span>CGST</span><span>₹{receipt.cgst.toFixed(2)}</span></div>
        <div className="flex justify-between text-sm"><span>SGST</span><span>₹{receipt.sgst.toFixed(2)}</span></div>
        <div className="flex justify-between font-bold"><span>TOTAL</span><span>₹{receipt.total.toFixed(2)}</span></div>
        <p className="text-center text-green-600 font-bold mt-2">PAID</p>
      </div>
      <button onClick={onDone} className="mt-4 px-6 py-2 bg-gray-900 text-white rounded-lg">Done</button>
    </div>
  );
}
```

---

## 7. The one waiter change (free the table live)

```js
// Waiter.jsx — add inside the existing useEffect, next to the table:status listener:
const onFreed = ({ tableId }) =>
  setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status: 'free' } : t)));
socket.on('table:freed', onFreed);
// and in cleanup: socket.off('table:freed', onFreed);
```

`App.jsx`: replace the `/cashier` placeholder with `<Cashier />`.

---

## 8. Test plan (what we'll run)
```
1. Fire an order for T2 from the waiter.
2. GET /api/cashier/outlet/1/open-tables   → T2 listed.
3. GET /api/cashier/orders/:id/check        → subtotal 250, cgst 6.25, sgst 6.25, total 262.50.
4. POST pay {upi, 262.50}                    → balance 0, freed:true, table:freed emitted.
5. Waiter floor plan: T2 → green 'free'.
6. GET zreport                               → upi: 262.50, reconciled: true.
Split variant: POST pay twice (131.25 each) → frees only on the 2nd; reconciled true.
```

## 9. Phase 6 checklist
- [ ] billing.service: buildCheck + zreport, DECIMAL-as-string handled, money-safe round.
- [ ] cashier routes: open-tables, check, pay, zreport.
- [ ] pay records Payment; full payment closes order + frees table + emits table:freed.
- [ ] split = N sequential payments; last share absorbs rounding.
- [ ] Cashier UI: open tables → check → pay/split → receipt.
- [ ] Waiter frees table live on table:freed.
- [ ] Z-report groups by method + reconciled flag.
```
