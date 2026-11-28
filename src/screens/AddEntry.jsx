import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addEntry } from '../api.js'

const ACTIVITIES = [
  'Site meeting and progress review',
  'Check quantities against drawings',
  'Health and safety inspection',
  'Update programme and site diary',
]

export default function AddEntry() {
  const nav = useNavigate()
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    activity: ACTIVITIES[0],
    hours: 8,
    notes: '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm({ ...form, [k]: v })

  async function save() {
    setSaving(true)
    setError('')
    try {
      await addEntry(form)
      nav('/logbook')
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  return (
    <main>
      <h1>Add logbook entry</h1>

      <label htmlFor="date">Date</label>
      <input id="date" type="date" value={form.date} onChange={e => set('date', e.target.value)} />

      <label htmlFor="act">Activity</label>
      <select id="act" value={form.activity} onChange={e => set('activity', e.target.value)}>
        {ACTIVITIES.map(a => <option key={a}>{a}</option>)}
      </select>

      <label htmlFor="hrs">Hours</label>
      <input id="hrs" type="number" min="1" max="12" value={form.hours}
        onChange={e => set('hours', e.target.value)} />

      <label htmlFor="notes">Notes</label>
      <textarea id="notes" value={form.notes} onChange={e => set('notes', e.target.value)} />

      {error && <div className="err" role="alert">{error}</div>}

      <div className="row">
        <button className="btn alt" onClick={() => nav('/logbook')}>Cancel</button>
        <button className="btn" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save entry'}</button>
      </div>
    </main>
  )
}