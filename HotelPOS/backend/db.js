// db.js — the single MySQL connection for the whole backend.
// Every model and query goes through this one Sequelize instance.

require('dotenv').config(); // Load variables from .env
const { Sequelize, DataTypes } = require('sequelize');

// Create the connection.
// Arguments: (databaseName, username, password, optionsObject)
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'mysql',    // tells Sequelize we are talking to MySQL
    logging: false,      // set to console.log to see the raw SQL it runs
    define: {
      // underscored: use snake_case for columns & foreign keys (outlet_id, created_at)
      // instead of Sequelize's default PascalCase (OutletId). Matches our docs + SQL norm.
      underscored: true,
    },
  }
);

// Export the connection AND DataTypes so model files can use them.
module.exports = { sequelize, DataTypes };
