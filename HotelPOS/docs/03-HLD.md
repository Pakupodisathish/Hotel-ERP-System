# HotelPOS — High-Level Design (HLD)

## 1. Goal in one line
One connected POS with **four synchronized views** over the **same live data**, where a waiter's
order reaches the kitchen in **under a second** and outlets are **isolated** while a chain manager
sees across all of them.

## 2. System architecture

```
                          ┌──────────────────────────────────────────┐
                          │              BACKEND (Node)              │
   ┌─────────────┐        │  ┌───────────┐        ┌───────────────┐  │
   │  Waiter app │◄──────►│  │ Express   │        │  Socket.IO    │  │
   │  (phone)    │  REST  │  │ REST API  │        │  (WebSocket)  │  │
   └─────────────┘  + WS  │  └─────┬─────┘        └───────┬───────┘  │
                          │        │   shared services    │          │
   ┌─────────────┐        │        ▼                      ▼          │
   │     KDS     │◄──────►│  ┌─────────────────────────────────────┐ │
   │ (big screen)│   WS   │  │   Domain services (orders, tables,  │ │
   └─────────────┘        │  │   billing, tenancy guard)           │ │
                          │  └──────────────┬──────────────────────┘ │
   ┌─────────────┐        │                 ▼                        │
   │   Cashier   │◄──────►│        ┌──────────────────┐              │
   │  (tablet)   │  + WS  │        │  MySQL (Sequelize)│  ← source   │
   └─────────────┘        │        └──────────────────┘    of truth │
                          │                                          │
   ┌─────────────┐        │                                          │
   │  Manager    │◄──────►│   (subscribes to MANY outlet rooms)      │
   │ dashboard   │   WS   │                                          │
   └─────────────┘        └──────────────────────────────────────────┘
```

- **REST** for request/response actions (open table, fire order, pay).
- **Socket.IO (WebSocket)** for push: order created, item status changed, table freed.
- **MySQL** is the single **source of truth**. All clients are views of it.

## 3. Real-time propagation (the 30% requirement)

**Transport decision: WebSocket (Socket.IO).**

| Option | Verdict |
|--------|---------|
| Polling | ❌ wastes requests, adds latency, not sub-second |
| SSE | ❌ server→client only; KDS bump needs client→server too |
| **WebSocket** | ✅ bidirectional, push-based, sub-second — chosen |

**Flow — waiter fires an order:**
1. Waiter `POST /api/orders` (REST) → server writes Order + OrderItems to MySQL.
2. Server emits `order:new` **into that outlet's room** → KDS in the room renders the ticket **instantly (<1s)**.
3. Chef bumps → KDS emits `item:status` → server updates DB → server emits `item:status` back to the room → **waiter's** per-item status updates without contacting the kitchen.
4. Cashier marks paid → server emits `table:freed` → **waiter floor plan** frees the table immediately.

## 4. Multi-tenancy model (the 25% requirement)

**Hierarchy:** `Brand → Property → Outlet → Table → Order → OrderItem`

**Two enforcement layers:**
1. **Data layer:** every query is filtered by `outlet_id`, taken from the **authenticated user's scope**, never from client input. An outlet user is pinned to one outlet; a manager has a list of outlet IDs.
2. **Transport layer:** Socket.IO **rooms = outlets**. `socket.join('outlet:' + outletId)`. Events are emitted to a room, so a client only ever receives its own outlet's traffic. The **manager joins multiple rooms** (all outlets in the brand) → reads across the chain safely.

> One concept (`outlet_id` scope + rooms) delivers **both** isolation and the live cross-outlet manager view.

## 5. Source of truth & offline (the 10% requirement)
- **Server DB wins.** Always.
- **Waiter offline:** orders are written to a **local queue** (browser storage). Each order has a
  **client UUID** = idempotency key.
- **On reconnect:** flush the queue to the server. The server de-dupes by UUID (so a retried sync never
  double-creates) and applies business rules. If the table was closed by the cashier while the waiter
  was offline, the server **rejects/reconciles** and pushes the corrected table state back — the floor
  plan self-heals. *(This mirrors `better-queue-sql` task-based batch sync from my Sassymonks POS.)*

## 6. Permissions & approval (cross-cutting)
- Roles: `waiter`, `chef`, `cashier`, `manager`.
- **Discount / refund** actions create a **pending approval** and are **blocked** until a manager approves.
  We build the **gate** (the permission check + approval record), as the brief demands — not just the
  downstream flow.

## 7. Surfaces ↔ responsibilities
| Surface | Reads | Writes | Key real-time events |
|---------|-------|--------|----------------------|
| Waiter | floor plan, menu, item status | open table, fire order, modify | listens `item:status`, `table:freed` |
| KDS | ticket queue | bump status | listens `order:new`, `order:modified`; emits `item:status` |
| Cashier | open tables, checks | split, pay, free table | emits `table:freed`; listens `order:new` |
| Manager | cross-outlet summary | approve discount/refund | listens to all outlet rooms |

## 8. What we deliberately mock (allowed by brief)
- Auth = pick a role + outlet from a dropdown (fake JWT-style identity).
- Payment = stubbed step (cash/card/UPI button → success).
- Seed data instead of admin CRUD for menus/tables.
