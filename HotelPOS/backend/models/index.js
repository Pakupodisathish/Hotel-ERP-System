// models/index.js — loads every model and defines the relationships between them.
// This is the ONE place all associations (foreign keys) live.

const { sequelize, DataTypes } = require('../db');

// 1) Load each model by calling its exported function with our connection.
const Brand       = require('./Brand')(sequelize, DataTypes);
const Property    = require('./Property')(sequelize, DataTypes);
const Outlet      = require('./Outlet')(sequelize, DataTypes);
const User        = require('./User')(sequelize, DataTypes);
const DiningTable = require('./DiningTable')(sequelize, DataTypes);
const MenuItem    = require('./MenuItem')(sequelize, DataTypes);
const Modifier    = require('./Modifier')(sequelize, DataTypes);
const Order       = require('./Order')(sequelize, DataTypes);
const OrderItem   = require('./OrderItem')(sequelize, DataTypes);
const Payment     = require('./Payment')(sequelize, DataTypes);
const Approval    = require('./Approval')(sequelize, DataTypes);

// 2) Define associations.
//    hasMany goes on the "one" side, belongsTo on the "many" side.
//    Each pair creates the foreign-key column automatically.

// NOTE: we name every foreignKey explicitly in snake_case. With underscored:true
// Sequelize makes the COLUMN snake_case but defaults the ATTRIBUTE to camelCase
// (outletId). Naming it 'outlet_id' here keeps attribute == column, so passing
// `outlet_id` in create()/bulkCreate() actually sets the value.

// The ownership hierarchy: Brand -> Property -> Outlet
Brand.hasMany(Property, { foreignKey: 'brand_id' });
Property.belongsTo(Brand, { foreignKey: 'brand_id' });
Property.hasMany(Outlet, { foreignKey: 'property_id' });
Outlet.belongsTo(Property, { foreignKey: 'property_id' });

// Everything inside an outlet carries outlet_id (the tenant boundary).
Outlet.hasMany(DiningTable, { foreignKey: 'outlet_id' });
DiningTable.belongsTo(Outlet, { foreignKey: 'outlet_id' });
Outlet.hasMany(MenuItem, { foreignKey: 'outlet_id' });
MenuItem.belongsTo(Outlet, { foreignKey: 'outlet_id' });
Outlet.hasMany(User, { foreignKey: 'outlet_id' });
User.belongsTo(Outlet, { foreignKey: 'outlet_id' });
Outlet.hasMany(Order, { foreignKey: 'outlet_id' });
Order.belongsTo(Outlet, { foreignKey: 'outlet_id' });

// An order sits at a table and is taken by a waiter (a User).
DiningTable.hasMany(Order, { foreignKey: 'dining_table_id' });
Order.belongsTo(DiningTable, { foreignKey: 'dining_table_id' });
User.hasMany(Order, { foreignKey: 'waiter_id' });
Order.belongsTo(User, { foreignKey: 'waiter_id' });

// An order is made of order items; each item is a menu item that was ordered.
Order.hasMany(OrderItem, { foreignKey: 'order_id' });
OrderItem.belongsTo(Order, { foreignKey: 'order_id' });
MenuItem.hasMany(OrderItem, { foreignKey: 'menu_item_id' });
OrderItem.belongsTo(MenuItem, { foreignKey: 'menu_item_id' });

// An order can have many payments (split bill) and many approval requests.
Order.hasMany(Payment, { foreignKey: 'order_id' });
Payment.belongsTo(Order, { foreignKey: 'order_id' });
Order.hasMany(Approval, { foreignKey: 'order_id' });
Approval.belongsTo(Order, { foreignKey: 'order_id' });

// 3) Export everything so the rest of the app can use the models + connection.
module.exports = {
  sequelize,
  Brand, Property, Outlet, User, DiningTable,
  MenuItem, Modifier, Order, OrderItem, Payment, Approval,
};
