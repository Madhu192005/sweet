import express from 'express'
import healthRouter from './routes/health.js'
import authRouter from './routes/auth.js'
import readingsRouter from './routes/readings.js'

const app = express()

app.use(express.json())
app.use('/api', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/readings', readingsRouter)
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' })
  if (err.status === 413) return res.sendStatus(413)
  res.sendStatus(500)
})

export default app
