# Phase 5 — Kitchen Display (KDS) (deep dive / LLD)

> **Source of truth:** the PDF §5.2. Goal: the kitchen's screen. New tickets arrive **live**, each
> ticket **ages visually** (colour escalates the longer it waits), and the chef **bumps** a ticket
> when done — **touch-free** (big target). When bumped, the status flows back to the waiter so the
> waiter never has to ask the kitchen.
>
> Builds on Phase 3 (the `order:new` event already fires) and Phase 4 (the waiter creates orders).

---

## 1. What Phase 5 delivers
1. A **KDS page** (`/kds`) for a large screen:
   - shows existing open tickets on load, and **new ones appear live** (`order:new`),
   - each ticket card **ages**: green → amber → red as time passes,
   - a big **BUMP** button advances the ticket: New → Preparing → Ready → Completed,
   - bumping pushes the new status back to the **waiter** (`item:status`).
2. Backend: one new route to change an item's status, plus a route to load current tickets.
3. Proof: send an order from the waiter (Phase 4) → it appears on the KDS instantly → bump it →
   the waiter's screen shows the item status change.

---

## 2. The data already exists — we mostly *display* it
Phase 3 already saves `OrderItem` rows with:
- `status` = `new | preparing | ready | completed` (the KDS lifecycle),
- `fired_at` = when the kitchen received it (the clock for aging).

So the KDS is largely a **view** over order items, plus a button that flips `status`.

---

## 3. New backend bits

### 3.1 GET current tickets (load on mount)
The KDS must show tickets that are already open when it loads (not only ones that arrive after).
```
GET /api/outlets/:id/tickets
→ all OrderItems for this outlet whose order is still active (status != completed),
  each with its dish name + table label, so the card can render fully.
```
Filtered by `outlet_id` (isolation).

### 3.2 PATCH an item's status (the bump)
```
PATCH /api/order-items/:id   body: { status }
→ update that OrderItem's status (and completed_at if completed)
→ emit 'item:status' to the outlet room so BOTH the KDS and the waiter update.
```

### 3.3 New socket event
```
server → room : 'item:status'  { orderItemId, status, tableId }
```
The KDS uses it to move a card; the **waiter** uses it to show per-item progress
("reached kitchen → preparing → ready") without contacting the kitchen.

---

## 4. The bump lifecycle (what the button does)
A ticket advances one step each press:
```
new  ──bump──►  preparing  ──bump──►  ready  ──bump──►  completed (leaves the screen)
```
- The chef taps once to acknowledge (preparing), again when plated (ready), again to clear (completed).
- We compute the *next* status from the current one and PATCH it.

---

## 5. Aging — how colour escalates (the visual the PDF asks for)
Each card knows its `fired_at`. We compute how long it has waited and pick a colour:
```
age = now - fired_at
age < 5 min   → green   (fresh)
5–10 min      → amber   (getting old)
> 10 min      → red + pulse  (waited longer than expected — highlight)
```
**How it updates by itself:** a small timer (`useAging` hook) ticks every second and forces a
re-render, so the colour escalates on its own without anything new from the server. That is "the chef
knows how long a ticket has waited."

---

## 6. Files we build

### 6.1 `lib/useAging.js` — a timer hook
```js
import { useState, useEffect } from 'react';
// Returns a number that increments every second, so components using it re-render
// once per second (used to recompute ticket age/colour).
export function useTick(ms = 1000) {
  const [, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}
```
- A "tick" that re-renders every second. The card reads `fired_at` and recomputes colour each tick.

### 6.2 `components/TicketCard.jsx` — one ticket
```jsx
function ageColor(firedAt) {
  const mins = (Date.now() - new Date(firedAt)) / 60000;
  if (mins > 10) return 'bg-red-100 border-red-500 animate-pulse';
  if (mins > 5)  return 'bg-amber-100 border-amber-500';
  return 'bg-green-100 border-green-500';
}
export default function TicketCard({ ticket, onBump }) {
  const mins = Math.floor((Date.now() - new Date(ticket.fired_at)) / 60000);
  return (
    <div className={`rounded-xl border-4 p-4 ${ageColor(ticket.fired_at)}`}>
      <div className="flex justify-between">
        <span className="text-2xl font-bold">{ticket.table}</span>
        <span className="text-lg">{mins}m</span>
      </div>
      <div className="text-xl mt-1">{ticket.qty}× {ticket.name}</div>
      {ticket.modifiers?.map(m => <span key={m.name} className="text-sm">• {m.name}</span>)}
      <div className="mt-2 uppercase text-sm">{ticket.status}</div>
      {/* Big touch-free bump target */}
      <button onClick={() => onBump(ticket)}
        className="mt-3 w-full py-6 text-2xl font-bold bg-gray-900 text-white rounded-lg">
        BUMP ▸ {nextStatus(ticket.status)}
      </button>
    </div>
  );
}
```
- Huge text (readable from 2 m). The **BUMP** button is a big full-width target (touch-free).
- Colour comes from `fired_at`; the minutes counter updates via the tick.

### 6.3 `pages/KDS.jsx` — the board
```jsx
export default function KDS() {
  useTick();                         // re-render every second for aging
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    get(`/api/outlets/${OUTLET_ID}/tickets`).then(setTickets);  // existing
    joinOutlet(OUTLET_ID);
    socket.on('order:new', (order) => addOrderTickets(order));   // live new
    socket.on('item:status', ({ orderItemId, status }) =>        // live status
      setTickets(prev => prev
        .map(t => t.id === orderItemId ? { ...t, status } : t)
        .filter(t => t.status !== 'completed')));                // drop completed
    return () => { socket.off('order:new'); socket.off('item:status'); };
  }, []);

  async function bump(ticket) {
    const status = nextStatus(ticket.status);
    await patch(`/api/order-items/${ticket.id}`, { status });    // server emits item:status
  }
  // render a grid of TicketCard...
}
```
- Loads current tickets, joins the room, listens for **new orders** and **status changes**.
- `bump()` just PATCHes; the resulting `item:status` event updates every screen (including this one).
- Completed tickets are filtered out → they leave the board.

### 6.4 `App.jsx`
Replace the `/kds` placeholder with the real `<KDS />`.

---

## 7. The full loop (waiter ↔ KDS, end to end)
```
Waiter sends order ─► order:new ─► KDS shows ticket (green)
   …time passes…  ─► ticket turns amber, then red (aging)
Chef taps BUMP    ─► PATCH /order-items/:id {preparing}
                  ─► item:status ─► KDS card updates AND waiter sees "preparing"
Chef taps BUMP x2 ─► ready ─► completed ─► card leaves the board
```
This closes the core service loop and is the centre of the demo.

---

## 8. Constraints satisfied (PDF §5.2 / §6)
- Real-time queue ✅ (`order:new`)
- Visual aging ✅ (colour by `fired_at`)
- Touch-free bump ✅ (large full-width button; can also bind a keyboard key as the
  "physical-button equivalent")
- Status shown (New/Preparing/Ready/Completed) + waiting time ✅
- Waiter always knows status without contacting kitchen ✅ (`item:status` back to waiter)

## 9. Phase 5 checklist
- [ ] GET /outlets/:id/tickets returns open items with dish + table.
- [ ] PATCH /order-items/:id updates status and emits item:status.
- [ ] KDS shows existing tickets + new ones live.
- [ ] Cards age green→amber→red on their own.
- [ ] BUMP advances status; completed tickets leave the board.
- [ ] Waiter screen reflects item:status (per-item progress).
- [ ] I can explain the useTick hook and where next-status is computed.
