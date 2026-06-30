# Phase 2 — Backend skeleton + Seed data (deep dive / LLD)

> **Source of truth:** the PDF. Phase 1 gave us empty tables. Phase 2 makes the backend a
> **running server** and **fills the tables with demo data** so every later screen has something
> real to show. No real-time yet (that's Phase 3).
>
> Builds on Phase 1: `db.js`, all 11 models, `models/index.js`.

---

## 1. What Phase 2 delivers
1. **`seed.js`** — inserts demo data: 1 Brand → 1 Property → **2 Outlets** → menus, tables, users.
2. **`index.js`** — an Express web server that boots and answers a health-check URL.
3. Proof: hit `http://localhost:5000/health` and get `{ ok: true }`; see rows in MySQL Workbench.

Two outlets is deliberate — it's the **minimum that lets us prove**:
- **isolation** (outlet 1's data must not leak into outlet 2), and
- the **manager's cross-outlet view** (PDF §5.4 "at least two outlets").

---

## 2. Why a seed file at all?
The PDF (§9) says *"Mock freely. Seed data… is fine."* Building admin screens to type in brands,
menus and tables would waste hours. Instead one script inserts a realistic dataset every time we
reset. It also means **anyone can run `node seed.js` and get an identical demo** — important when we
present.

---

## 3. The golden rule of seeding: parents before children
A child row needs its parent's id (foreign key). You **cannot** insert an Outlet before the Property
it points to exists. So the insertion order follows the hierarchy top-down:

```
1. Brand            (no parent)
2. Property         (needs brand_id)
3. Outlets  x2      (need property_id)
4. Users            (need outlet_id; manager needs managed_outlets list)
5. DiningTables     (need outlet_id)
6. MenuItems        (need outlet_id)   ← different menu per outlet (proves §5.1)
7. Modifiers        (standalone master list)
```
Orders / OrderItems / Payments are **not** seeded — those are created live by the waiter and cashier
during the demo. We only seed the "setup" data.

---

## 4. `seed.js` — the code, explained

```js
// seed.js — wipes and re-fills the database with demo data.
// Run: node seed.js
const db = require('./models');

async function seed() {
  // Reset everything so the seed is repeatable (drops + recreates all tables).
  await db.sequelize.sync({ force: true });

  // 1) Brand (top of the hierarchy)
  const brand = await db.Brand.create({ name: 'Taj' });

  // 2) Property — note we pass brand_id from the row we just made.
  const property = await db.Property.create({
    name: 'Taj Hyderabad', city: 'Hyderabad', brand_id: brand.id,
  });

  // 3) Two outlets under the property.
  const bar  = await db.Outlet.create({
    name: 'Rooftop Bar', type: 'bar', property_id: property.id,
  });
  const cafe = await db.Outlet.create({
    name: 'All-day Cafe', type: 'cafe', property_id: property.id,
  });

  // 4) Users — one of each role per outlet, plus ONE chain manager over both.
  await db.User.bulkCreate([
    { name: 'Aarav (Waiter)',  role: 'waiter',  outlet_id: bar.id },
    { name: 'Priya (Chef)',    role: 'chef',    outlet_id: bar.id },
    { name: 'Deepak (Cashier)',role: 'cashier', outlet_id: bar.id },
    { name: 'Ravi (Waiter)',   role: 'waiter',  outlet_id: cafe.id },
    { name: 'Meena (Chef)',    role: 'chef',    outlet_id: cafe.id },
    { name: 'Sunita (Manager)',role: 'manager', outlet_id: null,
      managed_outlets: [bar.id, cafe.id] },   // ← the cross-outlet identity
  ]);

  // 5) Tables — 6 per outlet, all start 'free'.
  for (let i = 1; i <= 6; i++) {
    await db.DiningTable.create({ label: `T${i}`, outlet_id: bar.id });
    await db.DiningTable.create({ label: `C${i}`, outlet_id: cafe.id });
  }

  // 6) Menus — DIFFERENT items per outlet (this is what makes menus outlet-specific).
  await db.MenuItem.bulkCreate([
    // Rooftop Bar menu
    { name: 'Paneer Tikka',  price: 250, category: 'Starters', outlet_id: bar.id },
    { name: 'Chicken 65',    price: 280, category: 'Starters', outlet_id: bar.id },
    { name: 'Mojito',        price: 180, category: 'Drinks',   outlet_id: bar.id },
    { name: 'Fish Curry',    price: 320, category: 'Mains',    outlet_id: bar.id, stock_qty: 10 },
    // All-day Cafe menu (different dishes)
    { name: 'Cappuccino',    price: 150, category: 'Beverages',outlet_id: cafe.id },
    { name: 'Club Sandwich', price: 220, category: 'Snacks',   outlet_id: cafe.id },
    { name: 'Pasta Alfredo', price: 290, category: 'Mains',    outlet_id: cafe.id },
  ]);

  // 7) Modifiers — shared master list.
  await db.Modifier.bulkCreate([
    { name: 'Extra spicy',  price_delta: 0 },
    { name: 'No onion',     price_delta: 0 },
    { name: 'Extra cheese', price_delta: 20 },
  ]);

  console.log('✅ Seed complete: 1 brand, 1 property, 2 outlets, users, tables, menus.');
  await db.sequelize.close();
}

seed().catch(err => { console.error('❌ Seed failed:', err.message); process.exit(1); });
```

**Key points to be able to explain:**
- `sync({ force: true })` wipes first so re-running gives a clean, identical dataset.
- We pass `brand_id`, `property_id`, `outlet_id` **from the rows we just created** — that's how
  children point to parents.
- `bulkCreate` inserts many rows in one call (faster than many `create`s).
- The **manager** has `outlet_id: null` + `managed_outlets: [bar.id, cafe.id]` — the only user who
  spans outlets.
- `Fish Curry` gets `stock_qty: 10` so the low-stock stretch has something to demo.

---

## 5. `index.js` — the Express server, explained

```js
// index.js — boots the backend web server.
const express = require('express');
const cors = require('cors');
const db = require('./models');

const app = express();
app.use(cors());            // allow the React app (different port) to call us
app.use(express.json());    // parse JSON request bodies into req.body

// Health check — a simple URL to confirm the server is alive.
app.get('/health', (req, res) => res.json({ ok: true, service: 'hotelpos' }));

const PORT = 5000;
db.sequelize.authenticate()              // make sure the DB connection works...
  .then(() => app.listen(PORT, () =>     // ...then start listening for requests.
    console.log(`✅ Backend on http://localhost:${PORT}`)))
  .catch(err => console.error('❌ DB connection failed:', err.message));
```

**Line meanings:**
- `express()` creates the web app.
- `cors()` — the React frontend runs on a different port (3000); browsers block cross-port calls
  unless the server says it's allowed. `cors()` says "allowed". (We'll tighten it later.)
- `express.json()` — middleware that reads the JSON a client sends and puts it on `req.body`.
- `app.get('/health', ...)` — our first **route**: a URL + what to do when it's hit.
- `authenticate()` then `listen()` — connect to MySQL first, only then accept web traffic.

> **What is middleware?** A function that runs on every request *before* it reaches your route —
> e.g. `express.json()` (parse body), `cors()` (permissions). Later our **tenancy guard** is also
> middleware: it reads the user's outlet and blocks cross-outlet access.

---

## 6. How to run & verify Phase 2
```
node seed.js          # fills the tables
node index.js         # starts the server on :5000
# then open http://localhost:5000/health  -> {"ok":true,"service":"hotelpos"}
```
Also add to `package.json` scripts: `"seed": "node seed.js"`, `"start": "node index.js"`.

**Done when:**
- `node seed.js` prints the success line and Workbench shows rows in `outlets` (2), `users` (6),
  `dining_tables` (12), `menu_items` (7).
- `/health` returns ok in the browser.

---

## 7. What Phase 2 sets up for later phases
- **Two outlets + a manager over both** → Phase 7 manager dashboard can compare them, and we can
  prove isolation throughout.
- **Per-outlet menus + tables** → Phase 4 waiter app loads a real floor plan and menu.
- **A running Express app with `express.json()` + a route** → Phase 3 bolts Socket.IO onto this same
  server and adds the `/api/orders` route.

## 8. Phase 2 checklist
- [ ] `seed.js` runs and fills 2 outlets, 6 users, 12 tables, 7 menu items.
- [ ] I can explain why parents are inserted before children.
- [ ] `index.js` starts and `/health` responds.
- [ ] I can explain what `cors`, `express.json`, a route, and middleware are.
