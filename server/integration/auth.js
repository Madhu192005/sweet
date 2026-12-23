import 'dotenv/config'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import bcrypt from 'bcrypt'
import app from '../src/app.js'
import { pool } from '../src/db/pool.js'

test('registration, login and protected profile use the deployed users table', async () => {
  const email = `reader-${randomUUID()}@example.invalid`
  const password = randomUUID()
  let user
  try {
    const health = await request(app).get('/api/health').expect(200)
    assert.equal(health.body.database, 'connected')
    const name = 'Robin Example'
    const registration = await request(app).post('/api/auth/register').send({ name, email, password }).expect(201)
    user = registration.body.user
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id=$1', [user.id])
    assert.ok(await bcrypt.compare(password, rows[0].password_hash))
    await request(app).post('/api/auth/register').send({ name, email, password }).expect(409)
    await request(app).post('/api/auth/login').send({ email, password: 'incorrect' }).expect(401)
    const login = await request(app).post('/api/auth/login').send({ email, password }).expect(200)
    const profile = await request(app).get('/api/auth/me').set('Authorization', 'Bearer ' + login.body.token).expect(200)
    assert.deepEqual(profile.body, { user: { id: user.id, email, name } })
  } finally {
    try {
      if (user) await pool.query('DELETE FROM users WHERE id=$1 AND email=$2', [user.id, email])
    } finally {
      await pool.end()
    }
  }
})
