# HotelPOS — Detailed Phase Plan (our roadmap)

> **Source of truth:** `docs/HotelPOS-Problem-Statement.pdf` (and its markdown copy `01-PROBLEM-STATEMENT.md`).
> We build **only** what the PDF asks. We go **phase by phase** — understand → ask doubts → implement.
> Tick `[x]` as each phase is done and demoed.

## How to read this doc
Each phase has: **Goal · Why (from the PDF) · What we build · Files · How it works · Interview line.**
Nothing is implemented until the phase is understood.

---

## Phase 0 — Setup & docs  ✅ DONE
- **Goal:** Project folder + tracking docs + confirmed DB.
- **Done:** `docs/` (problem statement, plan, HLD, LLD, this phase plan), MySQL confirmed
  (`root` / `sathish@215739` / localhost:3306), MongoDB also available.
- **Files:** `README.md`, `docs/01..05`.

---

## Phase 1 — Data model (understand on paper first)  ⬜
- **Goal:** Agree the hierarchy and the columns before any code.
- **Why (PDF):** §2–4 — one property runs many outlets; a chain spans cities; one outlet must
  never read another's orders; the manager reads across all. This is the **25%** score.
- **What we build:** just understanding + a diagram. No code yet.
- **The hierarchy:**
  ```
  Brand → Property → Outlet → DiningTable → Order → OrderItem
                       └→ MenuItem (outlet-specific menu)
                       └→ User (waiter/chef/cashier/manager)
  ```
- **The key idea:** every important row carries `outlet_id`. Filtering by it = tenant isolation.
- **Interview line:** "Isolation is a data property: every order has an `outlet_id`, and I scope
  every query to the logged-in user's outlet. A manager carries a *list* of outlet ids instead."
- **Doubt checkpoint:** does the hierarchy + `outlet_id` isolation make sense?

---

## Phase 2 — Backend skeleton + DB connection  ⬜
- **Goal:** A running Express server connected to MySQL via Sequelize, with all tables created.
- **Why (PDF):** §9 full-stack expected; we need the data layer real before anything moves.
- **What we build:**
  - Express app that boots and answers a health check.
  - Sequelize connection to MySQL db `hotelpos`.
  - All models from the LLD + their associations.
  - `seed.js` that inserts demo data: **1 Brand, 1 Property, 2 Outlets, menus, tables, users.**
- **Files we create:**
  ```
  backend/package.json
  backend/index.js          # boots express + (later) socket.io
  backend/db.js             # Sequelize connection to MySQL
  backend/models/index.js   # loads models + defines associations
  backend/models/Brand.js Property.js Outlet.js User.js
  backend/models/DiningTable.js MenuItem.js Modifier.js
  backend/models/Order.js OrderItem.js Payment.js Approval.js
  backend/seed.js           # demo data so screens have something to show
  ```
- **How it works:** `db.js` opens the MySQL connection → `models/index.js` defines each table and
  how they link (`Brand.hasMany(Property)`, etc.) → `sequelize.sync()` creates the tables →
  `seed.js` fills them. We verify the tables appear in **MySQL Workbench**.
- **Interview line:** "Sequelize maps each JS model to a MySQL table; associations generate the
  foreign keys; `sync()` creates the schema; I query through model methods like `findAll`/`create`."
- **Done when:** `node seed.js` runs and the `hotelpos` schema shows all tables + rows in Workbench.

---

## Phase 3 — Real-time link (the heart, 30%)  ⬜
- **Goal:** Waiter fires an order → it appears on the KDS in **under 1 second**.
- **Why (PDF):** §3 system requirement + §10 (30% real-time correctness). This is the single most
  important phase.
- **What we build:**
  - Socket.IO on the server, **rooms per outlet** (`outlet:<id>`).
  - `POST /api/orders` → writes Order + OrderItems → emits `order:new` to that outlet's room.
  - A tiny test: two browser tabs (one "waiter", one "KDS") in the same outlet room; firing in one
    shows instantly in the other.
- **Files we create / touch:**
  ```
  backend/sockets/io.js        # socket.io setup, join room, emit helpers
  backend/routes/orders.js     # POST /api/orders (create + emit)
  backend/services/order.service.js  # business logic for creating an order
  backend/index.js             # attach socket.io to the http server
  ```
