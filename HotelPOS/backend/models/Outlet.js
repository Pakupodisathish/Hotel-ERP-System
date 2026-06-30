// models/Outlet.js — a single restaurant (rooftop bar, café, banquet).
// THE TENANT BOUNDARY: almost everything else carries this outlet's id.
// Belongs to a Property (property_id FK created by the association).
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Outlet', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },   // "Rooftop Bar"
    type: { type: DataTypes.STRING },                      // "bar" | "cafe" | "banquet"
  });
