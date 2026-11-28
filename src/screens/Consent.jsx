import { useNavigate } from 'react-router-dom'
import { useApp } from '../state.jsx'

const PARTNERS = [
  ['cidb', 'cidb', 'Name, student number and placement, to count you towards BUILD goals.'],
  ['tut', 'Tshwane University of Technology', 'Signed logbook entries, for your WIL coordinator.'],
  ['bnl', 'CBE Built Environment National Logbook', 'Your record and signed entries, once you are ready to register.'],
]

export default function Consent() {
  const { consent, setConsent } = useApp()
  const nav = useNavigate()

  return (
    <main>
      <h1>Choose what to share</h1>
      {PARTNERS.map(([key, name, desc]) => (
        <label key={key} className="consent">
          <span><b>{name}</b><small>{desc}</small></span>
          <input type="checkbox" checked={consent[key]}
            onChange={e => setConsent({ ...consent, [key]: e.target.checked })} />
        </label>
      ))}
      <button className="btn" onClick={() => nav('/placement')}>Save choices</button>
    </main>
  )
}