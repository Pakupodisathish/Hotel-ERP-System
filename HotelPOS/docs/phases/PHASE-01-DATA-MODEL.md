# Phase 1 — The Data Model (deep dive)

> **Source of truth:** the PDF. This phase = the **25%** "Data model & multi-tenancy" score.
> Goal: understand **every table, every column, and every relationship** — with the actual
> Sequelize code — so you can explain any of it when they point at it.
>
> ⚠️ We are **not running anything yet**. This doc is to *understand*. Phase 2 wires it to MySQL.

---

## 1. The big picture — why a hierarchy at all?

The PDF (§1–§3) says one hotel property runs **several restaurants at once** (rooftop bar, café,
banquet), and a **chain** repeats that across cities. A normal POS assumes "one shop". We must model
**ownership levels**. Read this tree slowly:

```
Brand            "Taj"                         ← the whole chain (the brand visible everywhere)
 └ Property      "Taj Hyderabad"               ← one hotel building in one city
    └ Outlet     "Rooftop Bar", "Café"         ← a restaurant inside the property
       ├ MenuItem   "Paneer Tikka ₹250"        ← each outlet has its OWN menu
       ├ DiningTable "T5"                       ← physical tables in that outlet
       ├ User        waiter / chef / cashier    ← staff that work in that outlet
       └ Order        what a table ordered
          └ OrderItem   "Paneer Tikka ×2, extra spicy"   ← one dish line (the KDS ticket line)
```

**Plain-English meaning of each level:**
- **Brand** – the company. One row per chain. (Out of scope to build admin UI; we just store it.)
- **Property** – a physical hotel in a city. Belongs to one Brand.
- **Outlet** – a single restaurant. **This is the tenant boundary.** Belongs to one Property.
- **DiningTable** – a table guests sit at. Belongs to one Outlet.
- **MenuItem** – a dish. Belongs to one Outlet (so two outlets can have different menus).
- **User** – staff. Belongs to one Outlet (except a chain manager — see §5).
- **Order** – a guest's order opened at a table.
- **OrderItem** – one dish inside an order. This is what the kitchen sees as a ticket line.

> **The single most important sentence of the whole project:**
> *Every row that belongs to a restaurant carries an `outlet_id`. Filtering by `outlet_id` is how
> one outlet is prevented from seeing another's data.* That is "multi-tenancy".

---

## 2. Relationship types (the vocabulary they'll test you on)

Two relationship words you must say correctly:

- **One-to-Many (1:N):** one parent row links to many child rows.
  Example: one Outlet **has many** Orders; each Order **belongs to** one Outlet.
- **Foreign Key (FK):** the column on the child that stores the parent's id.
  Example: `orders.outlet_id` is a FK pointing to `outlets.id`.

