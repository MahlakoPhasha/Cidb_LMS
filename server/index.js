import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json())

// Sample data in memory (resets when the server restarts)
let consent = { cidb: true, tut: true, bnl: false }
let entries = [
  { id: 'E-1', date: '2026-11-23', activity: 'Read and interpret site drawings', hours: 6,
    status: 'signed', signedBy: 'Supervisor', signedAt: '2026-11-23T16:10:00+02:00', rating: 3 },
  { id: 'E-2', date: '2026-11-24', activity: 'Set out foundation lines', hours: 7, status: 'pending' },
]
const audit = []
const log = (type, detail) => audit.push({ type, detail, at: new Date().toISOString() })

// Consent
app.get('/api/consent', (req, res) => res.json(consent))
app.put('/api/consent', (req, res) => {
  const before = consent
  consent = { ...consent, ...req.body }
  for (const k of Object.keys(consent))
    if (before[k] !== consent[k]) log(consent[k] ? 'consent_granted' : 'consent_withdrawn', { partner: k })
  res.json(consent)
})

// Logbook entries
app.get('/api/entries', (req, res) => res.json(entries))
app.post('/api/entries', (req, res) => {
  const { date, activity, hours, notes } = req.body
  if (!date || !activity || !hours)
    return res.status(400).json({ error: 'date, activity and hours are required' })
  const entry = { id: 'E-' + (entries.length + 1), date, activity, hours: Number(hours), notes, status: 'pending' }
  entries.push(entry)
  log('entry_created', { id: entry.id })
  res.status(201).json(entry)
})
app.post('/api/entries/:id/signoff', (req, res) => {
  const e = entries.find(x => x.id === req.params.id)
  if (!e) return res.status(404).json({ error: 'not found' })
  const { decision, rating, comment } = req.body // 'signed' or 'rejected'
if (e.status !== 'pending') return res.status(409).json({ error: 'Entry has already been decided' })
if (!['signed', 'rejected'].includes(decision)) return res.status(400).json({ error: 'decision must be signed or rejected' })
if (decision === 'signed' && !(rating >= 1 && rating <= 4)) return res.status(400).json({ error: 'A rating from 1 to 4 is required' })
  Object.assign(e, { status: decision, rating, comment, signedBy: 'Supervisor', signedAt: new Date().toISOString() })
  log('signoff', { id: e.id, decision })
  res.json(e)
})

// Mock partners behind the consent gate (swap the bnl function for the real call later)
const adapters = {
  bnl: payload => ({ status: 202, body: { received: true, ref: 'BNL-MOCK-' + Date.now() } }),
  tut: payload => ({ status: 202, body: { received: true } }),
}
app.post('/api/share/:partner', (req, res) => {
  const partner = req.params.partner
  if (!adapters[partner]) return res.status(404).json({ error: 'unknown partner' })
  if (!consent[partner]) {
    log('share_blocked', { partner })
    return res.status(403).json({ error: 'NO_CONSENT' })
  }
  const payload = { schema: '0.1-assumed', entries: entries.filter(e => e.status === 'signed') }
  const out = adapters[partner](payload)
  log('share', { partner, count: payload.entries.length })
  res.status(out.status).json(out.body)
})

// Dashboard numbers
app.get('/api/dashboard', (req, res) => {
  const rows = [
    { group: 'WIL students (M3)', people: 3, months: 4, rate: 18000 },
    { group: 'Learners (M1)', people: 1, months: 3, rate: 8000 },
  ]
  const credit = rows.reduce((s, r) => s + r.people * r.months * r.rate, 0)
  res.json({ goal: 328500, credit, signedEntries: entries.filter(e => e.status === 'signed').length, rows })
})
app.get('/api/audit', (req, res) => res.json(audit))

app.listen(3001, () => console.log('Mock API running on http://localhost:3001'))