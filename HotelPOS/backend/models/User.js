// models/User.js — staff member (fake auth, role-based).
// Belongs to one Outlet (outlet_id FK) — EXCEPT a chain manager, who is
// not pinned to one outlet and instead carries a list in managed_outlets.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('User', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    // role can ONLY be one of these four (ENUM enforces it at the DB level).
    role: {
      type: DataTypes.ENUM('waiter', 'chef', 'cashier', 'manager'),
      allowNull: false,
    },
    // Only used for managers: the list of outlet ids they may read, e.g. [1, 2].
    managed_outlets: { type: DataTypes.JSON },
  });
