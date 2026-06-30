# HotelPOS — Low-Level Design (LLD)

## 1. Data model (Sequelize models / MySQL tables)

```
Brand
  id, name
  hasMany Property

Property
  id, brand_id (FK), name, city
  belongsTo Brand ; hasMany Outlet

Outlet                         -- rooftop bar / café / banquet
  id, property_id (FK), name, type
  belongsTo Property ; hasMany Table, MenuItem, Order, User

User                           -- fake auth, role-based
  id, outlet_id (FK, nullable for chain manager), name,
  role ENUM('waiter','chef','cashier','manager')
  -- manager: outlet_id null + scope list of outlet ids (managed_outlets)

DiningTable                    -- "Table" is reserved in SQL, name it DiningTable
  id, outlet_id (FK), label (e.g. "T5"), seats,
  status ENUM('free','occupied','sent','paid')  -- default 'free'
  belongsTo Outlet ; hasMany Order

MenuItem                       -- outlet-specific menu
  id, outlet_id (FK), name, price, category,
  stock_qty (int, for low-stock stretch), is_available (bool)
  belongsTo Outlet

Modifier                       -- extra sauce / no cheese
  id, name, price_delta (default 0)

Order
  id, uuid (client idempotency key, UNIQUE), outlet_id (FK),
  table_id (FK), waiter_id (FK),
  status ENUM('open','sent','served','paid','cancelled'),
  created_at
  belongsTo DiningTable, Outlet ; hasMany OrderItem

OrderItem                      -- the KDS ticket line
  id, order_id (FK), menu_item_id (FK), qty,
  modifiers (JSON: [{name, price_delta}]),
  status ENUM('new','preparing','ready','completed'),  -- KDS states
  fired_at, completed_at
  belongsTo Order, MenuItem

Payment
  id, order_id (FK), method ENUM('cash','card','upi'),
  amount, split_group (int, for split bills), created_at

Approval                       -- discount/refund gate
  id, outlet_id, order_id, type ENUM('discount','refund'),
  amount, status ENUM('pending','approved','rejected'),
  requested_by, approved_by
```

**Tax:** computed, not stored on the item. `CGST = SGST = 2.5%` of subtotal (GST 5% on food).
`total = subtotal + CGST + SGST - approvedDiscount`.

## 2. REST API (Express)

```
# Auth (mock)
POST   /api/login                 { role, outletId } -> { token, user }

# Menu & tables (waiter)
GET    /api/outlets/:id/menu      -> menu items for that outlet
GET    /api/outlets/:id/tables    -> floor plan with statuses

# Orders
POST   /api/orders                { uuid, tableId, items:[{menuItemId, qty, modifiers}] }
POST   /api/orders/sync           [ ...queuedOrders ]   -- offline flush (idempotent by uuid)
PATCH  /api/order-items/:id       { status }            -- KDS bump
PATCH  /api/orders/:id/modify     { items }             -- table-side modification

# Cashier
GET    /api/outlets/:id/open-tables
GET    /api/tables/:id/check                            -- bill w/ CGST+SGST
POST   /api/orders/:id/split      { groups:[[itemId...],[itemId...]] }
POST   /api/orders/:id/pay        { method, splitGroup } -> receipt ; frees table
GET    /api/outlets/:id/zreport                          -- end-of-night totals

# Manager
GET    /api/manager/summary       ?outletIds=1,2        -- live cross-outlet
POST   /api/approvals             { orderId, type, amount } -> pending
PATCH  /api/approvals/:id         { status }            -- manager approve/reject
```

**Tenancy guard middleware:** reads `outletId` from the token, rejects any request whose
`:id`/body outlet doesn't match the user's scope (manager scope = list).

## 3. Socket.IO events

```
// client -> server
'join'            { outletId }            // socket.join('outlet:'+id); manager joins many
'item:bump'       { orderItemId, status }

// server -> room ('outlet:'+id)
'order:new'       { order }               // KDS renders ticket  (<1s target)
'order:modified'  { order }               // table-side change reaches chef
'item:status'     { orderItemId, status } // waiter sees per-item progress
'table:status'    { tableId, status }     // floor plan: occupied/sent
'table:freed'     { tableId }             // after payment -> waiter frees table
'stock:low'       { menuItemId }          // stretch
```

Server emits with `io.to('outlet:'+outletId).emit(event, payload)` — never broadcast globally.

## 4. Folder structure

```
HotelPOS/
├─ docs/                 # this folder (problem statement, plan, HLD, LLD)
├─ backend/
│  ├─ index.js           # express + http + socket.io bootstrap
│  ├─ db.js              # Sequelize connection (MySQL: root / sathish@215739)
│  ├─ models/            # one file per model + associations
│  ├─ routes/            # orders.js, tables.js, cashier.js, manager.js, auth.js
│  ├─ services/          # order.service.js, billing.service.js (tax, split)
│  ├─ sockets/           # io setup, room join, emit helpers
│  ├─ middleware/        # tenancy guard, role guard
│  └─ seed.js            # 1 brand, 1 property, 2 outlets, menus, tables
└─ frontend/             # React (Vite)
   ├─ src/pages/Waiter.jsx
   ├─ src/pages/KDS.jsx
   ├─ src/pages/Cashier.jsx
   ├─ src/pages/Manager.jsx
   ├─ src/lib/socket.js  # socket.io-client singleton
   ├─ src/lib/api.js     # fetch wrapper
   └─ src/lib/offlineQueue.js  # localStorage queue + reconnect flush
```

## 5. Billing logic (cashier)
```
subtotal      = Σ (item.price + Σ modifier.price_delta) * qty
cgst          = round(subtotal * 0.025, 2)
sgst          = round(subtotal * 0.025, 2)
discount      = approved discount only (else 0)
grandTotal    = subtotal + cgst + sgst - discount
splitAmount   = grandTotal / numberOfGuests   (or per chosen item groups)
```
Z-report = sum of payments for the outlet for the day, grouped by method (cash/card/upi),
order count, and whether totals reconcile (Σ payments == Σ paid-order grand totals).

## 6. Offline sync (waiter) — `offlineQueue.js`
```
on fire():
  order.uuid = crypto.randomUUID()
  if (online)  POST /api/orders
  else         queue.push(order); save to localStorage; show "queued" badge

on 'online' / socket reconnect:
  POST /api/orders/sync  [ ...queue ]      // server de-dupes by uuid
  on success: clear queue
  server returns reconciled table states -> update floor plan (self-heal)
```
**Conflict rule:** server is authoritative. A queued order for a table the cashier already
closed is rejected with a reason; the waiter UI shows it and refreshes the floor plan.

## 7. KDS aging (visual escalation)
```
age = now - orderItem.fired_at
age < 5 min   -> green
5–10 min      -> amber
> 10 min      -> red + pulse   (highlight "waited longer than expected")
```
Bump button = large full-width target (touch-free from 2 m); also bindable to a keyboard key
as the "physical-button equivalent".

## 8. Build order (matches PLAN timeline)
1. `db.js` + models + `seed.js` → confirm tables in Workbench.
2. Socket.IO bootstrap + `join` room.
3. `POST /orders` + `order:new` emit → KDS renders. **Prove <1s.**
4. KDS bump → `item:status` → waiter updates.
5. Cashier check + tax + split + pay → `table:freed`.
6. Manager summary across 2 outlets.
7. Offline queue. 8. Stretch low-stock.
