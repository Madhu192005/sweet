import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import request from 'supertest'
import app from '../src/app.js'
import { issueToken } from '../src/auth.js'
import { pool } from '../src/db/pool.js'

test('readings and calendar reports stay scoped to the authenticated account', async () => {
  const emails = [randomUUID(), randomUUID()].map(id => id + '@example.invalid')
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1,$3),($2,$3) RETURNING id', [...emails, 'test'],
    )
    const [a, b] = rows.map(row => 'Bearer ' + issueToken(row.id))
    const sample = { date: '2026-01-01', slot: 'After lunch', value: 120 }
    const create = (auth, fields) => request(app).post('/api/readings').set('Authorization', auth).send({ ...sample, ...fields })
    const read = (auth, period) => request(app).get('/api/readings').set('Authorization', auth).query({ date: sample.date, period })
    await request(app).get('/api/readings').expect(401)
    const { body: { id } } = await create(a, {}).expect(201)
    await create(a, {}).expect(409)
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    for (const fields of [
      { date: undefined }, { slot: undefined }, { value: undefined },
      { date: tomorrow.toLocaleDateString('sv-SE') }, { value: null }, { value: '' },
      { slot: 'Bedtime' }, { value: '120' }, { value: 120.5 }, { value: 39 }, { value: 601 },
    ]) {
      await create(a, fields).expect(400)
      await request(app).put('/api/readings/' + id).set('Authorization', a).send({ ...sample, ...fields }).expect(400)
    }
    for (const value of [40, 600]) {
      await create(a, { date: '2024-02-29', slot: value === 40 ? 'After lunch' : 'After dinner', value }).expect(201)
    }
    await create(a, { date: '2026-02-30' }).expect(400)
    await create(a, { date: '2025-12-31', value: 80 }).expect(201)
    await create(a, { date: '2026-01-02', value: 150 }).expect(201)
    for (const slot of ['Morning (fasting)', 'After breakfast', 'After dinner']) {
      await create(a, { date: '2026-01-02', slot }).expect(201)
    }
    await create(a, { date: '2026-01-02' }).expect(409)
    await request(app).put('/api/readings/' + id).set('Authorization', a)
      .send({ ...sample, date: '2026-01-02' }).expect(409)
    const full = await request(app).get('/api/readings?date=2026-01-02').set('Authorization', a).expect(200)
    assert.equal(full.body.report.count, 4)
    await create(b, { value: 200 }).expect(201)
    const month = await request(app).get('/api/readings?date=2026-01-02&period=month').set('Authorization', a).expect(200)
    assert.deepEqual(month.body.trend, [
      sample,
      { date: '2026-01-02', slot: 'Morning (fasting)', value: 120 },
      { date: '2026-01-02', slot: 'After breakfast', value: 120 },
      { date: '2026-01-02', slot: 'After lunch', value: 150 },
      { date: '2026-01-02', slot: 'After dinner', value: 120 },
    ])
    assert.deepEqual((await read(b, 'month')).body.trend, [{ ...sample, value: 200 }])
    assert.deepEqual((await read(b, 'previous')).body.trend, [])
    const other = await read(b, 'daily').expect(200)
    assert.deepEqual(other.body.readings.map(row => row.value), [200])
    await request(app).put('/api/readings/' + id).set('Authorization', b).send(sample).expect(404)
    await request(app).delete('/api/readings/' + id).set('Authorization', b).expect(404)
    for (const [period, value] of [['daily', 120], ['month', 120], ['previous', 80]]) {
      const { body } = await read(a, period).expect(200)
      assert.deepEqual(body.report, { highest: value, lowest: value, average: value, count: 1 })
      assert.deepEqual(body.readings, [{ id, slot: sample.slot, value: sample.value }])
      if (period === 'month') assert.deepEqual(body.trend, [sample])
      if (period === 'previous') assert.deepEqual(body.trend, [{ ...sample, date: '2025-12-31', value: 80 }])
    }
    await request(app).delete('/api/readings/' + id).set('Authorization', a).expect(204)
    assert.deepEqual((await read(a, 'daily')).body.report, { highest: null, lowest: null, average: null, count: 0 })
  } finally {
    try { await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [emails]) }
    finally { await pool.end() }
  }
})
