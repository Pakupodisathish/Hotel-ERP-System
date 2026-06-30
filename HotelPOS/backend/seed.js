// seed.js — wipes and re-fills the database with demo data.
// Run: node seed.js
// Insertion follows the hierarchy top-down so children always have their parent's id.
const db = require('./models');

async function seed() {
  // Reset everything so the seed is repeatable (drops + recreates all tables).
  await db.sequelize.sync({ force: true });

  // 1) Brand (top of the hierarchy)
  const brand = await db.Brand.create({ name: 'Taj' });

  // 2) Property — pass brand_id from the row we just made.
  const property = await db.Property.create({
    name: 'Taj Hyderabad', city: 'Hyderabad', brand_id: brand.id,
  });

  // 3) Two outlets under the property.
  const bar = await db.Outlet.create({
    name: 'Rooftop Bar', type: 'bar', property_id: property.id,
  });
  const cafe = await db.Outlet.create({
    name: 'All-day Cafe', type: 'cafe', property_id: property.id,
  });

  // 4) Users — one of each role per outlet, plus ONE chain manager over both.
  await db.User.bulkCreate([
    // Rooftop Bar — full crew
    { name: 'Aarav (Waiter)',   role: 'waiter',  outlet_id: bar.id },
    { name: 'Priya (Chef)',     role: 'chef',    outlet_id: bar.id },
    { name: 'Deepak (Cashier)', role: 'cashier', outlet_id: bar.id },
    // All-day Cafe — full crew (including cashier!)
    { name: 'Ravi (Waiter)',    role: 'waiter',  outlet_id: cafe.id },
    { name: 'Meena (Chef)',     role: 'chef',    outlet_id: cafe.id },
    { name: 'Kiran (Cashier)',  role: 'cashier', outlet_id: cafe.id },
    // Chain manager — reads across BOTH outlets
    { name: 'Sunita (Manager)', role: 'manager', outlet_id: null,
      managed_outlets: [bar.id, cafe.id] },
  ]);

  // 5) Tables — 6 per outlet, all start 'free'.
  for (let i = 1; i <= 6; i++) {
    await db.DiningTable.create({ label: `T${i}`, outlet_id: bar.id });
    await db.DiningTable.create({ label: `C${i}`, outlet_id: cafe.id });
  }

  // 6) Menus — DIFFERENT items per outlet (makes menus outlet-specific, §5.1).
  await db.MenuItem.bulkCreate([
    // Rooftop Bar menu — recipe_id maps to StockRoom's recipes.json
    { name: 'Paneer Tikka', price: 250, category: 'Starters', outlet_id: bar.id,  recipe_id: 'paneer_curry' },
    { name: 'Chicken 65',   price: 280, category: 'Starters', outlet_id: bar.id,  recipe_id: 'butter_chicken' },
    { name: 'Mojito',       price: 180, category: 'Drinks',   outlet_id: bar.id,  recipe_id: null },
    { name: 'Fish Curry',   price: 320, category: 'Mains',    outlet_id: bar.id,  recipe_id: null, stock_qty: 10 },
    // All-day Cafe menu (different dishes)
    { name: 'Cappuccino',    price: 150, category: 'Beverages', outlet_id: cafe.id, recipe_id: null },
    { name: 'Club Sandwich', price: 220, category: 'Snacks',    outlet_id: cafe.id, recipe_id: 'cheese_sandwich' },
    { name: 'Pasta Alfredo', price: 290, category: 'Mains',     outlet_id: cafe.id, recipe_id: 'fried_rice' },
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
