# Phase 7 — Manager dashboard + Approval gate (full developer LLD)

> **Source of truth:** PDF §5.4 (manager dashboard) + §5.5 (permissions & approval). This is the
> **last surface**. Complete code + logic below.
>
> Two deliverables:
> 1. **Live summary across ≥2 outlets** — revenue, orders, top items, reconciled — from one screen,
>    phone-sized, without opening a POS terminal.
> 2. **The approval gate** — discounts/refunds are created as **pending** and **blocked** until a
>    manager approves. We build the gate, not just the flow after it.

---

## 1. Who the manager is (recap from Phase 1)
The manager is the **one identity not pinned to a single outlet**:
```
User { role:'manager', outlet_id: null, managed_outlets: [1, 2] }
```
So her dashboard reads **across** her `managed_outlets`, and her socket joins **all** those rooms
(`joinMany`) — that's how "see Hyderabad from Bengaluru" works while isolation still holds (access is
by explicit scope list).

---

## 2. Data flow

```
/manager (React)
   │  GET /api/manager/summary?outletIds=1,2
   │        → per-outlet { revenue, orders, topItems, reconciled, openTables }
   │  socket joinMany([1,2]); on order:new / table:freed → re-fetch summary (live)
   │
   │  GET  /api/approvals?outletIds=1,2&status=pending   → the queue
   │  PATCH /api/approvals/:id { status, approvedBy }     → approve / reject
   │  socket on approval:new → re-fetch queue (a cashier requested a discount)
   │
Cashier (the requester)
   │  POST /api/approvals { orderId, outletId, type:'discount', amount, requestedBy }
   │        → creates a PENDING approval, emits approval:new to the outlet room
```

---

## 3. `services/manager.service.js` — the full code

```js
// services/manager.service.js — cross-outlet live summary for the manager.
const db = require('../models');
const { buildCheck } = require('./billing.service');

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Summary for ONE outlet: revenue (paid), order counts, top-moving items, reconcile, open tables.
async function outletSummary(outletId) {
  const outlet = await db.Outlet.findByPk(outletId, { attributes: ['id', 'name'] });

  // Paid orders today (for revenue) + their payments.
  const paidOrders = await db.Order.findAll({
    where: { outlet_id: outletId, status: 'paid' },
    include: [{ model: db.Payment }],
  });

  const byMethod = { cash: 0, card: 0, upi: 0 };
  let revenue = 0;
  for (const o of paidOrders) {
    for (const p of o.Payments) {
      byMethod[p.method] = round2(byMethod[p.method] + Number(p.amount));
      revenue = round2(revenue + Number(p.amount));
    }
  }

  // Reconcile: collected vs billed (sum of each paid order's computed total).
  let billed = 0;
  for (const o of paidOrders) billed = round2(billed + (await buildCheck(o.id)).total);
  const reconciled = Math.abs(revenue - billed) < 0.01;

  // Top-moving items: count qty per menu item across ALL this outlet's order items.
  const items = await db.OrderItem.findAll({
    include: [
      { model: db.MenuItem, attributes: ['name'] },
      { model: db.Order, attributes: [], where: { outlet_id: outletId } },
    ],
  });
  const counts = {};
  for (const it of items) {
    const name = it.MenuItem?.name || 'Item';
    counts[name] = (counts[name] || 0) + it.qty;
  }
  const topItems = Object.entries(counts)
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  // Open tables (live activity indicator).
  const openTables = await db.Order.count({
    where: { outlet_id: outletId, status: ['open', 'sent', 'served'] },
  });

  return {
    outletId: outlet.id, outlet: outlet.name,
    revenue, byMethod, orderCount: paidOrders.length,
    reconciled, topItems, openTables,
  };
}

// Summary across many outlets (the manager's scope).
async function summary(outletIds) {
  return Promise.all(outletIds.map((id) => outletSummary(id)));
}

module.exports = { summary, outletSummary };
```

**Logic notes:**
- `revenue` = sum of payments on paid orders (the money actually collected).
- `reconciled` reuses `buildCheck` so the "did last night reconcile" answer is consistent with the
  cashier's Z-report.
- `topItems` = the "which items are moving" requirement — a simple group-and-count, top 5.
- `openTables` gives the dashboard a live pulse (activity right now).

---

## 4. `services/approval.service.js` — the gate logic

