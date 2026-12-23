import { Router } from 'express'
import bcrypt from 'bcrypt'
import { pool } from '../db/pool.js'
import { issueToken, requireUser } from '../auth.js'

const router = Router()

function credentials(req, res, next) {
  const { email, password } = req.body ?? {}
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ||
      typeof password !== 'string' || !password.length || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Provide a valid email and a password of up to 72 bytes.' })
  }
  req.credentials = { email: normalized, password }
  next()
}

router.post('/register', credentials, async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  if (!name || name.length > 120 || name.includes('\0')) {
    return res.status(400).json({ error: 'Enter a name of up to 120 characters.' })
  }
  const { email, password } = req.credentials
  const hash = await bcrypt.hash(password, 12)
  const { rows } = await pool.query(
    'INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id, email, name',
    [email, hash, name],
  )
  if (!rows.length) return res.status(409).json({ error: 'Email already registered.' })
  res.status(201).json({ user: rows[0] })
})

router.post('/login', credentials, async (req, res) => {
  const { email, password } = req.credentials
  const { rows: [user] } = await pool.query('SELECT id, email, password_hash FROM users WHERE email = $1', [email])
  if (!user || !await bcrypt.compare(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' })
  }
  res.json({ token: issueToken(user.id) })
})

router.get('/me', requireUser, async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, name FROM users WHERE id = $1', [req.userId])
  if (!rows.length) return res.sendStatus(401)
  res.json({ user: rows[0] })
})

export default router
