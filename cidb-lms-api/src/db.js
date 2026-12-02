import mysql from 'mysql2/promise'

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cidb_lms',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true, // DECIMAL columns (hours) come back as numbers
  dateStrings: ['DATE'], // DATE columns come back as 'YYYY-MM-DD'
  timezone: 'Z',
})
// Every connection works in UTC so saved times are consistent
pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"))

export const rows = async (sql, params = [], c = pool) => (await c.query(sql, params))[0]
export const one = async (sql, params = [], c = pool) => (await rows(sql, params, c))[0] || null
export const run = async (sql, params = [], c = pool) => (await c.query(sql, params))[0] // result has insertId
export async function tx(fn) {
  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const out = await fn(c)
    await c.commit()
    return out
  } catch (e) {
    await c.rollback()
    throw e
  } finally {
    c.release()
  }
}
