// models/Order.js — a guest's order opened at a table.
// Gets three FKs from associations: outlet_id, table_id, waiter_id.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Order', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // Generated on the waiter's device. UNIQUE = the idempotency key:
    // a retried sync after reconnect cannot create a duplicate order.
    uuid: { type: DataTypes.STRING, unique: true },
    status: {
      type: DataTypes.ENUM('open', 'sent', 'served', 'paid', 'cancelled'),
      defaultValue: 'open',
    },
  });
