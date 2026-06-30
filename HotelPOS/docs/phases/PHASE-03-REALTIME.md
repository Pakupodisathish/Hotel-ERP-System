# Phase 3 — Real-time link: waiter → KDS in <1s (deep dive / LLD)

> **Source of truth:** the PDF §3 + §4 + §10. This phase = the **30%** "Real-time correctness" score —
> the single biggest. Goal: when the waiter fires an order, the kitchen sees it in **under one second**,
> and **only** the right outlet's kitchen sees it.
>
> Builds on Phase 2: the Express server (`index.js`), the models, the seed data.

---

## 1. What Phase 3 delivers
1. **Socket.IO** attached to our Express server (real-time, two-way channel).
2. **Rooms per outlet** — a client joins `outlet:<id>` and only gets that outlet's events.
3. **`POST /api/orders`** — waiter fires an order → server saves it → server **pushes** `order:new`
   to that outlet's room.
4. Proof: a "KDS" listener in outlet 1 receives the order instantly; a listener in outlet 2 does **not**.

No screens yet (those are Phase 4/5). Here we build the **pipe** and prove it works with a tiny test client.

---

## 2. The core decision: which real-time transport?
The PDF (§4 q2) explicitly asks us to pick a transport and defend it.

| Transport | How it works | Verdict |
|-----------|--------------|---------|
| **Polling** | client asks "anything new?" every X seconds | ❌ wasteful; latency = the interval; not sub-second |
| **SSE** (Server-Sent Events) | server→client stream only | ❌ one-way; the chef's *bump* (client→server) can't use it |
| **WebSocket** | a single open, two-way connection | ✅ push-based, bidirectional, sub-second — **chosen** |

We use **Socket.IO**, a library on top of WebSocket that adds **rooms**, **auto-reconnect**, and
**fallbacks** — all three we want (rooms = isolation, reconnect = offline recovery).

> **Interview line:** "WebSocket because the KDS needs *push* (no polling delay) and *two-way* (the
> chef bumps back). Socket.IO gives me rooms for free, which I use as the tenant boundary."

---

## 3. The key idea: a "room" = an outlet

Socket.IO lets a connection **join a named room**. The server can then emit an event to just that room,
and only sockets inside it receive the message.

```
        Socket.IO server
   ┌───────────────────────────┐
   │ room "outlet:1"           │   io.to('outlet:1').emit('order:new', ...)
   │   • waiter1 socket        │ ─────────────► only these two get it
   │   • KDS1 socket           │
   ├───────────────────────────┤
   │ room "outlet:2"           │   (outlet 2 hears NOTHING about outlet 1)
   │   • waiter2 socket        │
   │   • KDS2 socket           │
   └───────────────────────────┘
```

So **one mechanism does two jobs**:
- **Real-time** — push events to connected clients instantly.
- **Multi-tenancy** — an outlet's events never leave its room.

A **manager** simply joins *several* rooms (`outlet:1` and `outlet:2`) to watch the whole chain.

---

## 4. The end-to-end flow (what happens when a waiter fires an order)

```
WAITER (browser)                 SERVER (:5000)                    KDS (browser)
     │                                 │                                │
     │  POST /api/orders               │                                │
     │  { uuid, table_id, items[] }    │                                │
     │ ───────────────────────────────►│                                │
     │                                 │ 1. save Order + OrderItems     │
     │                                 │    to MySQL (source of truth)  │
     │                                 │ 2. mark table 'sent'           │
     │                                 │ 3. io.to('outlet:1')           │
     │                                 │      .emit('order:new', order) │
     │                                 │ ───────────────────────────────►│  (<1s)
     │  ◄─── 201 { order } ────────────│                                │ render ticket
```

1. Waiter sends a normal **REST** POST with the order.
2. Server writes it to MySQL — the **source of truth**.
3. Server flips the table's status to `sent`.
4. Server **emits** `order:new` into that outlet's room over the **WebSocket**.
5. The KDS, already in the room, receives it and renders the ticket — typically a few milliseconds.

> Why REST to create but WebSocket to notify? Creating is a request the waiter wants a direct answer
> to ("did it save?") — REST fits. Notifying *other* screens is a broadcast — WebSocket fits. Using
> each tool for what it's best at.

---

## 5. The files we build

### 5.1 `sockets/io.js` — Socket.IO setup + room join
```js
// sockets/io.js — creates the Socket.IO server and handles room membership.
const { Server } = require('socket.io');

let io; // kept here so routes can import and emit.

function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: '*' } }); // allow the React app

  io.on('connection', (socket) => {
    // A client tells us which outlet it belongs to → join that room.
    socket.on('join', ({ outletId }) => {
      socket.join('outlet:' + outletId);
      console.log(`socket ${socket.id} joined outlet:${outletId}`);
    });

    // A manager can join several outlet rooms at once.
    socket.on('joinMany', ({ outletIds }) => {
      outletIds.forEach((id) => socket.join('outlet:' + id));
    });
  });

  return io;
}

// Helper so any route can emit into an outlet's room.
function emitToOutlet(outletId, event, payload) {
  io.to('outlet:' + outletId).emit(event, payload);
}

module.exports = { initSocket, emitToOutlet };
```
- `io.on('connection')` fires when any client connects.
- `socket.on('join')` is the client saying "I'm in outlet 1" → `socket.join('outlet:1')`.
- `emitToOutlet(...)` is the one helper every route uses to push to a room.

