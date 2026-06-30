// models/Modifier.js — master list of item modifiers (extra sauce, no cheese).
// When a waiter picks modifiers for a dish, we store a JSON snapshot of them
// on the OrderItem (so a later price change can't alter a placed order).
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Modifier', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },         // "Extra cheese"
    price_delta: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 }, // +20.00 or 0
  });
