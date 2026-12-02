import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { exportStudent, getStudent, getStudents, getTemplates, nominate, uploadTemplate } from '../api.js'
import { Avatar, Err, ExportRow, Field, Icon, Load, Ok, Page, STATUS_LABEL, TYPE_LABEL, fmtDate, useLoad } from '../ui.jsx'

export function UniversityHome() {
  const nav = useNavigate()
  const list = useLoad(getStudents)
  return (
    <Page home tabs title="My students" footer={<button className="btn" onClick={() => nav('/university/nominate')}>Nominate students</button>}>
      <p className="lbl">Logbook progress</p>
      <Load state={list}>{(ss) => (
        <div className="stack">
          {!ss.length && <p className="hint">You have not nominated any students yet.</p>}
          {ss.map((s) => s.id ? (
            <button key={s.nomination_id} className="row" style={{ minHeight: 88 }} onClick={() => nav(`/university/student/${s.id}`)}>
              <Avatar name={s.full_name} />
              <span className="grow"><b className="t1">{s.full_name}</b><span className="t2">{s.entries_total ? `${s.entries_signed_off} of ${s.entries_total} entries signed off` : 'No entries yet'}</span><progress max={Math.max(s.entries_total, 1)} value={s.entries_signed_off} aria-label="Entries signed off" /></span>
              {Icon.chev}
            </button>
          ) : (
            <div key={s.nomination_id} className="row plain"><Avatar name="?" /><span className="grow"><b className="t1">{s.student_number}</b><span className="t2">Invited. Not registered yet.</span></span></div>
          ))}
        </div>
      )}</Load>
      <button className="row" style={{ minHeight: 56 }} onClick={() => nav('/university/templates')}><b className="grow" style={{ fontSize: 15 }}>WIL templates</b>{Icon.chev}</button>
    </Page>
  )
}

export function UniversityStudent() {
  const { id } = useParams()
  const s = useLoad(() => getStudent(id), [id])
  return (
    <Page title={s.data?.full_name || ''} sub={s.data ? `${TYPE_LABEL[s.data.learner_type] || ''} · ${s.data.template_name || 'No logbook yet'}` : ''}
      footer={<ExportRow label="Download" onExport={(f) => exportStudent(id, f)} />}>
      <Load state={s}>{(d) => (
        <>
          <div className="kv">
            <div><span>Placement</span><span>{d.placement?.name || 'Not placed yet'}</span></div>
            <div><span>Mentor</span><span>{d.mentor?.full_name || 'Not assigned'}</span></div>
            <div><span>Hours logged</span><span>{d.hours_logged ?? 0} hrs</span></div>
            <div><span>Signed off</span><span>{d.entries_signed_off ?? 0} of {d.entries_total ?? 0} entries</span></div>
          </div>
          <p className="lbl">Recent entries</p>
          <div className="stack">
            {d.recent.map((e) => (
              <div key={e.id} className="row plain" style={{ minHeight: 64 }}>
                <span className="grow"><b className="t1" style={{ fontSize: 15 }}>{e.activity}</b><span className="t2">{fmtDate(e.entry_date)} · {e.hours} hrs</span></span>
                {e.status === 'pending' ? <span className="pill">Pending</span> : <span className="state">{STATUS_LABEL[e.status]}</span>}
              </div>
            ))}
          </div>
        </>
      )}</Load>
    </Page>
  )
}

function UploadRow({ onDone, setErr }) {
  const ref = useRef(null)
  async function chosen(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setErr('')
    try { await uploadTemplate(file.name.replace(/\.[^.]+$/, '')); onDone() } catch (x) { setErr(x.message) }
    e.target.value = ''
  }
  return (
    <>
      <input ref={ref} type="file" hidden onChange={chosen} aria-label="Template file" />
      <button className="btn alt" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }} onClick={() => ref.current.click()}>{Icon.up}<span>Upload a WIL template</span></button>
    </>
  )
}

export function UniversityNominate() {
  const nav = useNavigate()
  const templates = useLoad(getTemplates)
  const [tpl, setTpl] = useState('')
  const [numbers, setNumbers] = useState('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    setErr(''); setMsg(''); setBusy(true)
    try { const r = await nominate(tpl || templates.data?.[0]?.id, numbers); setMsg(`${r.added} nominated${r.skipped ? `, ${r.skipped} already on your list` : ''}.`); setNumbers('') } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title="Nominate students" footer={<><button className="btn" disabled={busy} onClick={go}>{busy ? 'Nominating…' : 'Nominate students'}</button>{msg && <button className="btn alt" onClick={() => nav('/university')}>Back to students</button>}</>}>
      <Err>{err}</Err><Ok>{msg}</Ok>
      <Load state={templates}>{(ts) => (
        <>
          <Field label="Logbook template" htmlFor="t"><select id="t" value={tpl || ts[0]?.id} onChange={(e) => setTpl(e.target.value)}>{ts.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
          <UploadRow setErr={setErr} onDone={templates.reload} />
        </>
      )}</Load>
      <Field label="Student numbers" htmlFor="s" hint="Nominated students are invited to register."><textarea id="s" style={{ minHeight: 140 }} placeholder="One student number per line" value={numbers} onChange={(e) => setNumbers(e.target.value)} /></Field>
    </Page>
  )
}

export function UniversityTemplates() {
  const list = useLoad(getTemplates)
  const [err, setErr] = useState('')
  return (
    <Page home tabs title="WIL templates">
      <Err>{err}</Err>
      <Load state={list}>{(ts) => (
        <>
          <div className="stack">{ts.map((t) => <div key={t.id} className="row plain"><span className="grow"><b className="t1">{t.name}</b><span className="t2">{t.owner} · {t.fields.length} extra {t.fields.length === 1 ? 'field' : 'fields'}</span></span></div>)}</div>
          <UploadRow setErr={setErr} onDone={list.reload} />
        </>
      )}</Load>
    </Page>
  )
}
