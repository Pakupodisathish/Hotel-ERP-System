// models/Brand.js — describes the "brands" table.
// A Brand is the top of the hierarchy: the chain (e.g. "Taj").

// This file exports a function. It receives the shared `sequelize`
// connection and `DataTypes`, and returns a defined model.
module.exports = (sequelize, DataTypes) =>
  sequelize.define('Brand', {
    // id: unique number for each brand, filled automatically (1, 2, 3...)
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    // name: the chain's name. Required (cannot be empty).
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  });
