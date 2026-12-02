import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addQualification, checkEligibility, getMeta, getPartners, register, requestCode, verifyCode } from '../api.js'
import { HOME, useSession } from '../session.jsx'
import { Err, Field, Icon, Load, Page, Tile, TypeIcon, useLoad } from '../ui.jsx'

// Set VITE_SHOW_DEMO=false in .env to hide the demo code hint on the Verify screen.
const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO !== 'false'

const draft = {
  get: () => { try { return JSON.parse(sessionStorage.getItem('cidb_reg')) || {} } catch { return {} } },
  set: (patch) => sessionStorage.setItem('cidb_reg', JSON.stringify({ ...draft.get(), ...patch })),
  clear: () => sessionStorage.removeItem('cidb_reg'),
}

// Shared by Login and the last registration step: ask for a code, remember who it was sent to, go to /verify
async function sendCode(id, nav) {
  const r = await requestCode(id)
  sessionStorage.setItem('cidb_identifier', id.trim())
  sessionStorage.setItem('cidb_hint', r.hint || '')
  nav('/verify')
}

export function Login() {
  const nav = useNavigate()
  const [id, setId] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function next() {
    setErr(''); setBusy(true)
    try { await sendCode(id, nav) } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page back={false} title="Sign in" sub="Use your phone number or email. We send you a code."
      footer={<div className="twoend"><span className="hint">New here? <Link to="/register/type" onClick={draft.clear}>Create an account</Link></span><button className="round" aria-label="Next" disabled={busy || !id.trim()} onClick={next}>{Icon.next}</button></div>}>
      <Err>{err}</Err>
      <Field label="Phone or email" htmlFor="id"><input id="id" type="text" inputMode="email" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && id.trim() && next()} /></Field>
    </Page>
  )
}

export function Verify() {
  const nav = useNavigate()
  const { login } = useSession()
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const identifier = sessionStorage.getItem('cidb_identifier')
  async function go() {
    setErr(''); setBusy(true)
    try {
      const r = await verifyCode(identifier, code)
      const d = draft.get()
      if (d.ready) {
        const { ready, verified, ...rest } = d
        const created = await register(rest)
        login(created.user); draft.clear(); nav('/register/profile')
      } else if (r.is_new) { draft.set({ identifier, verified: true }); nav('/register/type') }
      else { login(r.user); nav(HOME[r.user.role]) }
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title="Enter your code" sub={`We sent a code to ${identifier || 'you'}.`}
      footer={<button className="btn" disabled={busy || !code.trim()} onClick={go}>Continue</button>}>
      <Err>{err}</Err>
      <Field label="Code" htmlFor="code" hint={SHOW_DEMO ? sessionStorage.getItem('cidb_hint') : ''}><input id="code" type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} /></Field>
    </Page>
  )
}

function Steps({ n }) {
  return (
    <>
      <div className="bars" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</div>
      <p className="st">Step {n} of 3</p>
    </>
  )
}

const TYPES = [
  ['wil_student', 'WIL student'],
  ['learner', 'Learner'],
  ['apprentice', 'Apprentice'],
  ['candidate', 'Mentor'],
]

// Step 1 of 3
export function RegType() {
  const nav = useNavigate()
  const [type, setType] = useState(draft.get().learner_type || '')
  const [other, setOther] = useState(!!draft.get().registered_for_other)
  return (
    <Page title="Which best describes you?" sub="Pick your type so we can set up the right registration for you."
      footer={<div className="twoend"><button className={'pill' + (other ? ' on' : '')} aria-pressed={other} onClick={() => setOther(!other)}>Register someone else</button><button className="round" aria-label="Next" disabled={!type} onClick={() => { draft.set({ learner_type: type, registered_for_other: other }); nav('/register/details') }}>{Icon.next}</button></div>}>
      <Steps n={1} />
      <div className="grid2" role="radiogroup">
        {TYPES.map(([v, label, method]) => <Tile key={v} name="type" checked={type === v} onChange={() => setType(v)} title={label} sub={method} icon={TypeIcon[v]} />)}
      </div>
    </Page>
  )
}

