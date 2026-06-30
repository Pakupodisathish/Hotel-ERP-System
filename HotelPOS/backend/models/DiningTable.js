// models/DiningTable.js — a physical table guests sit at.
// Named "DiningTable" (not "Table") because TABLE is a reserved SQL keyword.
// Belongs to an Outlet. Its `status` is the shared state the 4 screens agree on.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('DiningTable', {
    id:    { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: { type: DataTypes.STRING, allowNull: false },   // "T5"
    seats: { type: DataTypes.INTEGER, defaultValue: 4 },
    // free -> occupied (guests seated) -> sent (order fired) -> paid -> back to free
    status: {
      type: DataTypes.ENUM('free', 'occupied', 'sent', 'paid'),
      defaultValue: 'free',
    },
  });
