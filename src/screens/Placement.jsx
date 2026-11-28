import { useNavigate } from 'react-router-dom'
import { useApp } from '../state.jsx'

const CONTRACTORS = ['Sample Build (Pty) Ltd', 'Demo Civils CC']
const CONTRACTS = ['Sample School Upgrade, Tshwane', 'Demo Road Resurfacing']
const SUPERVISORS = ['Ms N. Sample (Site supervisor)', 'Mr T. Demo (Site agent)']

function Field({ id, label, value, options, onChange }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </>
  )
}

export default function Placement() {
  const { user, placement, setPlacement } = useApp()
  const nav = useNavigate()
  const set = (k, v) => setPlacement({ ...placement, [k]: v })

  return (
    <main>
      <h1>Your placement</h1>
      <Field id="contractor" label="Contractor" value={placement.contractor}
        options={CONTRACTORS} onChange={v => set('contractor', v)} />
      <Field id="contract" label="Contract" value={placement.contract}
        options={CONTRACTS} onChange={v => set('contract', v)} />
      <Field id="supervisor" label="Supervisor" value={placement.supervisor}
        options={SUPERVISORS} onChange={v => set('supervisor', v)} />

      <label htmlFor="start">Start date</label>
      <input id="start" type="date" value={placement.start}
        onChange={e => set('start', e.target.value)} />

      <div className="check">✓ You are on one training method only.</div>
      <div className="check">✓ You will be registered with the cidb for this contract.</div>
      {user.type === 'wil' && (
        <div className="sum">Counts towards the contract goal at R18 000 a month (Method 3, unemployed learner).</div>
      )}

      <div className="row">
        <button className="btn alt" onClick={() => nav('/consent')}>Back</button>
        <button className="btn" onClick={() => nav('/logbook')}>Start logbook</button>
      </div>
    </main>
  )
}