// Step 2 of 3
export function RegDetails() {
  const nav = useNavigate()
  const d = draft.get()
  const meta = useLoad(getMeta)
  const [mode, setMode] = useState(d.identifier?.includes('@') ? 'email' : 'phone')
  const [f, setF] = useState({ identifier: d.identifier || '', full_name: d.full_name || '', student_number: d.student_number || '', province: d.province || '', discipline: d.discipline || '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const type = TYPES.find(([v]) => v === d.learner_type)
  async function go() {
    setErr(''); setBusy(true)
    try {
      if (!f.identifier.trim()) throw new Error(mode === 'email' ? 'Enter your email.' : 'Enter your phone number.')
      if (!f.full_name.trim()) throw new Error('Enter your name.')
      if (d.learner_type === 'wil_student' && !f.student_number.trim()) throw new Error('Enter your student number.')
      const r = await checkEligibility({ learner_type: d.learner_type, student_number: f.student_number })
      if (r.status !== 'eligible') throw new Error(r.message)
      draft.set({ ...f, identifier: f.identifier.trim(), eligibility_status: r.status, verified: d.verified && d.identifier === f.identifier.trim() })
      nav('/register/share')
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title="Your details" sub="We use these to create your account and confirm your eligibility."
      footer={<div className="twoend"><button className="pill" onClick={() => { setMode(mode === 'email' ? 'phone' : 'email'); setF({ ...f, identifier: '' }) }}>{mode === 'email' ? 'Use phone instead' : 'Use email instead'}</button><button className="round" aria-label="Next" disabled={busy} onClick={go}>{Icon.next}</button></div>}>
      <Steps n={2} />
      <Err>{err}</Err>
      {type && <div className="sel"><span><b>{type[1]}</b> · {type[2]}</span><Link to="/register/type">Change</Link></div>}
      <Field label={mode === 'email' ? 'Email address' : 'Phone number'} htmlFor="ident"><input id="ident" type={mode === 'email' ? 'email' : 'tel'} inputMode={mode === 'email' ? 'email' : 'tel'} autoComplete={mode === 'email' ? 'email' : 'tel'} value={f.identifier} onChange={set('identifier')} /></Field>
      <Field label="Student number" htmlFor="sn"><input id="sn" type="text" inputMode="numeric" value={f.student_number} onChange={set('student_number')} /></Field>
      <Field label="Full name" htmlFor="n"><input id="n" type="text" autoComplete="name" value={f.full_name} onChange={set('full_name')} /></Field>
      <Load state={meta}>{(m) => (
        <>
          <Field label="Province" htmlFor="pv"><select id="pv" value={f.province} onChange={set('province')}><option value="">Choose a province</option>{m.provinces.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Discipline" htmlFor="di"><select id="di" value={f.discipline} onChange={set('discipline')}><option value="">Choose a discipline</option>{m.disciplines.map((p) => <option key={p}>{p}</option>)}</select></Field>
        </>
      )}</Load>
    </Page>
  )
}

// Step 3 of 3
export function RegShare() {
  const nav = useNavigate()
  const { login } = useSession()
  const partners = useLoad(getPartners)
  const [granted, setGranted] = useState(draft.get().consents || {})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function finish(consents) {
    setErr(''); setBusy(true)
    try {
      const d = draft.get()
      if (d.verified) {
        // The code was already confirmed when this person tried to sign in
        const { ready, verified, ...rest } = d
        const r = await register({ ...rest, consents })
        login(r.user); draft.clear(); nav('/register/profile')
      } else {
        draft.set({ consents, ready: true })
        await sendCode(d.identifier, nav)
      }
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title="Share your data?" sub="Choose who may see your progress. You can change this any time."
      footer={<div className="twoend"><button className="pill" disabled={busy} onClick={() => { setGranted({}); finish({}) }}>Decline all</button><button className="round" aria-label="Next" disabled={busy} onClick={() => finish(granted)}>{Icon.next}</button></div>}>
      <Steps n={3} />
      <Err>{err}</Err>
      <Load state={partners}>{(list) => (
        <div className="stack">
          {list.map((o) => <Tile key={o.id} type="checkbox" checked={!!granted[o.id]} onChange={(e) => setGranted({ ...granted, [o.id]: e.target.checked })} title={o.name} sub={o.org_type.replace('_', ' ')} />)}
        </div>
      )}</Load>
      <p className="hint">Skipping everything is fine. You will still get your logbook. We send a code next to confirm your number or email.</p>
    </Page>
  )
}

export function RegProfile() {
  const nav = useNavigate()
  const [q, setQ] = useState({ title: '', level: '', institution: '' })
  const [added, setAdded] = useState([])
  const [err, setErr] = useState('')
  async function add() {
    setErr('')
    try { const r = await addQualification(q); setAdded([...added, r]); setQ({ title: '', level: '', institution: '' }) } catch (e) { setErr(e.message) }
  }
  return (
    <Page back={false} title="Your profile" sub="Add a qualification now or later."
      footer={<button className="btn" onClick={() => nav('/learner')}>{added.length ? 'Finish' : 'Skip for now'}</button>}>
      <Err>{err}</Err>
      {added.map((a) => <div className="card" key={a.id}><span className="a">{a.title}</span><span className="d">{[a.level, a.institution].filter(Boolean).join(' · ')}</span></div>)}
      <Field label="Qualification" htmlFor="qt"><input id="qt" type="text" value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} /></Field>
      <div className="grid2">
        <Field label="Level" htmlFor="ql"><input id="ql" type="text" value={q.level} onChange={(e) => setQ({ ...q, level: e.target.value })} /></Field>
        <Field label="Institution" htmlFor="qi"><input id="qi" type="text" value={q.institution} onChange={(e) => setQ({ ...q, institution: e.target.value })} /></Field>
      </div>
      <button className="btn alt" disabled={!q.title.trim()} onClick={add}>Add qualification</button>
    </Page>
  )
}