- **How it works:** waiter `POST /api/orders` → server saves to MySQL → server runs
  `io.to('outlet:'+outletId).emit('order:new', order)` → only sockets that joined that room receive
  it → KDS renders the ticket. Room = both real-time channel **and** tenant boundary.
- **Interview line:** "WebSocket because it's bidirectional and push-based — sub-second. Polling
  wastes requests; SSE can't carry the chef's bump back. Rooms double as outlet isolation."
- **Done when:** firing in tab A shows in tab B in <1s, and a tab in a *different* outlet does NOT see it.

---

## Phase 4 — Waiter app (first surface)  ⬜
- **Goal:** The floor waiter's screen: floor plan, open a table, add items + modifiers, fire.
- **Why (PDF):** §5.1. Mobile form factor; speed matters ("3 taps to add a dish").
- **What we build (React):**
  - **Floor plan**: tiles for each table coloured by status (free / occupied / sent / paid).
  - **Open table** → menu for that outlet → add item → pick **modifiers** (extra sauce, no cheese).
  - **Fire** button → sends the order (Phase 3 endpoint).
  - **Per-item status** badge ("reached kitchen", "preparing", "ready") updated live via socket.
- **Files we create:**
  ```
  frontend/ (Vite React app)
  frontend/src/lib/socket.js        # socket.io-client singleton, joins outlet room
  frontend/src/lib/api.js           # fetch wrapper
  frontend/src/pages/Waiter.jsx     # floor plan + order pad
  frontend/src/components/FloorPlan.jsx, MenuPad.jsx, ModifierPicker.jsx
  ```
- **How it works:** React loads the floor plan from `GET /tables`, opens a socket, joins the outlet
  room; firing calls `POST /orders`; incoming `item:status` events update the badges live.
- **Interview line:** "The waiter never contacts the kitchen — item status is pushed back over the
  same socket, so the screen is always honest about what reached the kitchen."
- **Done when:** waiter can open T5, add Paneer Tikka + "extra spicy", fire — in under 30 seconds.

---

## Phase 5 — KDS (second surface)  ⬜
- **Goal:** The kitchen screen: live ticket queue, visual aging, touch-free bump.
- **Why (PDF):** §5.2. Stands 2 m away, cannot touch; must see what waited too long.
- **What we build (React):**
  - Ticket cards arriving live (`order:new`), newest queued.
  - **Aging colour:** green < 5 min, amber 5–10, red > 10 + highlight.
  - **Bump** = big full-width button (touch-free target) → `PATCH /order-items/:id` → status flows
    back to waiter.
  - Status labels: New / Preparing / Ready / Completed.
  - Table-side **modification** reflected without a returned plate (`order:modified`).
- **Files we create:**
  ```
  frontend/src/pages/KDS.jsx
  frontend/src/components/TicketCard.jsx
  frontend/src/lib/useAging.js      # timer hook for colour escalation
  ```
- **Interview line:** "Aging is computed from `fired_at` on each render, so the colour escalates
  on its own; bump is one large target reachable from across the pass."
- **Done when:** fired ticket appears <1s, ages green→amber→red, bump clears it and updates the waiter.

---

## Phase 6 — Cashier terminal  ⬜
- **Goal:** Pull a table's check, split it, apply Indian tax, take (mock) payment, free the table.
- **Why (PDF):** §5.3. Under a minute, split bills are the norm, CGST+SGST, Z-report alone.
- **What we build:**
  - List **open tables**; pull a check without hunting.
  - **CGST + SGST** (2.5% + 2.5%) computed on the bill.
  - **Split** between 2+ guests (by item group or evenly).
  - Pay by **cash / card / UPI-QR** (mocked) → receipt → mark paid → emit `table:freed`
    → waiter's floor plan frees the table **immediately**.
  - **Z-report**: end-of-night totals by payment method; does it reconcile?
- **Files we create:**
  ```
  backend/routes/cashier.js
  backend/services/billing.service.js   # tax, split, totals, z-report
  frontend/src/pages/Cashier.jsx
  frontend/src/components/CheckView.jsx, SplitModal.jsx, Receipt.jsx
  ```
- **Interview line:** "Tax is computed at bill time, never stored stale. Paying emits `table:freed`,
  which is the same real-time channel — the floor plan self-corrects without a refresh."
