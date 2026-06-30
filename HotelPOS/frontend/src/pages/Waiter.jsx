// pages/Waiter.jsx — floor plan → open table → see existing items + live status,
// add more items with modifiers and qty → send to kitchen.

import { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import socket, { joinOutlet } from '../lib/socket';
import FloorPlan from '../components/FloorPlan';
import MenuPad from '../components/MenuPad';
import TopBar from '../components/TopBar';
import { getUser } from '../lib/auth';

const MODIFIERS = ['Extra spicy', 'No onion', 'Extra cheese'];

// How each kitchen status looks to the waiter.
const ITEM_STATUS = {
  new:       { label: 'Sent ✓',    cls: 'bg-blue-100 text-blue-700 border-blue-200' },
  preparing: { label: 'Preparing', cls: 'bg-amber-100 text-amber-700 border-amber-200' },
  ready:     { label: 'Ready ✓',   cls: 'bg-green-100 text-green-700 border-green-200' },
  completed: { label: 'Served',    cls: 'bg-gray-100 text-gray-500 border-gray-200' },
};

export default function Waiter() {
  const user = getUser();
  const OUTLET_ID = user.outletId;
  const WAITER_ID = user.id;

  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [openTable, setOpenTable] = useState(null);
  const [cart, setCart] = useState([]);
  const [activeItems, setActiveItems] = useState([]); // items already fired on this table
  const [firing, setFiring] = useState(false);        // loading state for SEND button

  useEffect(() => {
    get(`/api/outlets/${OUTLET_ID}/tables`).then(setTables);
    get(`/api/outlets/${OUTLET_ID}/menu`).then(setMenu);
    joinOutlet(OUTLET_ID);

    const onStatus = ({ tableId, status }) =>
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status } : t)));
    socket.on('table:status', onStatus);

    const onFreed = ({ tableId }) =>
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status: 'free' } : t)));
    socket.on('table:freed', onFreed);

    // Live per-item status: update the badge on the table the waiter is viewing.
    const onItemStatus = ({ orderItemId, status }) =>
      setActiveItems((prev) => prev.map((it) => (it.id === orderItemId ? { ...it, status } : it)));
    socket.on('item:status', onItemStatus);

    return () => {
      socket.off('table:status', onStatus);
      socket.off('table:freed', onFreed);
      socket.off('item:status', onItemStatus);
    };
  }, []);

  // Open a table → load whatever is already ordered on it (with kitchen status).
  async function openTableHandler(table) {
    setOpenTable(table);
    setCart([]);
    const active = await get(`/api/orders/table/${table.id}/active`);
    setActiveItems(active?.items || []);
  }

  function addToCart(item) {
    // If same item already in cart, just bump qty.
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.id === item.id);
      if (idx !== -1) {
        return prev.map((l, i) => i === idx ? { ...l, qty: l.qty + 1 } : l);
      }
      return [...prev, { ...item, qty: 1, modifiers: [] }];
    });
  }

  function changeQty(index, delta) {
    setCart((prev) =>
      prev
        .map((l, i) => i === index ? { ...l, qty: Math.max(1, l.qty + delta) } : l)
        .filter((l) => l.qty > 0)
    );
  }

  function removeFromCart(index) {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }

  function toggleModifier(index, name) {
    setCart((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line;
        const has = line.modifiers.some((m) => m.name === name);
        return {
          ...line,
          modifiers: has
            ? line.modifiers.filter((m) => m.name !== name)
            : [...line.modifiers, { name, price_delta: 0 }],
        };
      })
    );
  }

  const cartTotal = cart.reduce((s, l) => s + Number(l.price) * l.qty, 0);

  // Send the order, then refresh the table's items so the waiter SEES them (status: Sent).
  async function fire() {
    if (cart.length === 0 || firing) return;
    setFiring(true);
    try {
      await post('/api/orders', {
        uuid: crypto.randomUUID(),
        outletId: OUTLET_ID,
        tableId: openTable.id,
        waiterId: WAITER_ID,
        items: cart.map((c) => ({ menuItemId: c.id, qty: c.qty, modifiers: c.modifiers })),
      });
      setCart([]);
      const active = await get(`/api/orders/table/${openTable.id}/active`);
      setActiveItems(active?.items || []);
    } finally {
      setFiring(false);
    }
  }

  // ---------- VIEW 1: floor plan ----------
  if (!openTable) {
    return (
      <div className="min-h-screen bg-slate-50">
        <TopBar role="Waiter" outlet={user.outletName} />
        <div className="max-w-md mx-auto p-4">
          <p className="text-sm text-slate-500 mb-4">
            Tap a table to open it
          </p>
          <FloorPlan tables={tables} onOpen={openTableHandler} />
        </div>
      </div>
    );
  }

  // ---------- VIEW 2: ordering for an open table ----------
  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      <TopBar role="Waiter" outlet={user.outletName} right={
        <button
          onClick={() => { setOpenTable(null); setCart([]); setActiveItems([]); }}
          className="text-sm bg-white/20 rounded-full px-3 py-1"
        >
          ← Floor plan
        </button>
      } />
      <div className="max-w-md mx-auto p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">Table {openTable.label}</h1>
          <span className={`text-xs px-2 py-1 rounded-full border font-medium ${
            ITEM_STATUS[openTable.status]?.cls || 'bg-gray-100 text-gray-600 border-gray-200'
          }`}>{openTable.status}</span>
        </div>

        {/* What's already on this table + live kitchen status */}
        {activeItems.length > 0 && (
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-slate-600 mb-2">
              On this table ({activeItems.length} item{activeItems.length !== 1 ? 's' : ''})
            </h2>
            <div className="flex flex-col gap-2">
              {activeItems.map((it) => {
                const s = ITEM_STATUS[it.status] || ITEM_STATUS.new;
                return (
                  <div key={it.id} className="flex justify-between items-center rounded-xl border bg-white p-3 shadow-sm">
                    <div>
                      <div className="font-medium text-slate-800">{it.qty}× {it.name}</div>
                      {it.modifiers?.length > 0 && (
                        <div className="text-xs text-slate-400 mt-0.5">
                          {it.modifiers.map((m) => m.name).join(', ')}
                        </div>
                      )}
                    </div>
                    <span className={`text-xs font-bold px-2 py-1 rounded-full border ${s.cls}`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <h2 className="text-sm font-semibold text-slate-600 mb-2">Add items</h2>
        <MenuPad menu={menu} onAdd={addToCart} />

        {/* Cart */}
        {cart.length > 0 && (
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-slate-700">New order</h2>
              <span className="text-sm font-bold text-slate-700">₹{cartTotal.toFixed(2)}</span>
            </div>
            <div className="flex flex-col gap-2">
              {cart.map((line, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="flex justify-between items-center">
                    {/* Qty stepper */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => changeQty(i, -1)}
                        className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 font-bold hover:bg-slate-100 active:scale-95 transition"
                      >−</button>
                      <span className="w-5 text-center font-semibold">{line.qty}</span>
                      <button
                        onClick={() => changeQty(i, +1)}
                        className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 font-bold hover:bg-slate-100 active:scale-95 transition"
                      >+</button>
                    </div>
                    <span className="font-semibold text-slate-800 flex-1 px-3">{line.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600 text-sm">₹{(line.price * line.qty).toFixed(2)}</span>
                      <button
                        onClick={() => removeFromCart(i)}
                        className="w-6 h-6 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition text-lg leading-none"
                      >×</button>
                    </div>
                  </div>

                  {/* Modifier chips */}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {MODIFIERS.map((m) => {
                      const active = line.modifiers.some((x) => x.name === m);
                      return (
                        <button key={m} onClick={() => toggleModifier(i, m)}
                          className={`text-xs px-2.5 py-1 rounded-full border transition ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-300 hover:border-indigo-400'
                          }`}>
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Always-visible send button (fixed at bottom for one-handed use) */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/95 backdrop-blur border-t border-slate-200 shadow-lg">
        <button
          onClick={fire}
          disabled={cart.length === 0 || firing}
          className="w-full max-w-md mx-auto flex items-center justify-center gap-2 rounded-xl
                     bg-indigo-600 disabled:bg-slate-300 text-white
                     text-lg font-bold py-4 active:scale-[0.99] transition disabled:cursor-not-allowed"
        >
          {firing ? (
            <>
              <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Sending…
            </>
          ) : (
            <>
              🚀 SEND TO KITCHEN
              {cart.length > 0 && (
                <span className="ml-1 text-sm font-normal opacity-80">
                  · {cart.reduce((s, l) => s + l.qty, 0)} item{cart.reduce((s, l) => s + l.qty, 0) !== 1 ? 's' : ''} · ₹{cartTotal.toFixed(2)}
                </span>
              )}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
