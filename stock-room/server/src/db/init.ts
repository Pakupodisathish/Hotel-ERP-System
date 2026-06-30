import mysql from 'mysql2/promise';
import fs from 'fs/promises';
import path from 'path';
import { config } from 'dotenv';

// Load .env from the server directory
config({ path: path.join(__dirname, '../../.env') });

const DB_HOST = process.env.MYSQL_HOST || '127.0.0.1';
const DB_USER = process.env.MYSQL_USER || 'root';
const DB_PASSWORD = process.env.MYSQL_PASSWORD || 'root';
const DB_NAME = process.env.MYSQL_DATABASE || 'stockroom';

async function init() {
  console.log(`Connecting to MySQL at ${DB_HOST} as ${DB_USER}...`);
  const connection = await mysql.createConnection({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD
  });

  console.log('Creating database stockroom...');
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
  await connection.end();

  // Connect to the created database
  const db = await mysql.createConnection({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME
  });

  console.log('Creating tables...');

  await db.query(`DROP TABLE IF EXISTS alerts`);
  await db.query(`DROP TABLE IF EXISTS settings`);
  await db.query(`DROP TABLE IF EXISTS purchase_orders`);
  await db.query(`DROP TABLE IF EXISTS purchase_requests`);
  await db.query(`DROP TABLE IF EXISTS transactions`);
  await db.query(`DROP TABLE IF EXISTS recipes`);
  await db.query(`DROP TABLE IF EXISTS ingredients`);
  await db.query(`DROP TABLE IF EXISTS users`);
  await db.query(`DROP TABLE IF EXISTS properties`);

  await db.query(`
    CREATE TABLE properties (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(255) NOT NULL
    )
  `);

  await db.query(`
    CREATE TABLE users (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      role VARCHAR(100) NOT NULL,
      password VARCHAR(255)
    )
  `);

  await db.query(`
    CREATE TABLE ingredients (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(255) NOT NULL,
      base_unit VARCHAR(50) NOT NULL,
      purchase_unit VARCHAR(50) NOT NULL,
      conversion_factor DOUBLE NOT NULL,
      par_levels JSON NOT NULL,
      vendor VARCHAR(255) NOT NULL,
      lead_time INT NOT NULL,
      price DOUBLE NOT NULL
    )
  `);

  await db.query(`
    CREATE TABLE recipes (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(255) NOT NULL,
      ingredients JSON NOT NULL
    )
  `);

  await db.query(`
    CREATE TABLE transactions (
      id VARCHAR(100) PRIMARY KEY,
      timestamp VARCHAR(100) NOT NULL,
      property VARCHAR(255) NOT NULL,
      ingredient VARCHAR(50) NOT NULL,
      type VARCHAR(50) NOT NULL,
      quantity DOUBLE NOT NULL,
      unit VARCHAR(50) NOT NULL,
      converted_quantity DOUBLE NOT NULL,
      reason VARCHAR(255) NOT NULL,
      user VARCHAR(255) NOT NULL,
      remarks TEXT,
      location VARCHAR(50)
    )
  `);

  await db.query(`
    CREATE TABLE purchase_requests (
      id VARCHAR(100) PRIMARY KEY,
      property VARCHAR(255) NOT NULL,
      ingredient VARCHAR(50) NOT NULL,
      quantity DOUBLE NOT NULL,
      unit VARCHAR(50) NOT NULL,
      status VARCHAR(50) NOT NULL,
      created_at VARCHAR(100) NOT NULL,
      user VARCHAR(255) NOT NULL,
      remarks TEXT,
      poId VARCHAR(100)
    )
  `);

  await db.query(`
    CREATE TABLE purchase_orders (
      id VARCHAR(100) PRIMARY KEY,
      purchaseRequestId VARCHAR(100),
      property VARCHAR(255) NOT NULL,
      ingredient VARCHAR(50) NOT NULL,
      vendor VARCHAR(255) NOT NULL,
      quantity DOUBLE NOT NULL,
      unit VARCHAR(50) NOT NULL,
      totalPrice DOUBLE NOT NULL,
      status VARCHAR(50) NOT NULL,
      created_at VARCHAR(100) NOT NULL,
      expected_delivery VARCHAR(100) NOT NULL,
      po_number VARCHAR(100) NOT NULL
    )
  `);

  await db.query(`
    CREATE TABLE settings (
      companyName VARCHAR(255) NOT NULL,
      currency VARCHAR(50) NOT NULL,
      lowStockBufferPercent INT NOT NULL
    )
  `);

  await db.query(`
    CREATE TABLE alerts (
      id VARCHAR(100) PRIMARY KEY,
      property VARCHAR(255) NOT NULL,
      ingredient VARCHAR(50) NOT NULL,
      severity VARCHAR(50) NOT NULL,
      message TEXT NOT NULL,
      timestamp VARCHAR(100) NOT NULL
    )
  `);

  console.log('Tables created successfully. Seeding data from JSON files...');

  const dataDir = path.join(__dirname, '../../../data');

  // Helper to resolve duplicate IDs in source JSON
  const makeUniqueId = (() => {
    const sets = new Map<string, Set<string>>();
    return (tableName: string, originalId: string): string => {
      if (!sets.has(tableName)) {
        sets.set(tableName, new Set<string>());
      }
      const set = sets.get(tableName)!;
      let uniqueId = originalId;
      let counter = 1;
      while (set.has(uniqueId)) {
        uniqueId = `${originalId}-${counter}`;
        counter++;
      }
      set.add(uniqueId);
      return uniqueId;
    };
  })();

  // Helper to batch insert rows
  async function bulkInsert(tableName: string, columns: string[], rows: any[][], batchSize = 100) {
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const placeholders = batch.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ');
      const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES ${placeholders}`;
      const values = batch.flat();
      await db.query(sql, values);
    }
  }

  // Seed properties
  const propertiesData = JSON.parse(await fs.readFile(path.join(dataDir, 'properties.json'), 'utf8'));
  const propertyRows = propertiesData.map((item: any) => [
    makeUniqueId('properties', item.id),
    item.name
  ]);
  await bulkInsert('properties', ['id', 'name'], propertyRows);

  // Seed users
  const usersData = JSON.parse(await fs.readFile(path.join(dataDir, 'users.json'), 'utf8'));
  const userRows = usersData.map((item: any) => [
    makeUniqueId('users', item.id),
    item.name,
    item.role,
    item.password || null
  ]);
  await bulkInsert('users', ['id', 'name', 'role', 'password'], userRows);

  // Seed ingredients
  const ingredientsData = JSON.parse(await fs.readFile(path.join(dataDir, 'ingredients.json'), 'utf8'));
  const ingredientRows = ingredientsData.map((item: any) => [
    makeUniqueId('ingredients', item.id),
    item.name,
    item.category,
    item.base_unit,
    item.purchase_unit,
    item.conversion_factor,
    JSON.stringify(item.par_levels),
    item.vendor,
    item.lead_time,
    item.price
  ]);
  await bulkInsert('ingredients', ['id', 'name', 'category', 'base_unit', 'purchase_unit', 'conversion_factor', 'par_levels', 'vendor', 'lead_time', 'price'], ingredientRows);

  // Seed recipes
  const recipesData = JSON.parse(await fs.readFile(path.join(dataDir, 'recipes.json'), 'utf8'));
  const recipeRows = recipesData.map((item: any) => [
    makeUniqueId('recipes', item.id),
    item.name,
    item.category,
    JSON.stringify(item.ingredients)
  ]);
  await bulkInsert('recipes', ['id', 'name', 'category', 'ingredients'], recipeRows);

  // Seed transactions
  const transactionsData = JSON.parse(await fs.readFile(path.join(dataDir, 'transactions.json'), 'utf8'));
  const transactionRows = transactionsData.map((item: any) => [
    makeUniqueId('transactions', item.id),
    item.timestamp,
    item.property,
    item.ingredient,
    item.type,
    item.quantity,
    item.unit,
    item.converted_quantity,
    item.reason,
    item.user,
    item.remarks || null,
    item.location || null
  ]);
  await bulkInsert('transactions', ['id', 'timestamp', 'property', 'ingredient', 'type', 'quantity', 'unit', 'converted_quantity', 'reason', 'user', 'remarks', 'location'], transactionRows);

  // Seed purchaseRequests
  const prData = JSON.parse(await fs.readFile(path.join(dataDir, 'purchaseRequests.json'), 'utf8'));
  const prRows = prData.map((item: any) => [
    makeUniqueId('purchase_requests', item.id),
    item.property,
    item.ingredient,
    item.quantity,
    item.unit,
    item.status,
    item.created_at,
    item.user,
    item.remarks,
    item.poId || null
  ]);
  await bulkInsert('purchase_requests', ['id', 'property', 'ingredient', 'quantity', 'unit', 'status', 'created_at', 'user', 'remarks', 'poId'], prRows);

  // Seed purchaseOrders
  const poData = JSON.parse(await fs.readFile(path.join(dataDir, 'purchaseOrders.json'), 'utf8'));
  const poRows = poData.map((item: any) => [
    makeUniqueId('purchase_orders', item.id),
    item.purchaseRequestId || null,
    item.property,
    item.ingredient,
    item.vendor,
    item.quantity,
    item.unit,
    item.totalPrice,
    item.status,
    item.created_at,
    item.expected_delivery,
    item.po_number
  ]);
  await bulkInsert('purchase_orders', ['id', 'purchaseRequestId', 'property', 'ingredient', 'vendor', 'quantity', 'unit', 'totalPrice', 'status', 'created_at', 'expected_delivery', 'po_number'], poRows);

  // Seed settings
  const settingsData = JSON.parse(await fs.readFile(path.join(dataDir, 'settings.json'), 'utf8'));
  await db.query('INSERT INTO settings (companyName, currency, lowStockBufferPercent) VALUES (?, ?, ?)', [settingsData.companyName, settingsData.currency, settingsData.lowStockBufferPercent]);

  // Seed alerts
  const alertsData = JSON.parse(await fs.readFile(path.join(dataDir, 'alerts.json'), 'utf8'));
  const alertRows = alertsData.map((item: any) => [
    makeUniqueId('alerts', item.id),
    item.property,
    item.ingredient,
    item.severity,
    item.message,
    item.timestamp
  ]);
  if (alertRows.length > 0) {
    await bulkInsert('alerts', ['id', 'property', 'ingredient', 'severity', 'message', 'timestamp'], alertRows);
  }

  console.log('Database seeded successfully.');
  await db.end();
}

init().catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
