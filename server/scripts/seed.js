import 'dotenv/config'
import bcrypt from 'bcrypt'
import { pool } from '../src/db/pool.js'

const email = 'robin.demo@example.invalid'
const password = 'Sweety-Demo-2026!'
const now = new Date()
const date = (monthOffset, day) => new Date(now.getFullYear(), now.getMonth() + monthOffset, day)
  .toLocaleDateString('sv-SE')
const samples = [
  [date(-1, 4), 'Morning (fasting)', 94],
  [date(-1, 19), 'After lunch', 141],
  [date(-1, 19), 'After dinner', 130],
  [date(0, 1), 'After dinner', 128],
  [date(0, now.getDate()), 'Morning (fasting)', 98],
  [date(0, now.getDate()), 'After breakfast', 134],
  [date(0, now.getDate()), 'After lunch', 122],
]

const client = await pool.connect()
try {
  await client.query('BEGIN')
  await client.query(`INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3)
    ON CONFLICT (email) DO UPDATE SET name = COALESCE(users.name, EXCLUDED.name)`,
  [email, await bcrypt.hash(password, 12), 'Robin Demo'])
  const { rows: [user] } = await client.query(
    'SELECT id, password_hash FROM users WHERE email = $1 FOR UPDATE', [email],
  )
  if (!await bcrypt.compare(password, user.password_hash)) {
    throw new Error('Demo email already belongs to an account with different credentials.')
  }
  for (const [day, slot, value] of samples) {
    await client.query(`INSERT INTO readings (user_id, reading_date, time_slot, glucose_mg_dl)
      VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, reading_date, time_slot)
      DO UPDATE SET glucose_mg_dl = EXCLUDED.glucose_mg_dl`, [user.id, day, slot, value])
  }
  await client.query('COMMIT')
  console.log('Seeded %d sample readings for %s.', samples.length, email)
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await pool.end()
}