- **Done when:** split a table between 2 guests, pay UPI, receipt prints, table frees live on waiter.

---

## Phase 7 — Manager dashboard  ⬜
- **Goal:** Live summary across **at least two outlets** from a phone-sized screen.
- **Why (PDF):** §5.4. "See Hyderabad from Bengaluru without calling anyone."
- **What we build:**
  - Manager joins **multiple** outlet rooms → live totals per outlet side by side.
  - Top-moving items; whether last night reconciled.
  - **Approval gate** (§5.5): a discount/refund shows as **pending** and is blocked until the
    manager approves.
- **Files we create:**
  ```
  backend/routes/manager.js        # summary across outletIds, approvals
  frontend/src/pages/Manager.jsx
  frontend/src/components/OutletCard.jsx, ApprovalQueue.jsx
  ```
- **Interview line:** "The manager isn't pinned to an outlet — she carries a scope list, joins each
  outlet room, and reads across them. Isolation still holds because access is by explicit scope."
- **Done when:** two outlets' live totals show together; a discount waits for manager approval.

---

## Phase 8 — Offline sync + stretch  ⬜
- **Goal:** Waiter works offline and reconciles on reconnect; low-stock blocks an item.
- **Why (PDF):** §5.1 + §6 (offline) and §5.6 (stretch). Offline = the 10% + my Sassymonks story.
- **What we build:**
  - `offlineQueue.js`: when offline, orders go to a **localStorage queue**, each with a
    **client UUID** (idempotency key); a "queued" badge shows.
  - On reconnect: `POST /api/orders/sync` flushes the queue; server **de-dupes by UUID**; returns
    reconciled table states so the floor plan **self-heals** (conflict: server wins).
  - **Stretch:** `stock_qty` low → `is_available=false` → waiter cannot order it (`stock:low` event).
- **Files we create / touch:**
  ```
  frontend/src/lib/offlineQueue.js
  backend/routes/orders.js   # add POST /orders/sync (idempotent)
  ```
- **Interview line:** "Server is the source of truth. Offline orders carry a UUID so a retried sync
  never double-creates; if the cashier closed the table meanwhile, the server rejects and the floor
  plan reconciles. This is exactly the task-based batch sync I built with better-queue-sql."
- **Done when:** go offline, fire 2 orders, reconnect → both sync once, no duplicates; closed-table
  conflict reconciles.

---

## Progress checklist
- [x] Phase 0 — Setup & docs
- [x] Phase 1 — Data model: all 11 models + associations created & verified in MySQL (snake_case FKs)
- [x] Phase 2 — Seed (2 outlets, 6 users, 12 tables, 7 menu items, 3 modifiers) + Express server + /health on :5000
- [x] Phase 3 — Real-time waiter→KDS: Socket.IO + rooms; order reached outlet-1 KDS in ~364ms, outlet 2 silent; idempotency by uuid proven
- [x] Phase 4 — Waiter app (Vite+React+Tailwind on :3000): floor plan, open table, menu, modifiers, send-to-kitchen; live table:status
- [x] Phase 5 — KDS: live tickets, ageing green→amber→red (verified at 5m), touch-free bump, item:status back to waiter, completed leaves board
- [x] Phase 6 — Cashier: check w/ CGST+SGST (530→556.50 verified), even split (2×278.25), pay→table:freed→waiter frees live, Z-report reconciled
- [x] Phase 7 — Manager: cross-outlet live summary (revenue/orders/top items/reconciled), joinMany both rooms, approval gate (request→approve verified)
- [x] UI polish — Home launcher + shared TopBar + Tailwind theme across all surfaces
- [ ] Phase 8 — Offline sync + low-stock stretch (optional)
- [ ] Phase 3 — Real-time waiter→KDS <1s
- [ ] Phase 4 — Waiter app
- [ ] Phase 5 — KDS
- [ ] Phase 6 — Cashier
- [ ] Phase 7 — Manager dashboard
- [ ] Phase 8 — Offline sync + stretch

## Minimum to pass the demo (if time runs short)
Phases 2 + 3 + 4 + 5 = **waiter ↔ KDS real-time** + clean data model. That alone covers the
two biggest scoring areas (30% + 25%). Cashier and Manager raise functional coverage from there.
