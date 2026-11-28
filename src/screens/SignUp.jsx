import { useNavigate } from 'react-router-dom'
import { useApp } from '../state.jsx'

const TYPES = [
  ['wil', 'WIL student', 'Method 3'],
  ['learner', 'Learner', 'Method 1'],
  ['app', 'Apprentice', 'Method 2'],
  ['cand', 'Candidate', 'Method 4'],
]

export default function SignUp() {
  const { user, setUser } = useApp()
  const nav = useNavigate()
  const set = (k, v) => setUser({ ...user, [k]: v })

  return (
    <main>
      <h1>Create your account</h1>
      <label htmlFor="contact">Phone number or email</label>
      <input id="contact" value={user.contact} inputMode="tel"
        onChange={e => set('contact', e.target.value)} />

      <label>I am a</label>
      <div className="chips">
        {TYPES.map(([id, name, method]) => (
          <button key={id} type="button" className="chip"
            aria-pressed={user.type === id} onClick={() => set('type', id)}>
            <b>{name}</b>{method}
          </button>
        ))}
      </div>

      <label htmlFor="sn">Student number</label>
      <input id="sn" value={user.studentNo} inputMode="numeric"
        onChange={e => set('studentNo', e.target.value)} />
<button className="btn" onClick={() => nav('/consent')}>Continue</button>
    </main>
  )
}