In Sequelize we declare 1:N like this (you'll see it in code below):
```js
Outlet.hasMany(Order);      // parent side
Order.belongsTo(Outlet);    // child side → creates orders.outlet_id automatically
```

Our relationships in one list:
```
Brand   1───N Property
Property 1───N Outlet
Outlet  1───N DiningTable
Outlet  1───N MenuItem
Outlet  1───N User
Outlet  1───N Order
DiningTable 1───N Order
Order   1───N OrderItem
MenuItem 1───N OrderItem        (an order item is "a menu item that was ordered")
Order   1───N Payment           (split bill = several payments for one order)
```

---

## 3. Table-by-table — columns + the actual model code

> Sequelize style: each model is one file in `backend/models/`. `DataTypes` defines column types.
> I show the model code **and** explain each field. You don't run this yet.

### 3.1 Brand
```js
// backend/models/Brand.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Brand', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },   // "Taj"
  });
```
- `id` – primary key, auto-incremented (1, 2, 3…). Every table has this.
- `name` – the chain name. `allowNull: false` = required.
- **Why it exists:** the brief says "the brand visible across all of them." The brand is the top
  scope a chain manager reports on.

### 3.2 Property
```js
// backend/models/Property.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Property', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },   // "Taj Hyderabad"
    city: { type: DataTypes.STRING },                      // "Hyderabad"
    // brand_id FK added automatically by Brand.hasMany(Property)
  });
```
- `city` – used in the manager line "see Hyderabad from Bengaluru".
- `brand_id` – **we don't type it by hand**; the association in §4 creates it.

### 3.3 Outlet  ← the tenant boundary
```js
// backend/models/Outlet.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Outlet', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },   // "Rooftop Bar"
    type: { type: DataTypes.STRING },                      // "bar" | "cafe" | "banquet"
    // property_id FK added by Property.hasMany(Outlet)
  });
```
- **Why it's central:** almost everything else points to an Outlet. When a waiter logs in, his
  identity carries `outlet_id`; we use it on **every** query.

### 3.4 User  (fake auth, role-based)
```js
// backend/models/User.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('User', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    role: {
      type: DataTypes.ENUM('waiter', 'chef', 'cashier', 'manager'),
      allowNull: false,
    },
    // outlet_id FK (nullable: a chain manager is not tied to one outlet)
    managed_outlets: { type: DataTypes.JSON },  // e.g. [1,2] — only for managers
  });
```
- `role` – an **ENUM**: the column can only be one of these four words. The PDF defines exactly
  four roles, so an ENUM both documents and enforces that.
- `outlet_id` – which outlet this user belongs to. For a **manager** it's null, and
  `managed_outlets` holds the list of outlet ids she may read. **This is how one user reads across
  the chain while everyone else is pinned to one outlet.**

### 3.5 DiningTable  (named DiningTable, not "Table")
```js
// backend/models/DiningTable.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('DiningTable', {
    id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label:  { type: DataTypes.STRING, allowNull: false },   // "T5"
    seats:  { type: DataTypes.INTEGER, defaultValue: 4 },
    status: {
      type: DataTypes.ENUM('free', 'occupied', 'sent', 'paid'),
      defaultValue: 'free',
    },
    // outlet_id FK by Outlet.hasMany(DiningTable)
  });
```
- **Why not call it `Table`?** `TABLE` is a reserved word in SQL — naming a model `Table` causes
  query errors. A good thing to mention in the interview (shows you think about the DB layer).
- `status` – drives the **floor plan colours** in the waiter app:
  - `free` – nobody seated
  - `occupied` – guests seated, order being built
  - `sent` – order fired to kitchen
  - `paid` – cashier closed it → will flip back to `free`
- This status field is the shared state the four screens must agree on (the core challenge).

### 3.6 MenuItem  (outlet-specific menu + low-stock stretch)
```js
// backend/models/MenuItem.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('MenuItem', {
    id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name:         { type: DataTypes.STRING, allowNull: false },   // "Paneer Tikka"
    price:        { type: DataTypes.DECIMAL(10, 2), allowNull: false }, // 250.00
    category:     { type: DataTypes.STRING },                      // "Starters"
    stock_qty:    { type: DataTypes.INTEGER, defaultValue: 100 },  // for low-stock stretch
    is_available: { type: DataTypes.BOOLEAN, defaultValue: true }, // false → can't order
    // outlet_id FK by Outlet.hasMany(MenuItem)
  });
```
- `price` uses `DECIMAL(10,2)` not `FLOAT` — **money must be exact**; floats round wrong. Another
  strong interview detail ("errors are expensive" — the PDF's third principle).
- `stock_qty` + `is_available` – the **stretch goal**: when stock hits 0 we set `is_available=false`
  and the waiter can't order it.
- `outlet_id` – this is what makes the menu **outlet-specific** (PDF §5.1).

### 3.7 Modifier  (extra sauce / no cheese)
```js
// backend/models/Modifier.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Modifier', {
    id:          { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name:        { type: DataTypes.STRING, allowNull: false },         // "Extra cheese"
    price_delta: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },  // +20.00 or 0
  });
```
- **Design choice:** modifiers chosen on an order are stored as **JSON on the OrderItem** (see next),
  not as a join table. Why? Speed and simplicity for a 6-hour build, and the chosen modifiers are a
  *snapshot* — if the master modifier price changes later, the placed order must not change. Storing
  the snapshot on the order item is the correct behaviour anyway. (Defensible design tradeoff.)

### 3.8 Order
```js
// backend/models/Order.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Order', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    uuid: { type: DataTypes.STRING, unique: true },   // client-generated idempotency key
    status: {
      type: DataTypes.ENUM('open', 'sent', 'served', 'paid', 'cancelled'),
      defaultValue: 'open',
    },
    // outlet_id, table_id, waiter_id FKs added by associations
  });
```
- `uuid` – generated on the **client** (the waiter's browser) the moment an order is made. It's the
  **idempotency key** for offline sync: if the same order is sent twice (retry after reconnect), the
  server sees the same uuid and refuses to create a duplicate. `unique: true` enforces it at the DB
  level too. **This is the answer to "how do you avoid double orders on reconnect?"**
- `status` – lifecycle of the whole order (the table-level state).

### 3.9 OrderItem  (the KDS ticket line)
```js
// backend/models/OrderItem.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('OrderItem', {
    id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    qty:       { type: DataTypes.INTEGER, defaultValue: 1 },
    modifiers: { type: DataTypes.JSON },   // [{name:"extra spicy", price_delta:0}]
    status: {
      type: DataTypes.ENUM('new', 'preparing', 'ready', 'completed'),
      defaultValue: 'new',
    },
    fired_at:     { type: DataTypes.DATE },   // when sent to kitchen → drives KDS aging
    completed_at: { type: DataTypes.DATE },
    // order_id, menu_item_id FKs by associations
  });
```
- This row is what the **kitchen sees** and what the **waiter watches**. The PDF's KDS states are
  exactly `new / preparing / ready / completed`.
- `fired_at` – the timestamp the kitchen received it. KDS computes `now - fired_at` to colour the
  ticket (green→amber→red). That's how "age each ticket visually" works.
- `modifiers` as JSON – the snapshot of choices for this exact line.

### 3.10 Payment  (split bills)
```js
// backend/models/Payment.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Payment', {
    id:          { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    method:      { type: DataTypes.ENUM('cash', 'card', 'upi'), allowNull: false },
    amount:      { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    split_group: { type: DataTypes.INTEGER, defaultValue: 1 }, // which guest's share
    // order_id FK by Order.hasMany(Payment)
  });
```
- One order can have **many** payments → that's a **split bill**. `split_group` tags which guest's
  share each payment is. Z-report sums payments grouped by `method`.

### 3.11 Approval  (the permission gate, PDF §5.5)
```js
// backend/models/Approval.js
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Approval', {
    id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    type:   { type: DataTypes.ENUM('discount', 'refund'), allowNull: false },
    amount: { type: DataTypes.DECIMAL(10, 2) },
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
    },
    // order_id, outlet_id, requested_by, approved_by FKs
  });
```
- The PDF says: *build the permission gate, not just the flow after it.* So a discount/refund creates
  a row here with `status='pending'` and is **blocked** until a manager sets it to `approved`.

---

## 4. Associations — the file that wires it all together
```js
// backend/models/index.js  (the part that defines relationships)
Brand.hasMany(Property);        Property.belongsTo(Brand);
Property.hasMany(Outlet);       Outlet.belongsTo(Property);

Outlet.hasMany(DiningTable);    DiningTable.belongsTo(Outlet);
Outlet.hasMany(MenuItem);       MenuItem.belongsTo(Outlet);
Outlet.hasMany(User);           User.belongsTo(Outlet);
Outlet.hasMany(Order);          Order.belongsTo(Outlet);

DiningTable.hasMany(Order);     Order.belongsTo(DiningTable);
User.hasMany(Order, { as: 'waiter', foreignKey: 'waiter_id' });

Order.hasMany(OrderItem);       OrderItem.belongsTo(Order);
MenuItem.hasMany(OrderItem);    OrderItem.belongsTo(MenuItem);

Order.hasMany(Payment);         Payment.belongsTo(Order);
Order.hasMany(Approval);        Approval.belongsTo(Order);
```
**What this does:** each `hasMany/belongsTo` pair tells Sequelize to create the FK column and lets us
write joins like `Order.findAll({ include: [OrderItem, DiningTable] })` — "give me orders with their
items and table in one query."

---

## 5. How isolation actually works (the 25% answer, concretely)

When a waiter logs in, the server knows his `outlet_id` (say `1`). **Every** query he triggers is
forced to include it:
```js
// "show my floor plan"  → he can ONLY ever get outlet 1's tables
DiningTable.findAll({ where: { outlet_id: req.user.outlet_id } });

// "fire an order"       → outlet_id is taken from the user, NOT from the request body
Order.create({ outlet_id: req.user.outlet_id, table_id, uuid, ... });
```
Because `outlet_id` comes from the **logged-in identity** (not from what the client sends), a waiter
in outlet 1 **cannot** read or write outlet 2's data even if he tampers with the request. A
**manager** is the controlled exception — her query uses her scope list:
```js
Order.findAll({ where: { outlet_id: req.user.managed_outlets } }); // e.g. [1,2]
```
> **Interview gold:** "Isolation isn't a UI rule — it's enforced in the data layer. The outlet id is
> derived from the authenticated user and applied to every read and write. The manager is the only
> identity with a multi-outlet scope, and even that is an explicit allow-list."

---

## 6. What the seeded demo data will look like (Phase 2 fills this)
```
Brand:    Taj
Property: Taj Hyderabad (city: Hyderabad)
Outlets:  [1] Rooftop Bar     [2] All-day Café      ← two outlets = manager can compare
Tables:   Outlet 1: T1..T6     Outlet 2: C1..C6
Menu(1):  Paneer Tikka 250, Mojito 180, ...
Menu(2):  Cappuccino 150, Club Sandwich 220, ...   ← different menu per outlet (proves §5.1)
Users:    waiter1(outlet1), chef1(outlet1), cashier1(outlet1),
          waiter2(outlet2), ..., manager1(managed_outlets:[1,2])
```
Two outlets is the minimum that lets us **prove** isolation (outlet 1 vs 2) **and** the manager's
cross-outlet view (PDF §5.4 "at least two outlets").

---

## 7. Phase 1 checklist (understanding, not code)
- [ ] I can draw Brand→Property→Outlet→Table→Order→OrderItem from memory.
- [ ] I can say what 1:N and a foreign key are, with our own example.
- [ ] I can explain why `outlet_id` on every row = tenant isolation.
- [ ] I know why money is `DECIMAL`, table is `DiningTable`, and `uuid` exists.
- [ ] I understand the manager is the one identity with a multi-outlet scope.

**When all five are clear → Phase 2: we create these model files and connect to MySQL for real.**
