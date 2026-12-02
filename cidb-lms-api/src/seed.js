// Loads sql/seed.sql into the database. Run:  npm run seed
import fs from 'node:fs'
import mysql from 'mysql2/promise'

const c = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cidb_lms', multipleStatements: true,
})
await c.query(fs.readFileSync(new URL('../sql/seed.sql', import.meta.url), 'utf8'))
console.log('Sample data loaded.')
await c.end()
