import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

function formatDate(date, includeYear = false) {
  return new Date(date + 'T12:00:00').toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: includeYear ? 'numeric' : undefined,
  })
}

function ReadingTooltip({ active, payload }) {
  const reading = payload?.[0]?.payload
  if (!active || !reading) return null
  return <div className="trend-tooltip">
    <strong>{formatDate(reading.date, true)}</strong>
    <p>{reading.slot}</p>
    <strong>{reading.value} mg/dL</strong>
  </div>
}

export default function GlucoseTrend({ readings }) {
  // Keep every recorded slot on the axis, but label each date only once.
  const data = readings.map((reading, index) => ({ ...reading, index }))
  const ticks = data.filter(({ date, index }) => date !== data[index - 1]?.date)
    .map(({ index }) => index)
  return <section className="trend" aria-label="Monthly glucose trend">
    <h3>Glucose trend</h3>
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#dce8e2" strokeDasharray="4 4" />
        <XAxis dataKey="index" ticks={ticks} tickFormatter={index => formatDate(data[index].date)}
          minTickGap={18} padding={{ left: 10, right: 10 }} tickLine={false} stroke="#556e6b" />
        <YAxis width={56} allowDecimals={false} domain={['dataMin - 10', 'dataMax + 10']}
          label={{ value: 'mg/dL', angle: -90, position: 'insideLeft', fill: '#556e6b' }}
          tickLine={false} axisLine={false} stroke="#556e6b" />
        <Tooltip content={<ReadingTooltip />} isAnimationActive={false} />
        <Line dataKey="value" type="linear" stroke="#086d60" strokeWidth={2}
          dot={{ r: 3.5, fill: '#086d60', stroke: 'white', strokeWidth: 1 }}
          activeDot={{ r: 5 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </section>
}
