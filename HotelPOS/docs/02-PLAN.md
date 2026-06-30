# HotelPOS — Build Plan & 6-Hour Timeline

## My advantage (say this in the interview)
I built **FleetOrder offline-first POS** at Sassymonks: Dine-In / Takeaway / QSR flows,
KOT printing, and **task-based offline→online sync with `better-queue-sql` (batch sync)**.
This problem is that, **plus multi-tenancy** (brand→property→outlet) **plus a real-time
kitchen link**. I'm extending a system I already understand.

## Where the marks are
55% of the grade = **Real-time correctness (30%) + Data model & multi-tenancy (25%)**.
Everything is sequenced to protect those two first.

## Stack (chosen for speed + matches my resume)
| Layer | Choice | Why |
|-------|--------|-----|
| Backend | Node + Express | Fastest for me; my internship stack |
| Real-time | **Socket.IO (WebSocket)** | Bidirectional, push-based, sub-second |
| DB | **MySQL + Sequelize** | Relational fits property→outlet→table→order; on my resume |
| Frontend | React (Vite) | Resize browser to simulate phone/tablet |

### The one idea that wins: **Socket.IO rooms = tenant isolation**
Each outlet is a room (`outlet:42`). Waiter / KDS / cashier join only their outlet's room,
so orders **cannot leak** across outlets. The manager subscribes to **many** rooms to see the
whole chain. **One mechanism solves real-time AND multi-tenancy.**

## Scope priority (build top-down; stop where time runs out)
1. **[CORE — 30%]** Waiter fires order → KDS shows it <1s (Socket.IO). Floor plan + KDS queue + bump.
2. **[CORE — 25%]** Data model with brand/property/outlet/table/order/orderitem, scoped by `outlet_id`.
3. **[20%]** Cashier: open tables → check → CGST+SGST → split bill → mock pay → table frees in real time.
4. **[20%]** Manager dashboard: live summary across 2 outlets.
5. **[10%]** Offline sync + conflict resolution (my specialty — strong story).
6. **[cross-cutting]** Manager approval gate for discount/refund.
7. **[stretch]** Low-stock blocks menu item.

> Brief only requires **2 of 4 surfaces** end-to-end + the real-time link.
> **Waiter + KDS is the non-negotiable core.** Cashier and Manager are added after it works.

## 6-hour timeline
| Time | Goal |
|------|------|
| 0:00–1:00 | Repo + Sequelize models + **seed data** (1 brand, 1 property, 2 outlets, menus, tables) + Socket.IO wired |
| 1:00–3:00 | **Waiter app** (floor plan, open table, add items+modifiers, fire) → **KDS** (live queue, aging colours, bump). Prove <1s. |
| 3:00–4:30 | **Cashier** (open tables, check, CGST+SGST, split bill, mock pay, free table real-time) |
| 4:30–5:30 | **Manager dashboard** (live summary across 2 outlets) |
| 5:30–6:00 | Polish, offline-sync demo, rehearse talking points |

## The 3 questions they WILL ask — my answers
1. **Source of truth?** The server DB. Waiter offline writes to a local queue; each order carries a
   **client-generated UUID (idempotency key)** so re-sync never duplicates. On reconnect I flush the
   queue; the server is authoritative — if the cashier already closed the table, the server reconciles
   and the waiter's floor plan updates. *(Exactly `better-queue-sql` task-based batch sync from Sassymonks.)*
2. **Why WebSocket, not polling/SSE?** WebSocket is bidirectional + push = sub-second. Polling wastes
   requests and adds latency; SSE is server→client only, but KDS needs client→server too (the bump).
3. **How is a tenant isolated?** Every DB query is scoped by `outlet_id` derived from the **authenticated
   user**, never from client input. Plus Socket.IO rooms per outlet. Manager has cross-outlet read scope.

## Demo script (rehearse last 30 min)
1. Waiter (phone view): open Table 5 → add *Paneer Tikka* + "extra spicy" → **Fire** (under 30s).
2. KDS (large view): ticket pops **instantly**, timer goes amber→red as it ages → **Bump**.
3. Cashier (tablet view): open Table 5's check → **split** between 2 guests → CGST+SGST shown → pay **UPI** → receipt → table goes **free on the waiter floor plan live**.
4. Manager (phone view): live totals across **Outlet A + Outlet B** side by side.
5. Stretch: mark *Paneer* low-stock → waiter can't order it.

## Status log (update as we go)
- [x] Docs scaffolded (problem statement, plan, HLD, LLD)
- [ ] Backend + DB models + seed
- [ ] Socket.IO real-time link
- [ ] Waiter app
- [ ] KDS
- [ ] Cashier
- [ ] Manager dashboard
- [ ] Offline sync
- [ ] Stretch: low-stock
