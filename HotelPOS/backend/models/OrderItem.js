// models/OrderItem.js — one dish line inside an order. THE KDS ticket line.
// What the kitchen sees and what the waiter watches. Belongs to Order + MenuItem.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('OrderItem', {
    id:  { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    qty: { type: DataTypes.INTEGER, defaultValue: 1 },
    // Snapshot of chosen modifiers, e.g. [{ name: "extra spicy", price_delta: 0 }]
    modifiers: { type: DataTypes.JSON },
    // The KDS lifecycle, exactly as the PDF names it.
    status: {
      type: DataTypes.ENUM('new', 'preparing', 'ready', 'completed'),
      defaultValue: 'new',
    },
    // Timestamp the kitchen received it → KDS colours by (now - fired_at).
    fired_at:     { type: DataTypes.DATE },
    completed_at: { type: DataTypes.DATE },
  });
