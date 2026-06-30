# HotelPOS — Problem Statement (Source of Truth)

> Terralogic · Engineering Hiring · Build-a-thon · 6 hours · Fresher Track
> The original PDF lives next to this file: `HotelPOS-Problem-Statement.pdf`.
> **This is the source of truth. Build only what is written here.**

---

## 1. The problem
Hotel restaurants are invisible to generic POS tools. A single property may run a
**rooftop bar, an all-day café, and a banquet kitchen** at once — each with its own
staff, menu, and pace. A chain multiplies that across ten cities.

The cost lands on four people every service:
- the **waiter** taking orders on the floor,
- the **kitchen** reading chits and shouting across a pass,
- the **cashier** hunting for the right check and splitting bills by hand,
- the **manager** with no consolidated, real-time view across outlets.

## 2. Who we build for (4 roles, 4 contexts)
| User | Role | Context |
|------|------|---------|
| Aarav, 25 | Floor waiter | 6 tables at once, hands full. "More than three taps to add a dish and I'm behind." |
| Priya, 32 | KDS operator / chef | Stands 2 m away, **cannot touch** the screen. "I want to see the work." |
| Deepak, 28 | Cashier | Splits bills at close, must finish in under a minute, runs Z-report alone. |
| Sunita, 41 | F&B manager (chain) | Oversees 3 properties from her phone. "See Hyderabad from Bengaluru without calling anyone." |

Multiple users per role can act **simultaneously**; every surface must stay synchronized.

## 3. What we are building
**One connected POS system, four surfaces over the same live data. Not four products — four views.**

| Surface | Who | Form factor |
|---------|-----|-------------|
| Waiter app | Floor staff | Mobile (phone) |
| Kitchen Display (KDS) | Kitchen | Large screen / tablet, **touch-free** |
| Cashier terminal | Billing | Tablet / desktop |
| Manager dashboard | Managers | Web / phone |

**System-level requirements that tie them together:**
- An order placed on the waiter app must appear on the KDS in **under one second**.
- A table marked paid by the cashier must **free itself on the waiter's floor plan immediately**.
- Must work for **one** restaurant and equally for a **chain of ten** — each outlet isolated, brand visible across all.

## 4. The core engineering challenge
**Shared, real-time state across multiple clients.** Three questions to keep answering:
1. **Source of truth?** Waiter offline + cashier closes the table → who wins, how does the floor plan reconcile on reconnect?
2. **How does state propagate?** WebSocket / SSE / polling — pick one, defend the latency & failure trade-offs.
3. **How is a tenant isolated?** One outlet can never read/write another's orders; a chain manager can read across all.

## 5. Functional requirements

### 5.1 Waiter app
- Open a table, add items **with modifiers**, fire the order to the kitchen.
- Live **floor plan**: tables open / occupied / sent-to-kitchen / free.
- Per-item: show whether it **reached the kitchen** — never leave the waiter guessing.
- **Work offline** and sync on reconnect (Wi-Fi is patchy).
- **Outlet-specific menus** (same property, different menus per outlet).
- Common modifiers (extra sauce, no cheese).

### 5.2 Kitchen Display (KDS)
- Receive new tickets in **real time** as a queue.
- **Age each ticket visually** — colour/timer escalates the longer it waits.
- **Bump** complete — operable **touch-free** (large distant target / physical-button equivalent).
- Reflect table-side **modifications** without the chef finding out via a returned plate.
- Show status (**New, Preparing, Ready, Completed**) + waiting time.
- Highlight tickets waiting longer than expected.

### 5.3 Cashier terminal
- List open tables, pull any table's check **without hunting**.
- **Split a bill** between two or more guests.
- Apply Indian tax: **CGST + SGST** computed correctly.
- Take payment by **cash / card / UPI-QR**, mark paid, produce a **receipt**.
- Run an end-of-night **Z-report** without the manager.

### 5.4 Manager dashboard
- Live summary across **at least two outlets** without opening a POS terminal.
- Which items are moving; whether last night's close **reconciled**.
- Usable on a **phone-sized** screen.

### 5.5 Permissions & approval (cross-cutting)
- **Discounts and refunds require manager-level approval.** Build the **permission gate**, not just the follow-up flow.

### 5.6 Stretch (if time allows)
- A **low-stock** item flags and **blocks** its menu item from being ordered.

## 6. Constraints
- Waiter app works offline and syncs on reconnect.
- KDS operable without touch.
- Indian tax (CGST + SGST) and payment methods (cash, card, UPI/QR) supported.
- Discounts/refunds gated behind manager approval.
- A multi-property brand has its own admin layer.

## 7. Out of scope (do NOT build)
- Room charge / PMS integration · Loyalty / guest profiles · Delivery / takeaway
- Hardware (printer drivers, card pairing) · Multilingual UI · **Real payment gateway (mock it)**

## 8. Demo success path (what they watch live)
1. Waiter opens a table, adds an order **with modifiers**, fires it — in **under 30 seconds**.
2. Ticket appears on KDS **in real time**, ages visually, bumped when complete.
3. Cashier **splits a bill** between two guests, takes payment, produces a receipt.
4. Manager sees a **live summary across two outlets** without opening a POS terminal.
5. Stretch: low-stock item blocks its menu item.

## 9. Ground rules
- **Stack is yours.** Judged on result + reasoning, not toolchain.
- **Full-stack expected:** own data model, API, and **≥2 of 4 surfaces** end-to-end + the real-time link.
- **Mock freely:** seed data, fake auth, stubbed payment all fine. Real-time correctness > breadth.
- **AI tools allowed** — but be ready to **explain any line they point at.**

## 10. Evaluation weights
| Area | Weight | What they look for |
|------|--------|--------------------|
| Real-time correctness | **30%** | Consistent state across surfaces; sub-second propagation genuinely met |
| Data model & multi-tenancy | **25%** | Clean property/outlet/table/order/item; isolation enforced; manager reads across outlets |
| Functional coverage | 20% | How much of the path works end-to-end |
| Code quality & reasoning | 15% | Readable structure; clear "why this way?" |
| Handling state & errors | 10% | Offline sync, conflict resolution, recovery |

**Three product principles:** Speed over features · Honest about state · Errors are expensive.
*This is a working tool, not a consumer app. Clarity is the aesthetic.*
