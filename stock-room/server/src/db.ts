import mysql from 'mysql2/promise';
import { config } from 'dotenv';
import path from 'path';

// Load .env from the server directory
config({ path: path.join(__dirname, '../.env') });

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'stockroom',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export { pool };
export default pool;
