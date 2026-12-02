import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { downloadReport, getDashboard, getMeta, getUsers, invite } from '../api.js'
import { Avatar, Err, Field, Icon, Load, Ok, Page, Tile, TYPE_LABEL, useLoad } from '../ui.jsx'

const ROLE_LABEL = { learner: 'Learner', mentor: 'Mentor', contractor: 'Contractor', university: 'University', cidb_admin: 'Administrator' }

export function AdminDashboard() {
  const nav = useNavigate()
  const meta = useLoad(getMeta)
  const [province, setProvince] = useState('')
  const d = useLoad(() => getDashboard(province), [province])
  return (
    <Page home tabs title="Dashboard" footer={<button className="btn" onClick={() => nav('/admin/report')}>Download report</button>}>
      <Load state={meta}>{(m) => <Field label="Province" htmlFor="pv"><select id="pv" value={province} onChange={(e) => setProvince(e.target.value)}><option value="">All provinces</option>{m.provinces.map((p) => <option key={p}>{p}</option>)}</select></Field>}</Load>
      <Load state={d}>{(x) => {
        const total = x.users_by_type.reduce((s, t) => s + t.count, 0)
        return (
          <>
            <div className="stat-grid">
              <div className="stat"><b>{x.registered_users}</b><span>Registered users</span></div>
              <div className="stat"><b>{x.placements}</b><span>Placements</span></div>
              <div className="stat"><b>{x.entries_signed_off}</b><span>Entries signed off</span></div>
              <div className="stat"><b>{x.projects_linked}</b><span>Projects linked</span></div>
            </div>
            <p className="lbl">Learners by type</p>
            <div className="stack" style={{ fontSize: 14 }}>
              {x.users_by_type.map((t) => (
                <div key={t.learner_type}><div className="twoend"><span>{TYPE_LABEL[t.learner_type]}</span><b>{t.count}</b></div><progress max={Math.max(total, 1)} value={t.count} aria-label={`${TYPE_LABEL[t.learner_type]} ${t.count}`} /></div>
              ))}
            </div>
          </>
        )
      }}</Load>
      <button className="row" style={{ minHeight: 56 }} onClick={() => nav('/admin/users')}><b className="grow" style={{ fontSize: 15 }}>Manage users</b>{Icon.chev}</button>
    </Page>
  )
}

const CHIPS = [['all', 'All'], ['learner', 'Learners'], ['mentor', 'Mentors'], ['contractor', 'Contractors'], ['university', 'Universities']]
export function AdminUsers() {
  const [role, setRole] = useState('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [inv, setInv] = useState({ identifier: '', role: 'mentor', full_name: '' })
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const list = useLoad(() => getUsers({ role, q }), [role, q])
  async function send() {
    setErr(''); setMsg('')
    try { await invite(inv); setMsg('Invitation sent.'); setInv({ identifier: '', role: inv.role, full_name: '' }); list.reload() } catch (e) { setErr(e.message) }
  }
  return (
    <Page title="Users" footer={<button className="btn" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Invite a user'}</button>}>
      <Field label="Search" htmlFor="q"><input id="q" type="search" placeholder="Name or phone" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
      <div className="chips">{CHIPS.map(([v, label]) => <button key={v} className={`chip ${role === v ? 'on' : ''}`} aria-pressed={role === v} onClick={() => setRole(v)}>{label}</button>)}</div>
      {open && (
        <div className="card stack">
          <Err>{err}</Err><Ok>{msg}</Ok>
          <Field label="Phone or email" htmlFor="ii"><input id="ii" type="text" value={inv.identifier} onChange={(e) => setInv({ ...inv, identifier: e.target.value })} /></Field>
          <Field label="Name (optional)" htmlFor="in"><input id="in" type="text" value={inv.full_name} onChange={(e) => setInv({ ...inv, full_name: e.target.value })} /></Field>
          <Field label="Role" htmlFor="ir"><select id="ir" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>{Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <button className="btn alt" disabled={!inv.identifier.trim()} onClick={send}>Send invitation</button>
        </div>
      )}
      <Load state={list}>{(us) => (
        <div className="stack">
          {!us.length && <p className="hint">No users match.</p>}
          {us.map((u) => (
            <div key={u.id} className="row plain">
              <Avatar name={u.full_name || u.phone || u.email} />
              <span className="grow"><b className="t1">{u.full_name || u.phone || u.email}</b><span className="t2">{u.learner_type ? TYPE_LABEL[u.learner_type] : ROLE_LABEL[u.role]}</span></span>
              {u.status === 'invited' ? <span className="pill">Invited</span> : <span className="state">{u.status === 'active' ? 'Active' : 'Disabled'}</span>}
            </div>
          ))}
        </div>
      )}</Load>
    </Page>
  )
}

const REPORTS = [['placements', 'Placements'], ['users', 'Registered users'], ['logbooks', 'Logbook completion'], ['projects', 'Projects (BUILD)']]
export function AdminReport() {
  const meta = useLoad(getMeta)
  const [f, setF] = useState({ type: 'placements', province: '', format: 'csv' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() { setErr(''); setBusy(true); try { await downloadReport(f) } catch (e) { setErr(e.message) } setBusy(false) }
  return (
    <Page tabs title="Download report" footer={<button className="btn" disabled={busy} onClick={go}>{busy ? 'Preparing…' : 'Download report'}</button>}>
      <Err>{err}</Err>
      <Field label="Report" htmlFor="r"><select id="r" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{REPORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Load state={meta}>{(m) => <Field label="Province" htmlFor="p"><select id="p" value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })}><option value="">All provinces</option>{m.provinces.map((p) => <option key={p}>{p}</option>)}</select></Field>}</Load>
      <fieldset role="radiogroup">
        <legend>Format</legend>
        <div className="two"><Tile name="fmt" checked={f.format === 'csv'} onChange={() => setF({ ...f, format: 'csv' })} title="CSV" /><Tile name="fmt" checked={f.format === 'pdf'} onChange={() => setF({ ...f, format: 'pdf' })} title="PDF" /></div>
      </fieldset>
    </Page>
  )
}