```js
// services/approval.service.js — the permission gate for discounts/refunds.
const db = require('../models');

// Create a PENDING approval. The discount/refund is NOT applied yet — it's blocked.
async function requestApproval({ orderId, outletId, type, amount, requestedBy }) {
  return db.Approval.create({
    order_id: orderId, outlet_id: outletId, type, amount,
    status: 'pending', requested_by: requestedBy,
  });
}

// Manager decides. On 'approved' the downstream effect could apply the discount;
// for this build, flipping status IS the gate (we record who approved + when).
async function decideApproval({ approvalId, status, approvedBy }) {
  await db.Approval.update(
    { status, approved_by: approvedBy },
    { where: { id: approvalId } }
  );
  return db.Approval.findByPk(approvalId);
}

async function listApprovals(outletIds, status = 'pending') {
  return db.Approval.findAll({
    where: { outlet_id: outletIds, status },
    order: [['createdAt', 'DESC']],
  });
}

module.exports = { requestApproval, decideApproval, listApprovals };
```

> Note: `Approval` needs an `outlet_id`. We added `requested_by`/`approved_by` in Phase 1; we add
> `outlet_id` to the model now (one line) so approvals can be scoped/queried per outlet.

---

## 5. `routes/manager.js` — full code

```js
const express = require('express');
const router = express.Router();
const { summary } = require('../services/manager.service');
const { requestApproval, decideApproval, listApprovals } = require('../services/approval.service');
const { emitToOutlet } = require('../sockets/io');

// GET /api/manager/summary?outletIds=1,2
router.get('/summary', async (req, res) => {
  try {
    const ids = String(req.query.outletIds || '').split(',').filter(Boolean).map(Number);
    res.json(await summary(ids));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/manager/approvals?outletIds=1,2&status=pending
router.get('/approvals', async (req, res) => {
  try {
    const ids = String(req.query.outletIds || '').split(',').filter(Boolean).map(Number);
    res.json(await listApprovals(ids, req.query.status || 'pending'));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH /api/manager/approvals/:id  { status, approvedBy }
router.patch('/approvals/:id', async (req, res) => {
  try {
    const { status, approvedBy } = req.body;
    const updated = await decideApproval({ approvalId: req.params.id, status, approvedBy });
    emitToOutlet(updated.outlet_id, 'approval:resolved', { id: updated.id, status });
    res.json(updated);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
```

And the **request** side (used by the cashier — this is the gate being triggered):
```js
// add to routes/cashier.js
const { requestApproval } = require('../services/approval.service');

// POST /api/cashier/orders/:id/request-discount  { amount, outletId, requestedBy }
router.post('/orders/:id/request-discount', async (req, res) => {
  try {
    const { amount, outletId, requestedBy } = req.body;
    const ap = await requestApproval({
      orderId: req.params.id, outletId, type: 'discount', amount, requestedBy,
    });
    emitToOutlet(outletId, 'approval:new', ap);   // notify the manager (in the room)
    res.status(201).json(ap);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
```

---

