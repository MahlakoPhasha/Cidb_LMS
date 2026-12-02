import { useCallback, useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useSession } from './session.jsx'

export const Icon = {
  back: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>,
  info: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></svg>,
  chev: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5C5C5C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>,
  next: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  up: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg>,
  tick: <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="36" fill="#C8102E" /><path d="M22 37l10 10 18-21" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>,
}

// Small icons for the registration type tiles
const ic = (d) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
Icon.check = ic(<path d="M5 12l5 5 9-10" />)
export const TypeIcon = {
  wil_student: ic(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>),
  learner: ic(<><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /></>),
  apprentice: ic(<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />),
  candidate: ic(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M16 11l2 2 4-4" /></>),
}

const TABS = {
  learner: [['/learner', 'Logbook'], ['/learner/vacancies', 'Vacancies'], ['/learner/profile', 'Profile']],
  mentor: [['/mentor', 'Learners']],
  contractor: [['/contractor', 'Vacancies'], ['/contractor/link', 'Projects']],
  university: [['/university', 'Students'], ['/university/templates', 'Templates']],
  cidb_admin: [['/admin', 'Dashboard'], ['/admin/users', 'Users'], ['/admin/report', 'Reports']],
}

// One screen. home = title on the left (tab screens); otherwise back button and centred title.
// Progress bars and "Step n of total" (inline styles, no stylesheet needed)
export function Steps({ n, total = 3 }) {
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, marginTop: 4 }} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <i key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: i < n ? '#b5202a' : '#e3e3e3' }} />)}
      </div>
      <p style={{ margin: '10px 0 16px', fontSize: 13, color: '#6b6b6b' }}>Step {n} of {total}</p>
    </div>
  )
}

export function Page({ title, sub, home = false, back = true, tabs = false, step, help, footer, children }) {
  const nav = useNavigate()
  const { user, logout } = useSession()
  const [showHelp, setShowHelp] = useState(false)
  return (
    <div className="app">
      <header className={home ? 'top home' : 'top'}>
        {!home && (back ? <button className="ib" aria-label="Back" onClick={() => nav(-1)}>{Icon.back}</button> : <span className="ib" />)}
        <span className="top-title">{home || sub === undefined ? title : ''}</span>
        <button className="ib" aria-label="Help" aria-expanded={showHelp} onClick={() => setShowHelp(!showHelp)}>{Icon.info}</button>
      </header>
      {showHelp && <div className="note" role="note">{help || 'Need help? Ask your cidb administrator.'}</div>}
      <main className="body">
        {step && <Steps n={step} />}
        {!home && title && sub !== undefined && <><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</>}
        {children}
      </main>
      {footer && <div className="foot">{footer}</div>}
      {tabs && user && (
        <nav className="tabs" aria-label="Main">
          {(TABS[user.role] || []).map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
          <button onClick={() => { logout(); nav('/login') }}>Sign out</button>
        </nav>
      )}
    </div>
  )
}

export function useLoad(fn, deps = []) {
  const [s, set] = useState({ data: null, error: '', loading: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => {
    set((x) => ({ ...x, loading: true, error: '' }))
    return fn().then((data) => set({ data, error: '', loading: false })).catch((e) => set({ data: null, error: e.message, loading: false }))
  }, deps)
  useEffect(() => { load() }, [load])
  return { ...s, reload: load }
}

// Shows loading and error states, then calls children(data)
export function Load({ state, children }) {
  if (state.loading && !state.data) return <p className="hint">Loading…</p>
  if (state.error) return <div className="err" role="alert">{state.error}</div>
  return children(state.data)
}
export const Err = ({ children }) => (children ? <div className="err" role="alert">{children}</div> : null)
export const Ok = ({ children }) => (children ? <div className="ok" role="status">{children}</div> : null)

export function Field({ label, htmlFor, hint, children }) {
  return <div className="f"><label htmlFor={htmlFor}>{label}</label>{children}{hint && <span className="hint">{hint}</span>}</div>
}

// Tile with a real radio or checkbox inside (keyboard and screen reader friendly).
// Pass icon to get the square card style (icon top left, tick badge when selected).
export function Tile({ type = 'radio', name, checked, onChange, title, sub, right, onClick, icon }) {
  return (
    <label className={`row ${icon ? 'card' : ''} ${checked ? 'on' : ''}`} onClick={onClick}>
      <input type={type} name={name} checked={checked} onChange={onChange} />
      {icon && <span className="ti">{icon}</span>}
      <span className="grow"><b className="t1">{title}</b>{sub && <span className="t2">{sub}</span>}</span>
      {icon && checked && <span className="ck">{Icon.check}</span>}
      {right}
    </label>
  )
}

export const Avatar = ({ name }) => <span className="av">{String(name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtTime = (d) => new Date(d).toLocaleString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const TYPE_LABEL = { wil_student: 'WIL student', learner: 'Learner', apprentice: 'Apprentice', candidate: 'Candidate' }
export const STATUS_LABEL = { draft: 'Draft', pending: 'Pending', signed_off: 'Signed off', rejected: 'Rejected' }

// CSV or PDF picker for exports
export function ExportRow({ onExport, label = 'Download' }) {
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const go = async (f) => { setBusy(f); setErr(''); try { await onExport(f) } catch (e) { setErr(e.message) } setBusy('') }
  return (
    <>
      <Err>{err}</Err>
      <div className="two">
        <button className="btn alt" disabled={!!busy} onClick={() => go('csv')}>{busy === 'csv' ? 'Preparing…' : `${label} CSV`}</button>
        <button className="btn alt" disabled={!!busy} onClick={() => go('pdf')}>{busy === 'pdf' ? 'Preparing…' : `${label} PDF`}</button>
      </div>
    </>
  )
}