### 5.2 `services/order.service.js` — the business logic
```js
// services/order.service.js — create an order (and its items) in one place.
const db = require('../models');

async function createOrder({ uuid, outletId, tableId, waiterId, items }) {
  // Idempotency: if this uuid already exists (a retried sync), return the existing
  // order instead of creating a duplicate.
  const existing = await db.Order.findOne({ where: { uuid } });
  if (existing) return { order: existing, duplicate: true };

  // 1) Create the order header.
  const order = await db.Order.create({
    uuid, outlet_id: outletId, dining_table_id: tableId,
    waiter_id: waiterId, status: 'sent',
  });

  // 2) Create one OrderItem per dish, stamped fired_at = now (drives KDS aging).
  const now = new Date();
  await db.OrderItem.bulkCreate(
    items.map((it) => ({
      order_id: order.id,
      menu_item_id: it.menuItemId,
      qty: it.qty || 1,
      modifiers: it.modifiers || [],
      status: 'new',
      fired_at: now,
    }))
  );

  // 3) Flip the table to 'sent' so the floor plan reflects it.
  await db.DiningTable.update({ status: 'sent' }, { where: { id: tableId } });

  // 4) Return the full order with items (so we can emit it).
  const full = await db.Order.findByPk(order.id, { include: [db.OrderItem] });
  return { order: full, duplicate: false };
}

module.exports = { createOrder };
```
- **Idempotency check first** — the `uuid` guard prevents duplicate orders on reconnect.
- We stamp `fired_at = now` on every item → the KDS uses it to age tickets.
- We return the order **with its items included** so the socket payload is complete.

### 5.3 `routes/orders.js` — the REST endpoint that also emits
```js
// routes/orders.js — POST /api/orders : create an order, then push to the KDS.
const express = require('express');
const router = express.Router();
const { createOrder } = require('../services/order.service');
const { emitToOutlet } = require('../sockets/io');

router.post('/', async (req, res) => {
  try {
    const { uuid, outletId, tableId, waiterId, items } = req.body;
    const { order, duplicate } = await createOrder({ uuid, outletId, tableId, waiterId, items });

    // Push the new ticket into THIS outlet's room (the <1s requirement).
    // Skip re-emitting on a duplicate resync.
    if (!duplicate) {
      emitToOutlet(outletId, 'order:new', order);
      emitToOutlet(outletId, 'table:status', { tableId, status: 'sent' });
    }

    res.status(201).json({ order, duplicate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```
- After saving, it calls `emitToOutlet(outletId, 'order:new', order)` — the heart of the <1s rule.
- It also emits `table:status` so the floor plan updates live.

### 5.4 `index.js` — wire Socket.IO onto the HTTP server
```js
const express = require('express');
const http = require('http');           // NEW: we need the raw http server for socket.io
const cors = require('cors');
const db = require('./models');
const { initSocket } = require('./sockets/io');
const orderRoutes = require('./routes/orders');

const app = express();
app.use(cors());
app.use(express.json());
app.get('/health', (req, res) => res.json({ ok: true, service: 'hotelpos' }));
app.use('/api/orders', orderRoutes);     // NEW: mount the orders route

const server = http.createServer(app);   // wrap express in an http server
initSocket(server);                      // attach socket.io to it

const PORT = 5000;
db.sequelize.authenticate()
  .then(() => server.listen(PORT, () =>  // listen on the http server (not app)
    console.log(`✅ Backend + Socket.IO on http://localhost:${PORT}`)));
```
- Socket.IO needs the raw `http` server, so we wrap `app` with `http.createServer(app)`.
- We `listen` on `server`, not `app`, so both REST and WebSocket share port 5000.

---

## 6. How we prove it (the test)
A tiny Node script (`test-realtime.js`) acts as two KDS listeners — one in outlet 1, one in outlet 2 —
then we POST an order for outlet 1 and watch:
```
KDS(outlet 1) ► received order:new  ✅   (latency printed, e.g. 7 ms)
KDS(outlet 2) ► (silence)            ✅   proves isolation
```
That single test demonstrates **both** the 30% (sub-second) and part of the 25% (isolation).

**Done when:**
- POST `/api/orders` returns 201 with the saved order.
- The outlet-1 listener logs `order:new` in well under 1s.
- The outlet-2 listener logs nothing.
- Re-POSTing the same `uuid` does NOT create a second order (idempotency).

---

## 7. Socket events introduced in this phase
```
client → server : 'join'        { outletId }      // join my outlet's room
client → server : 'joinMany'    { outletIds }     // manager: join several
server → room    : 'order:new'    { order }        // new ticket for the KDS
server → room    : 'table:status' { tableId, status } // floor plan update
```
(Later phases add `item:status`, `order:modified`, `table:freed`, `stock:low`.)

## 8. Phase 3 checklist
- [ ] Socket.IO attached to the server (REST + WS on :5000).
- [ ] A client can `join` an outlet room.
- [ ] POST /api/orders saves + emits `order:new` to the right room.
- [ ] I can explain WebSocket vs polling vs SSE.
- [ ] I can explain how a room enforces isolation.
- [ ] Idempotency by uuid proven (no duplicate on resend).
