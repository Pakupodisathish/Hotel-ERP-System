import pool from '../db';

export class BaseRepository<T extends object> {
  protected tableName: string;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  private parseRow(row: any): T {
    const result = { ...row };
    for (const key of Object.keys(result)) {
      const val = result[key];
      if (val !== null && typeof val === 'string') {
        const trimmed = val.trim();
        if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
          try {
            result[key] = JSON.parse(trimmed);
          } catch (e) {
            // Keep original string if parsing failed
          }
        }
      }
    }
    return result as T;
  }

  // Read all records from the table
  async getAll(): Promise<T[]> {
    const [rows] = await pool.query(`SELECT * FROM ${this.tableName}`);
    if (this.tableName === 'settings') {
      return (rows as any)[0] ? (this.parseRow((rows as any)[0]) as any) : ({} as any);
    }
    return (rows as any[]).map(row => this.parseRow(row));
  }

  // Overwrite the table with the given list of records atomically
  async saveAll(items: T[]): Promise<void> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(`DELETE FROM ${this.tableName}`);
      
      if (items.length > 0) {
        const columns = Object.keys(items[0]);
        const rows = items.map(item => {
          return columns.map(col => {
            const val = (item as any)[col];
            if (val !== null && typeof val === 'object') {
              return JSON.stringify(val);
            }
            return val;
          });
        });
        
        const batchSize = 100;
        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = rows.slice(i, i + batchSize);
          const placeholders = batch.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ');
          const sql = `INSERT INTO ${this.tableName} (${columns.join(', ')}) VALUES ${placeholders}`;
          const values = batch.flat();
          await conn.query(sql, values);
        }
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // Append a single record
  async add(item: T): Promise<void> {
    const columns = Object.keys(item);
    const values = columns.map(col => {
      const val = (item as any)[col];
      if (val !== null && typeof val === 'object') {
        return JSON.stringify(val);
      }
      return val;
    });
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${this.tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
    await pool.query(sql, values);
  }

  // Add multiple records (useful for sync queues and bulk imports)
  async addMany(newItems: T[]): Promise<void> {
    if (newItems.length === 0) return;
    const columns = Object.keys(newItems[0]);
    const rows = newItems.map(item => {
      return columns.map(col => {
        const val = (item as any)[col];
        if (val !== null && typeof val === 'object') {
          return JSON.stringify(val);
        }
        return val;
      });
    });
    
    const batchSize = 100;
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const placeholders = batch.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ');
      const sql = `INSERT INTO ${this.tableName} (${columns.join(', ')}) VALUES ${placeholders}`;
      const values = batch.flat();
      await pool.query(sql, values);
    }
  }
}
export default BaseRepository;
