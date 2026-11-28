import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getEntries } from '../api.js'

const LABEL = { signed: 'Signed off', pending: 'Waiting for supervisor', rejected: 'Sent back' }

export default function Logbook() {
  const nav = useNavigate()
  const [entries, setEntries] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getEntries()
      .then(setEntries)
      .catch(() => setError('Cannot reach the server. Is the mock API running on port 3001?'))
  }, [])

  return (
    <main>
      <h1>My logbook</h1>
      {error && <div className="err" role="alert">{error}</div>}
      {!entries && !error && <p className="hint">Loading…</p>}

      {entries && entries.length === 0 && <p className="hint">No entries yet. Add your first one.</p>}

      {entries && [...entries].reverse().map(e => (
        <div className="entry" key={e.id}>
          <div className="h">
            <span>{e.date} · {e.hours} h</span>
            <span className={'tag ' + e.status}>{LABEL[e.status]}</span>
          </div>
          <p>{e.activity}</p>
          {e.notes && <div className="audit">{e.notes}</div>}
          {e.signedAt && (
            <div className="audit">
              {e.signedBy}, {e.signedAt.slice(0, 10)}
              {e.rating ? ' · Rating ' + e.rating + '/4' : ''}
              {e.comment ? ' · “' + e.comment + '”' : ''}
            </div>
          )}
        </div>
      ))}

      <button className="btn" onClick={() => nav('/logbook/new')}>Add entry</button>
      <button className="btn alt" onClick={() => nav('/signoff')}>Open supervisor view</button>
      <button className="btn alt" onClick={() => nav('/placement')}>Back  placement</button>
    </main>
  )
}