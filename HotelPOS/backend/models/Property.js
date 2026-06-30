// models/Property.js — a Property is one hotel building in one city.
// Belongs to a Brand (brand_id FK is created by the association in index.js).
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Property', {
    id:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },   // "Taj Hyderabad"
    city: { type: DataTypes.STRING },                      // "Hyderabad"
  });
