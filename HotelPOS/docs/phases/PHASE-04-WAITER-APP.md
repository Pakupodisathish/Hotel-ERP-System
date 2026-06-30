# Phase 4 — Waiter app (first React surface) (deep dive / LLD)

> **Source of truth:** the PDF §5.1. Goal: the floor waiter's screen — see a live floor plan,
> open a table, add items with modifiers, and **fire** the order to the kitchen (which already
> works on the backend from Phase 3). Mobile form factor; speed matters ("3 taps to add a dish").
>
> Builds on Phase 3: `POST /api/orders` + the `order:new` / `table:status` socket events.

---

## 1. What Phase 4 delivers
1. A **React app** (Vite) running on **port 3000**.
2. A **Waiter page** that:
   - shows a **floor plan** — every table coloured by status (free / occupied / sent / paid),
   - lets the waiter **open a table** → see that outlet's **menu**,
   - **add items** with **modifiers** (extra spicy, no cheese),
   - **fire** the order → calls Phase 3's `POST /api/orders`,
   - updates the floor plan **live** when a `table:status` event arrives.
3. Proof: fire from the waiter screen → our Phase 3 KDS test client still receives it in <1s.

We are not building the KDS screen yet (Phase 5). Here we build the surface that *creates* orders.

---

## 2. New backend bits this phase needs
The waiter screen needs to *read* tables and the menu. Phase 3 only had `POST /api/orders`.
So we add two simple GET routes (read-only):
```
GET /api/outlets/:id/tables   → floor plan: all tables of an outlet with their status
GET /api/outlets/:id/menu     → menu items of an outlet (outlet-specific)
```
Both filter by `outlet_id` — the same isolation rule, now on reads.

---

## 3. Frontend setup (Vite + React)
```
npm create vite@latest frontend -- --template react
cd frontend && npm install
npm install socket.io-client      # to receive live events
```
- **Vite** = a fast React build tool (replaces Create React App). `npm run dev` starts a dev server.
- We set the port to **3000** in `vite.config.js`.
- `socket.io-client` lets the browser join the outlet room and receive `table:status`.

---

## 4. Folder layout (frontend)
```
frontend/
├─ vite.config.js          # set port 3000 + proxy /api to backend :5000
└─ src/
   ├─ main.jsx             # React entry point
   ├─ App.jsx              # routes: /waiter (later /kds /cashier /manager)
   ├─ lib/
   │   ├─ api.js           # tiny fetch wrapper (GET/POST helpers)
   │   └─ socket.js        # one socket.io-client connection + join(outletId)
   ├─ pages/
   │   └─ Waiter.jsx       # the whole waiter surface
   └─ components/
       ├─ FloorPlan.jsx    # grid of table tiles, coloured by status
       ├─ MenuPad.jsx      # list of menu items to add
       └─ ModifierPicker.jsx  # choose modifiers for an item
```

---

## 5. The key files, explained

### 5.1 `vite.config.js` — port + proxy
```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: { '/api': 'http://localhost:5000' }, // calls to /api go to the backend
  },
});
```
- `port: 3000` — our chosen frontend port.
- `proxy` — when the React app calls `/api/...`, Vite forwards it to the backend on :5000. This
  avoids hard-coding `http://localhost:5000` everywhere and sidesteps CORS in dev.

### 5.2 `lib/api.js` — fetch helpers
```js
export async function get(path) {
  const res = await fetch(path);
  return res.json();
}
export async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}
```
- Thin wrappers so pages don't repeat `fetch` boilerplate. `get('/api/outlets/1/menu')` etc.

### 5.3 `lib/socket.js` — one shared socket
```js
import { io } from 'socket.io-client';
const socket = io('http://localhost:5000');     // one connection for the app
export function joinOutlet(outletId) {
  socket.emit('join', { outletId });             // join the outlet room
}
export default socket;
```
- One socket connection, reused everywhere. `joinOutlet(1)` puts this browser in `outlet:1` so it
  receives that outlet's live events.

