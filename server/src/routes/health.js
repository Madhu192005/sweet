import { Router } from 'express'
import { pool } from '../db/pool.js'

const router = Router()

router.get('/health', async (_request, response) => {
  try {
    await pool.query('SELECT 1')
    response.status(200).json({ status: 'ok', database: 'connected' })
  } catch (error) {
    console.error('Database health check failed:', error.message)
    response.status(503).json({ status: 'error', database: 'disconnected' })
  }
})

export default router
