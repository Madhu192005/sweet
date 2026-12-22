import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { Client } from 'pg'

test('deployed readings schema enforces range, slots and uniqueness', async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    const users = await db.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $3), ($2, $3) RETURNING id',
      [`a-${randomUUID()}@example.invalid`, `b-${randomUUID()}@example.invalid`, 'test'],
    )
    const [alice, bob] = users.rows.map(row => row.id)
    const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']
    const insert = (user, date, slot, value) => db.query(
      'INSERT INTO readings (user_id, reading_date, time_slot, glucose_mg_dl) VALUES ($1,$2,$3,$4)',
      [user, date, slot, value],
    )
    async function expectViolation(args, code) {
      await db.query('SAVEPOINT invalid_reading')
      await assert.rejects(insert(...args), { code })
      await db.query('ROLLBACK TO SAVEPOINT invalid_reading')
    }

    const today = '2025-01-01'
    const tomorrow = '2025-01-02'
    for (const slot of slots) await insert(alice, today, slot, 40)
    await insert(bob, today, slots[0], 600)
    await insert(alice, tomorrow, slots[0], 600)
    await expectViolation([alice, today, slots[0], 100], '23505')
    for (const value of [39, 601]) {
      await expectViolation([bob, tomorrow, slots[0], value], '23514')
    }
    for (const slot of ['bedtime', 'fasting', 'before_lunch', 'after_dinner', '']) {
      await expectViolation([bob, tomorrow, slot, 100], '23514')
    }
  } finally {
    try {
      await db.query('ROLLBACK')
    } finally {
      await db.end()
    }
  }
})
