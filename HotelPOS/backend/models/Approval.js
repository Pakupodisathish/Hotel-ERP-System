// models/Approval.js — the permission gate (PDF §5.5).
// A discount/refund creates a row as 'pending' and is BLOCKED until a
// manager flips it to 'approved'. We build the gate, not just the flow after.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Approval', {
    id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    type:   { type: DataTypes.ENUM('discount', 'refund'), allowNull: false },
    amount: { type: DataTypes.DECIMAL(10, 2) },
    outlet_id: { type: DataTypes.INTEGER }, // scope approvals per outlet (manager queries by this)
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
    },
    requested_by: { type: DataTypes.INTEGER }, // user id who asked
    approved_by:  { type: DataTypes.INTEGER }, // manager id who decided
  });
