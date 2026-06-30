// models/Payment.js — one payment against an order.
// ONE order can have MANY payments → that is a split bill / mixed methods.
// Bill is settled when SUM(amount) == bill total. Z-report = GROUP BY method.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Payment', {
    id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    method: { type: DataTypes.ENUM('cash', 'card', 'upi'), allowNull: false },
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    // Which guest's share this payment is (1, 2, ...). Default 1 = single payer.
    split_group: { type: DataTypes.INTEGER, defaultValue: 1 },
  });
