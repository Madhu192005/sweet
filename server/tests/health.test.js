import { afterEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

vi.mock('../src/db/pool.js', () => ({
  pool: {
    query: vi.fn(),
  },
}))

import { pool } from '../src/db/pool.js'
import app from '../src/app.js'

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('GET /api/health', () => {
  it('reports a healthy API when the database responds', async () => {
    pool.query.mockResolvedValue({ rows: [{ '?column?': 1 }] })

    const response = await request(app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok', database: 'connected' })
    expect(pool.query).toHaveBeenCalledWith('SELECT 1')
  })

  it('reports service unavailable and logs when the database query fails', async () => {
    const error = new Error('database unavailable')
    pool.query.mockRejectedValue(error)
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await request(app).get('/api/health')

    expect(response.status).toBe(503)
    expect(response.body).toEqual({ status: 'error', database: 'disconnected' })
    expect(logError).toHaveBeenCalledWith('Database health check failed:', error.message)
  })
})
