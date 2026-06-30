// models/MenuItem.js — a dish on an outlet's menu.
// Belongs to an Outlet — this is what makes menus OUTLET-SPECIFIC (PDF §5.1).
module.exports = (sequelize, DataTypes) =>
  sequelize.define('MenuItem', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },   // "Paneer Tikka"
    // DECIMAL (not FLOAT) — money must be exact. 10 digits, 2 after the point.
    price:    { type: DataTypes.DECIMAL(10, 2), allowNull: false }, // 250.00
    category: { type: DataTypes.STRING },                  // "Starters"
    // Stretch goal (§5.6): portions left today; system counts down to 0.
    stock_qty:    { type: DataTypes.INTEGER, defaultValue: 100 },
    // false → item greyed out, cannot be ordered (auto at 0 stock, or manual).
    is_available: { type: DataTypes.BOOLEAN, defaultValue: true },
    // StockRoom integration: links this menu item to a StockRoom recipe ID.
    // When the chef bumps this dish on the KDS, the recipe's ingredients are
    // automatically deducted from the StockRoom inventory ledger.
    recipe_id: { type: DataTypes.STRING, defaultValue: null }, // e.g. 'paneer_curry'
  });
