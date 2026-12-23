import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'
import app from '../src/app.js'
import { pool } from '../src/db/pool.js'

vi.mock('../src/db/pool.js', () => ({ pool: { query: vi.fn() } }))

const user = { id: '17', email: 'reader@example.invalid' }
const password = 'test password'
const register = body => request(app).post('/api/auth/register').send(body)
const login = body => request(app).post('/api/auth/login').send(body)

beforeEach(() => {
  pool.query.mockReset()
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'))
})

describe('authentication', () => {
  it('normalizes email and stores a bcrypt hash', async () => {
    pool.query.mockResolvedValue({ rows: [user] })
    const response = await register({ name: ' Robin Demo ', email: ' READER@example.invalid ', password }).expect(201)
    expect(response.body).toEqual({ user })
    const [email, hash, name] = pool.query.mock.calls[0][1]
    expect(name).toBe('Robin Demo')
    expect(email).toBe(user.email)
    expect(await bcrypt.compare(password, hash)).toBe(true)
  })

  it('rejects duplicate registrations', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    await register({ name: 'Robin', email: user.email, password }).expect(409)
  })

  it('requires a nonblank registration name', async () => {
    for (const name of [undefined, '   ', 'a'.repeat(121)]) {
      await register({ name, email: user.email, password }).expect(400)
    }
    expect(pool.query).not.toHaveBeenCalled()
  })

  it.each([
    { email: 'invalid', password },
    { email: user.email, password: '' },
    { email: user.email, password: 'é'.repeat(37) },
  ])('rejects invalid credentials before querying', async body => {
    await register(body).expect(400)
    await login(body).expect(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  it('returns the same response for an unknown account and wrong password', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({
      rows: [{ ...user, password_hash: await bcrypt.hash('different', 4) }],
    })
    const body = { email: user.email, password }
    const unknown = await login(body).expect(401)
    const wrong = await login(body).expect(401)
    expect(wrong.body).toEqual(unknown.body)
  })

  it('uses the signed subject to retrieve the current user', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ...user, password_hash: await bcrypt.hash(password, 4) }] })
    const { body } = await login({ email: user.email, password }).expect(200)
    pool.query.mockResolvedValueOnce({ rows: [user] })
    const response = await request(app).get('/api/auth/me?id=19').set('Authorization', 'Bearer ' + body.token).expect(200)
    expect(response.body).toEqual({ user })
    expect(pool.query.mock.lastCall[1]).toEqual([user.id])
    pool.query.mockResolvedValueOnce({ rows: [] })
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer ' + body.token).expect(401)
  })

  it('rejects missing, invalid, expired and incorrectly signed tokens before querying', async () => {
    const expired = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: -1 })
    const otherKey = jwt.sign({ sub: user.id }, randomBytes(32))
    for (const token of ['', 'invalid', expired, otherKey]) {
      const req = request(app).get('/api/auth/me')
      if (token) req.set('Authorization', 'Bearer ' + token)
      await req.expect(401)
    }
    expect(pool.query).not.toHaveBeenCalled()
  })
})
