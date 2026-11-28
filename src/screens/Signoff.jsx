import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getEntries, signOff } from '../api.js'

const RATINGS = ['Not even close', 'Some way to go', 'Getting there', 'We are there']

export default function Signoff() {
  const nav = useNavigate()
  const [entries, setEntries] = useState(null)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () =>
    getEntries()
      .then(setEntries)
      .catch(() => setError('Cannot reach the server. Is the mock API running on port 3001?'))

  useEffect(() => { load() }, [])

  const pending = entries ? entries.filter(e => e.status === 'pending') : []
  const current = pending[0]

  async function decide(decision) {
    if (decision === 'signed' && !rating) {
      setError('Choose a rating before signing off.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await signOff(current.id, { decision, rating: rating || undefined, comment })
      setMsg(decision === 'signed'
        ? 'Signed off. Your name and the time are saved with this entry.'
        : 'Sent back with your comment.')
      setRating(0)
      setComment('')
      await load()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <main>
      <h1>Supervisor sign-off</h1>
      <div className="roles"><span>Student</span><span className="on">Supervisor</span></div>

      {!entries && !error && <p className="hint">Loading…</p>}
      {msg && <div className="ok" role="status">{msg}</div>}
      {error && <div className="err" role="alert">{error}</div>}

      {entries && !current && <p>No entries are waiting for sign-off.</p>}

      {current && (
        <>
          <p className="hint">{pending.length} waiting</p>
          <div className="entry">
            <div className="h"><span>{current.date} · {current.hours} h</span></div>
            <p>{current.activity}</p>
            {current.notes && <div className="audit">{current.notes}</div>}
          </div>

          <label>Rating</label>
          <div className="rate">
            {RATINGS.map((name, i) => (
              <button key={name} type="button" aria-pressed={rating === i + 1}
                onClick={() => setRating(i + 1)}>
                <b>{i + 1}</b>{name}
              </button>
            ))}
          </div>

          <label htmlFor="cm">Comment</label>
          <textarea id="cm" value={comment} onChange={e => setComment(e.target.value)} />

          <div className="row">
            <button className="btn alt" disabled={busy} onClick={() => decide('rejected')}>Send back</button>
            <button className="btn" disabled={busy} onClick={() => decide('signed')}>Sign off</button>
          </div>
          <p className="hint">Your name and the time are saved with this decision.</p>
        </>
      )}

      <button className="btn alt" onClick={() => nav('/logbook')}>Back to logbook</button>
    </main>
  )
}