import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { api } from './api'
import Icon from './Icon'

const GlucoseTrend = lazy(() => import('./GlucoseTrend'))

const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']
const periods = { daily: 'Daily', month: 'Month to date', previous: 'Previous month' }
const periodIds = Object.keys(periods)
const metrics = [['highest', 'Highest', 'up'], ['lowest', 'Lowest', 'down'], ['average', 'Average', 'pulse'], ['count', 'Reading count', 'count']]
const today = () => new Date().toLocaleDateString('sv-SE')
const format = (date, options) => date.toLocaleDateString(undefined, options)

function reportDates(date, period) {
  const end = new Date(date + 'T12:00:00')
  if (period === 'daily') return format(end, { month: 'long', day: 'numeric', year: 'numeric' })
  if (period === 'previous') {
    end.setDate(0)
    return format(end, { month: 'long', year: 'numeric' })
  }
  const start = new Date(end)
  start.setDate(1)
  return format(start, { month: 'short', day: 'numeric' }) + ' – ' + format(end, { month: 'short', day: 'numeric', year: 'numeric' })
}

function ReadingDialog({ mode, reading, date, initialSlot, close, saved, token, expired }) {
  const dialog = useRef(null)
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const deleting = mode === 'delete'
  const title = deleting ? 'Delete reading?' : mode === 'edit' ? 'Edit reading' : 'Add reading'
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  async function submit(event) {
    event.preventDefault()
    if (lock.current) return
    const form = new FormData(event.currentTarget)
    if (!deleting) {
      const { date, value } = event.currentTarget.elements
      if (date.validity.rangeOverflow) return setError('The reading date cannot be in the future.')
      if (!date.validity.valid) return setError('Choose a valid date.')
      if (value.validity.valueMissing && !value.validity.badInput) return setError('Glucose value is required.')
      if (!value.validity.valid) return setError('Enter a whole number between 40 and 600 mg/dL.')
    }
    const body = deleting ? undefined : { date: form.get('date'), slot: form.get('slot'), value: Number(form.get('value')) }
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await api('readings' + (reading ? '/' + reading.id : ''), {
        token, method: deleting ? 'DELETE' : reading ? 'PUT' : 'POST', body,
      })
      saved(body?.date || date, deleting ? 'Reading deleted.' : 'Reading saved.')
    } catch (err) {
      if (err.status === 401) expired()
      else setError(err.message)
    } finally { lock.current = false; setBusy(false) }
  }
  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); if (!lock.current) close() }}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><button disabled={busy} onClick={close} aria-label="Close dialog" className="icon-button"><Icon name="close" /></button></div>
    <form noValidate onSubmit={submit}>
      {deleting ? <p>Delete the {reading.slot.toLowerCase()} reading of <strong>{reading.value} mg/dL</strong> for {reportDates(date, 'daily')}?</p> : <>
        <label>Date<input type="date" name="date" min="1000-01-01" max={today()} defaultValue={date} required /></label>
        <label>Time slot<select name="slot" defaultValue={reading?.slot || initialSlot}>{slots.map(slot => <option key={slot}>{slot}</option>)}</select></label>
        <label>Glucose (mg/dL)<input type="number" name="value" inputMode="numeric" min="40" max="600" step="1" placeholder="40–600" defaultValue={reading?.value} required /></label>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className={deleting ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Please wait…' : deleting ? 'Delete reading' : 'Save reading'}</button></div>
    </form>
  </dialog>
}

export default function Dashboard({ token, expired }) {
  const [date, setDate] = useState(today)
  const [period, setPeriod] = useState('daily')
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState('')
  const future = date > today()
  const valid = !future && /^[1-9]\d{3}-\d\d-\d\d$/.test(date)
  const query = new URLSearchParams({ date, period }).toString()
  const key = query + ':' + version
  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    api('readings?' + query, { token, signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult({ key, ...data })
    }).catch(err => {
      if (controller.signal.aborted) return
      if (err.status === 401) expired()
      else setResult({ key, error: err.message })
    })
    return () => controller.abort()
  }, [valid, query, key, token, expired])
  const active = valid && result?.key === key ? result : null
  const readings = active?.readings
  const nextSlot = slots.find(slot => !readings?.some(reading => reading.slot === slot))
  return <main className="shell">
    <div className="page-head"><div><p className="eyebrow"><i />Dashboard</p><h1>Glucose overview</h1></div>
      <label className="date-label">Selected date<input type="date" min="1000-01-01" max={today()} value={date} onChange={event => { setDate(event.target.value); setNotice('') }} /></label></div>
    {!valid && <p className="error" role="alert">{future ? 'The reading date cannot be in the future.' : 'Choose a valid date to see your journal.'}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    <section className="report" aria-labelledby="report-title">
      <div className="section-head"><div><h2 id="report-title">Glucose report</h2><p>{valid && reportDates(date, period)}</p></div>
        <div className="periods" role="tablist" aria-label="Report period">{periodIds.map((id, index) =>
          <button key={id} id={'tab-' + id} role="tab" aria-selected={period === id} aria-controls="report-panel"
            tabIndex={period === id ? 0 : -1} onClick={() => setPeriod(id)} onKeyDown={event => {
              const next = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[event.key]
              if (next === undefined) return
              event.preventDefault()
              event.currentTarget.parentElement.children[next].focus()
              setPeriod(periodIds[next])
            }}>{periods[id]}</button>)}</div></div>
      <div role="tabpanel" id="report-panel" aria-labelledby={'tab-' + period} aria-busy={valid && !active}>
      <div className="metrics">{metrics.map(([id, label, icon]) => <div key={id} className="metric">
        <div className="metric-icon"><Icon name={icon} /></div><h3>{label}</h3>
        <strong>{(id === 'average' ? active?.report?.average?.toFixed(1) : active?.report?.[id]) ?? '—'}</strong><small>{id === 'count' ? 'readings' : 'mg/dL'}</small>
      </div>)}</div>
      {active?.report?.count === 0 && <p className="report-empty">No readings for this period yet.</p>}
      {period !== 'daily' && active?.trend?.length > 0 && (
        <Suspense fallback={<p role="status">Loading chart…</p>}>
          <GlucoseTrend key={key} readings={active.trend} />
        </Suspense>
      )}
      </div>
    </section>
    {active?.error && <p className="error" role="alert">{active.error} <button onClick={() => setVersion(v => v + 1)}>Retry</button></p>}
    <section className="log" aria-labelledby="log-title">
      <div className="section-head"><div><h2 id="log-title">Daily readings</h2><p>{valid && reportDates(date, 'daily')}</p></div>
        <button className="primary" disabled={!readings || !nextSlot} onClick={() => setModal({ mode: 'add' })}><Icon name="plus" size={17} />Add reading</button></div>
      {readings && !nextSlot && <p className="notice" role="status">Daily limit reached. You can save up to four readings per day, one per time slot.</p>}
      {valid && !active && <p className="empty" role="status">Loading readings…</p>}
      {readings?.length === 0 && <div className="empty"><span><Icon name="journal" size={25} /></span><h3>No readings yet</h3><p>Add your first reading for this day.</p></div>}
      {readings?.length > 0 && <ul className="reading-list">{readings.map(reading => <li key={reading.id}>
        <span className="slot-icon"><Icon name="drop" size={18} /></span><strong>{reading.slot}</strong>
        <span className="reading-value">{reading.value} <small>mg/dL</small></span>
        {['edit', 'delete'].map(mode => <button className="icon-button" key={mode} aria-label={mode + ' ' + reading.slot} onClick={() => setModal({ mode, reading })}><Icon name={mode === 'edit' ? 'edit' : 'trash'} size={17} /></button>)}
      </li>)}</ul>}
    </section>
    {modal && <ReadingDialog {...modal} token={token} expired={expired} date={date} initialSlot={nextSlot}
      close={() => setModal(null)} saved={(day, message) => { setModal(null); setDate(day); setVersion(v => v + 1); setNotice(message) }} />}
  </main>
}