## 6. Model change (one line) — `models/Approval.js`
Add `outlet_id` so approvals are scoped (the association already gives `order_id`):
```js
// inside the define({...})
outlet_id: { type: DataTypes.INTEGER },
```
(We query approvals by outlet for the manager's scope.)

---

## 7. Frontend — `pages/Manager.jsx` (full code)

```jsx
import { useEffect, useState } from 'react';
import { get, patch } from '../lib/api';
import socket from '../lib/socket';
import TopBar from '../components/TopBar';
import OutletCard from '../components/OutletCard';
import ApprovalQueue from '../components/ApprovalQueue';

const OUTLET_IDS = [1, 2];           // this manager's scope (managed_outlets)
const MANAGER_ID = 6;                // seeded Sunita

export default function Manager() {
  const [cards, setCards] = useState([]);
  const [approvals, setApprovals] = useState([]);

  function loadSummary() {
    get(`/api/manager/summary?outletIds=${OUTLET_IDS.join(',')}`).then(setCards);
  }
  function loadApprovals() {
    get(`/api/manager/approvals?outletIds=${OUTLET_IDS.join(',')}&status=pending`).then(setApprovals);
  }

  useEffect(() => {
    loadSummary();
    loadApprovals();
    // Join BOTH outlet rooms → live across the chain.
    socket.emit('joinMany', { outletIds: OUTLET_IDS });
    const onChange = () => loadSummary();
    const onApproval = () => loadApprovals();
    socket.on('order:new', onChange);
    socket.on('table:freed', onChange);
    socket.on('approval:new', onApproval);
    return () => {
      socket.off('order:new', onChange);
      socket.off('table:freed', onChange);
      socket.off('approval:new', onApproval);
    };
  }, []);

  async function decide(id, status) {
    await patch(`/api/manager/approvals/${id}`, { status, approvedBy: MANAGER_ID });
    loadApprovals();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar role="Manager" accent="bg-violet-600" outlet="Taj Hyderabad" />
      <div className="max-w-md mx-auto p-4">
        {approvals.length > 0 && <ApprovalQueue approvals={approvals} onDecide={decide} />}
        <h2 className="text-sm font-semibold text-slate-500 uppercase mb-2">Outlets (live)</h2>
        <div className="flex flex-col gap-4">
          {cards.map((c) => <OutletCard key={c.outletId} c={c} />)}
        </div>
      </div>
    </div>
  );
}
```

## 8. Frontend — components (full code)

```jsx
// components/OutletCard.jsx — one outlet's live summary.
export default function OutletCard({ c }) {
  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-lg">{c.outlet}</h3>
        <span className={`text-xs px-2 py-1 rounded-full ${c.reconciled
          ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {c.reconciled ? 'reconciled ✓' : 'mismatch'}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 text-center">
        <Stat label="Revenue" value={`₹${c.revenue.toFixed(0)}`} />
        <Stat label="Orders" value={c.orderCount} />
        <Stat label="Open" value={c.openTables} />
      </div>
      <div className="mt-3">
        <div className="text-xs text-slate-500 mb-1">Top items</div>
        {c.topItems.map((t) => (
          <div key={t.name} className="flex justify-between text-sm">
            <span>{t.name}</span><span className="text-slate-500">×{t.qty}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 text-xs text-slate-400">
        Cash ₹{c.byMethod.cash.toFixed(0)} · Card ₹{c.byMethod.card.toFixed(0)} · UPI ₹{c.byMethod.upi.toFixed(0)}
      </div>
    </div>
  );
}
const Stat = ({ label, value }) => (
  <div className="rounded-lg bg-slate-50 py-2">
    <div className="text-lg font-bold">{value}</div>
    <div className="text-xs text-slate-500">{label}</div>
  </div>
);
```

```jsx
// components/ApprovalQueue.jsx — pending discount/refund requests to approve/reject.
export default function ApprovalQueue({ approvals, onDecide }) {
  return (
    <div className="mb-5">
      <h2 className="text-sm font-semibold text-amber-700 uppercase mb-2">
        Approvals needed ({approvals.length})
      </h2>
      <div className="flex flex-col gap-2">
        {approvals.map((a) => (
          <div key={a.id} className="rounded-xl border border-amber-300 bg-amber-50 p-3">
            <div className="flex justify-between">
              <span className="font-semibold capitalize">{a.type} · ₹{a.amount}</span>
              <span className="text-xs text-slate-500">order #{a.order_id}</span>
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={() => onDecide(a.id, 'approved')}
                className="flex-1 py-2 rounded bg-green-600 text-white text-sm font-bold">Approve</button>
              <button onClick={() => onDecide(a.id, 'rejected')}
                className="flex-1 py-2 rounded bg-red-600 text-white text-sm font-bold">Reject</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

## 9. Cashier trigger (the gate in action)
Add a "Request discount" button on the check view that calls
`POST /api/cashier/orders/:id/request-discount`. The manager's queue lights up via `approval:new`;
she approves; the cashier could then apply it. For the demo, showing the request → approve loop is
enough to prove the **gate** (the PDF asks for the gate, not the downstream discount maths).

## 10. Wire-up
- `index.js`: `app.use('/api/manager', require('./routes/manager'))`
- `App.jsx`: replace the `/manager` placeholder with `<Manager />`
- `models/Approval.js`: add `outlet_id`
- reseed (Approval table picks up the new column)

## 11. Test plan
```
1. GET /api/manager/summary?outletIds=1,2 → two outlet objects with revenue/orders/topItems.
2. Pay an order in outlet 1 → manager card revenue/orders update live (order:new/table:freed).
3. POST request-discount on a cashier order → manager 'Approvals needed' appears live.
4. PATCH approve → approval leaves the queue; approval:resolved emitted.
5. Confirm outlet 2 numbers are independent (isolation across the summary).
```

## 12. Phase 7 checklist
- [ ] manager.service.summary: revenue, orders, topItems, reconciled, openTables per outlet.
- [ ] manager routes: summary, list approvals, decide approval.
- [ ] cashier request-discount creates a pending approval + emits approval:new.
- [ ] Manager UI: outlet cards (live) + approval queue (approve/reject).
- [ ] joinMany puts the manager in both rooms → live across the chain.
- [ ] Approval model has outlet_id; reseeded.
- [ ] I can explain why the manager reads many outlets while isolation still holds.
```
