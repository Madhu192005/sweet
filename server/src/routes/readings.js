import { Router } from 'express'
import { requireUser } from '../auth.js'
import { pool } from '../db/pool.js'

const router = Router()
const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']
router.use(requireUser)

function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)
}

router.get('/', async (req, res) => {
  const { date, period = 'daily' } = req.query
  if (!validDate(date)) return res.status(400).json({ error: 'Choose a valid date.' })
  if (!['daily', 'month', 'previous'].includes(period)) {
    return res.status(400).json({ error: 'Choose a valid report period.' })
  }
  const params = [req.userId, date]
  const [daily, report] = await Promise.all([
    pool.query(`SELECT id, time_slot AS slot, glucose_mg_dl AS value FROM readings
      WHERE user_id = $1 AND reading_date = $2 ORDER BY array_position($3::text[], time_slot)`,
    [...params, slots]),
    pool.query(`WITH dates AS (
        SELECT $2::date AS day, date_trunc('month', $2::date::timestamp)::date AS month_start
      )
      SELECT max(glucose_mg_dl) AS highest, min(glucose_mg_dl) AS lowest,
        round(avg(glucose_mg_dl), 1)::float8 AS average, count(*)::int AS count,
        CASE WHEN $3 <> 'daily' THEN json_agg(
          json_build_object('date', reading_date, 'slot', time_slot, 'value', glucose_mg_dl)
          ORDER BY reading_date, array_position($4::text[], time_slot)
        ) END AS trend
      FROM readings, dates WHERE user_id = $1 AND reading_date BETWEEN
        CASE $3 WHEN 'daily' THEN day WHEN 'month' THEN month_start
          ELSE (month_start - interval '1 month')::date END
        AND CASE $3 WHEN 'previous' THEN month_start - 1 ELSE day END`, [...params, period, slots]),
  ])
  const { trend, ...summary } = report.rows[0]
  res.json({ readings: daily.rows, report: summary, trend: trend ?? [] })
})

router.param('id', (req, res, next, id) => {
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) {
    return res.status(400).json({ error: 'Invalid reading ID.' })
  }
  next()
})

async function save(req, res, next) {
  const { date, slot, value } = req.body ?? {}
  if (!validDate(date)) return res.status(400).json({ error: 'Choose a valid date.' })
  if (date > new Date().toLocaleDateString('sv-SE')) {
    return res.status(400).json({ error: 'The reading date cannot be in the future.' })
  }
  if (!slots.includes(slot)) return res.status(400).json({ error: 'Choose one of the four time slots.' })
  if (value == null || value === '') return res.status(400).json({ error: 'Glucose value is required.' })
  if (!Number.isInteger(value) || value < 40 || value > 600) {
    return res.status(400).json({ error: 'Enter a whole number between 40 and 600 mg/dL.' })
  }
  const args = [req.userId, date, slot, value]
  const id = req.params.id
  try {
    const result = id
      ? await pool.query(`UPDATE readings SET reading_date=$2, time_slot=$3, glucose_mg_dl=$4
          WHERE user_id=$1 AND id=$5 RETURNING id`, [...args, id])
      : await pool.query(`INSERT INTO readings (user_id, reading_date, time_slot, glucose_mg_dl)
          VALUES ($1,$2,$3,$4) RETURNING id`, args)
    if (!result.rowCount) return res.status(404).json({ error: 'Reading no longer exists.' })
    res.status(id ? 200 : 201).json(result.rows[0])
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'A reading already exists for this date and time slot.' })
    next(error)
  }
}
router.post('/', save)
router.put('/:id', save)
router.delete('/:id', async (req, res) => {
  const result = await pool.query('DELETE FROM readings WHERE user_id=$1 AND id=$2', [req.userId, req.params.id])
  if (!result.rowCount) return res.status(404).json({ error: 'Reading no longer exists.' })
  res.sendStatus(204)
})

export default router