### 5.4 `pages/Waiter.jsx` — the surface (logic explained)
The page holds a little state and wires everything:
```jsx
const OUTLET_ID = 1;          // mocked "logged-in waiter is in outlet 1"
const WAITER_ID = 1;

const [tables, setTables] = useState([]);   // floor plan
const [menu, setMenu]     = useState([]);   // this outlet's menu
const [openTable, setOpenTable] = useState(null);  // which table we're ordering for
const [cart, setCart]     = useState([]);   // items chosen before firing

// On load: fetch tables + menu, join the outlet room, listen for live table updates.
useEffect(() => {
  get(`/api/outlets/${OUTLET_ID}/tables`).then(setTables);
  get(`/api/outlets/${OUTLET_ID}/menu`).then(setMenu);
  joinOutlet(OUTLET_ID);
  socket.on('table:status', ({ tableId, status }) => {
    setTables(prev => prev.map(t => t.id === tableId ? { ...t, status } : t));
  });
  return () => socket.off('table:status');   // cleanup on unmount
}, []);

// Fire the order → Phase 3 endpoint. uuid is generated here (idempotency key).
async function fire() {
  await post('/api/orders', {
    uuid: crypto.randomUUID(),
    outletId: OUTLET_ID, tableId: openTable.id, waiterId: WAITER_ID,
    items: cart.map(c => ({ menuItemId: c.id, qty: c.qty, modifiers: c.modifiers })),
  });
  setCart([]); setOpenTable(null);    // reset after firing
}
```
**What to notice:**
- `useState` holds the screen's data; `useEffect` runs once on load to fetch + subscribe.
- `crypto.randomUUID()` makes the order's idempotency key **on the device** — exactly the offline
  story from Phase 3.
- When a `table:status` event arrives, we update just that table in state → the floor plan re-colours
  live, no refresh. This is "honest about state".

### 5.5 `components/FloorPlan.jsx` — coloured tiles
```jsx
const COLOR = { free:'#e8f5e9', occupied:'#fff8e1', sent:'#e3f2fd', paid:'#fce4ec' };
export default function FloorPlan({ tables, onOpen }) {
  return (
    <div className="floor">
      {tables.map(t => (
        <button key={t.id} style={{ background: COLOR[t.status] }}
                onClick={() => onOpen(t)}>
          <b>{t.label}</b><span>{t.status}</span>
        </button>
      ))}
    </div>
  );
}
```
- Each table is a big tappable tile; colour = status. Tap → open it to start an order.

---

## 6. The waiter flow (what the demo shows)
```
1. Screen loads → floor plan (all tables 'free') + we're in outlet:1 room.
2. Tap table T5 → it opens; menu appears.
3. Tap "Paneer Tikka" → add to cart. Tap "Extra spicy" modifier.
4. Tap FIRE → POST /api/orders → backend saves + emits order:new.
5. Floor plan flips T5 to 'sent' (blue) live via table:status.
6. (Phase 5) the KDS shows the ticket.
```
Target: open → add → fire in **under 30 seconds**, 3 taps to add a dish (PDF §5.1 / demo §8).

---

## 7. Design principle for this screen (PDF)
"Speed over features… one-handed… 3 taps." So: big tiles, big menu buttons, a always-visible FIRE
button. Plain high-contrast CSS, mobile width (resize browser to a phone shape to demo). Clarity, not
decoration.

---

## 8. Phase 4 checklist
- [ ] GET tables + GET menu routes added and filter by outlet_id.
- [ ] Vite app on :3000 with /api proxy to :5000.
- [ ] Floor plan renders tables coloured by status.
- [ ] Open table → menu → add item + modifier → FIRE → 201.
- [ ] Firing flips the table to 'sent' live (table:status event).
- [ ] I can explain useState, useEffect, and where the uuid is generated.
