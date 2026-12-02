import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addQualification, chooseTemplate, createEntry, expressInterest, exportLogbook, getEntries, getEntry, getLogbook, getMeta, getProfile, getTemplates, getVacancies, getVacancy, setConsent, updateEntry } from '../api.js'
import { Err, ExportRow, Field, Icon, Load, Ok, Page, STATUS_LABEL, Tile, TYPE_LABEL, fmtDate, useLoad } from '../ui.jsx'

// ---------- Logbook list (home) ----------
export function LearnerLogbook() {
  const nav = useNavigate()
  const book = useLoad(getLogbook)
  const entries = useLoad(getEntries)
  const [exporting, setExporting] = useState(false)
  return (
    <Page home tabs title="My logbook"
      footer={book.data && (
        <>
          <button className="btn" onClick={() => nav('/learner/entry/new')}>Add entry</button>
          {exporting ? <ExportRow onExport={exportLogbook} label="Export" /> : <button className="btn alt" onClick={() => setExporting(true)}>Export proof of experience</button>}
        </>
      )}>
      <Load state={book}>{(b) => !b ? (
        <div className="center"><h1>Choose your logbook</h1><p className="sub">Pick the template you follow before you add entries.</p><button className="btn" onClick={() => nav('/learner/template')}>Choose a template</button></div>
      ) : (
        <Load state={entries}>{(list) => {
          const done = list.filter((e) => e.status === 'signed_off').length
          const hours = list.filter((e) => e.status !== 'draft').reduce((s, e) => s + e.hours, 0)
          return (
            <>
              <p className="sub" style={{ margin: 0 }}>{b.template.name} · {done} of {list.filter((e) => e.status !== 'draft').length} signed off · {hours} hrs</p>
              <button className="link" onClick={() => nav('/learner/template')}>Change template</button>
              {!list.length && <p className="hint">No entries yet. Add your first one.</p>}
              <div className="stack">
                {list.map((e) => e.status === 'rejected' ? (
                  <div key={e.id} className="row on plain" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <span className="twoend"><span><b className="t1">{e.activity}</b><span className="t2">{fmtDate(e.entry_date)} · {e.hours} hrs</span></span><span className="pill">Rejected</span></span>
                    <span style={{ fontSize: 14 }}>{e.review?.comment}</span>
                    <button className="link" onClick={() => nav(`/learner/entry/${e.id}`)}>Edit and resubmit</button>
                  </div>
                ) : (
                  <div key={e.id} className="row plain" style={{ minHeight: 64 }}>
                    <span className="grow"><b className="t1" style={{ fontSize: 15 }}>{e.activity}</b><span className="t2">{fmtDate(e.entry_date)} · {e.hours} hrs</span></span>
                    {e.status === 'draft' ? <button className="link" style={{ flex: 'none' }} onClick={() => nav(`/learner/entry/${e.id}`)}>Draft: finish</button> : <span className="state">{STATUS_LABEL[e.status]}</span>}
                  </div>
                ))}
              </div>
            </>
          )
        }}</Load>
      )}</Load>
    </Page>
  )
}

// ---------- Choose template ----------
export function LearnerTemplate() {
  const nav = useNavigate()
  const list = useLoad(getTemplates)
  const book = useLoad(getLogbook)
  const [pick, setPick] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { if (book.data && pick === null) setPick(book.data.template_id) }, [book.data, pick])
  async function next() {
    setErr('')
    try { await chooseTemplate(pick); nav('/learner') } catch (e) { setErr(e.message) }
  }
  const group = (label, type, items) => items.length ? <><p className="lbl">{label}</p><div className="stack" role="radiogroup">{items.map((t) => <Tile key={t.id} name="tpl" checked={pick === t.id} onChange={() => setPick(t.id)} title={t.name} sub={t.owner} />)}</div></> : null
  return (
    <Page title="Which logbook do you follow?" sub="Your entries use the fields from this template."
      footer={<div className="twoend"><span className="hint">{pick ? 'Template selected' : 'Choose one'}</span><button className="round" aria-label="Next" disabled={!pick} onClick={next}>{Icon.next}</button></div>}>
      <Err>{err}</Err>
      <Load state={list}>{(ts) => <>{group('University of technology', 'university', ts.filter((t) => t.owner_type === 'university'))}{group('Professional body', 'professional_body', ts.filter((t) => t.owner_type !== 'university'))}</>}</Load>
    </Page>
  )
}

// ---------- New entry / edit entry ----------
export function EntryForm() {
  const nav = useNavigate()
  const { id } = useParams()
  const book = useLoad(getLogbook)
  const meta = useLoad(getMeta)
  const existing = useLoad(() => (id ? getEntry(id) : Promise.resolve(null)), [id])
  const [f, setF] = useState({ date: new Date().toISOString().slice(0, 10), hours: '4', activity: '', notes: '', template_data: {} })
  const [loaded, setLoaded] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const e = existing.data
    if (e && !loaded) { setF({ date: e.entry_date, hours: String(e.hours), activity: e.activity, notes: e.notes || '', template_data: e.template_data || {} }); setLoaded(true) }
  }, [existing.data, loaded])
  async function save(status) {
    setErr(''); setBusy(true)
    try {
      const body = { ...f, hours: Number(f.hours), status }
      if (id) await updateEntry(id, body); else await createEntry(body)
      nav('/learner')
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title={id ? 'Edit entry' : 'New logbook entry'}
      footer={<div className="two"><button className="btn alt" disabled={busy} onClick={() => save('draft')}>Save draft</button><button className="btn" disabled={busy} onClick={() => save('pending')}>Submit for sign-off</button></div>}>
      <Load state={book}>{(b) => !b ? <p>Choose a template first. <Link to="/learner/template">Choose a template</Link></p> : (
        <>
          <Err>{err}</Err>
          {existing.data?.review?.decision === 'rejected' && <div className="err" role="note"><b>Your mentor sent this back:</b> {existing.data.review.comment}</div>}
          <div className="card twoend"><span><span className="d">Template</span><b>{b.template.name}</b></span><Link className="link" to="/learner/template">Change</Link></div>
          <div className="grid2">
            <Field label="Date" htmlFor="d"><input id="d" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Hours" htmlFor="h"><input id="h" type="number" step="0.5" min="0.5" max="24" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></Field>
          </div>
          <Load state={meta}>{(m) => (
            <Field label="Activity" htmlFor="a"><select id="a" value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })}><option value="">Choose an activity</option>{m.activities.map((a) => <option key={a}>{a}</option>)}</select></Field>
          )}</Load>
          <Field label="Notes" htmlFor="n"><textarea id="n" placeholder="What did you do and learn?" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          {b.template.fields.length > 0 && <p className="lbl">Required by the {b.template.name} template</p>}
          {b.template.fields.map((fld) => (
            <Field key={fld.key} label={fld.label} htmlFor={fld.key}>
              {fld.type === 'select'
                ? <select id={fld.key} value={f.template_data[fld.key] || ''} onChange={(e) => setF({ ...f, template_data: { ...f.template_data, [fld.key]: e.target.value } })}><option value="">Choose</option>{fld.options.map((o) => <option key={o}>{o}</option>)}</select>
                : <input id={fld.key} type="text" value={f.template_data[fld.key] || ''} onChange={(e) => setF({ ...f, template_data: { ...f.template_data, [fld.key]: e.target.value } })} />}
            </Field>
          ))}
          <p className="hint">Your mentor is notified when you submit. Status shows as pending sign-off.</p>
        </>
      )}</Load>
    </Page>
  )
}

// ---------- Vacancies ----------
export function LearnerVacancies() {
  const nav = useNavigate()
  const list = useLoad(getVacancies)
  return (
    <Page home tabs title="Vacancies">
      <p className="lbl">Matching your profile</p>
      <Load state={list}>{(vs) => (
        <div className="stack">
          {!vs.length && <p className="hint">No vacancies match your profile right now.</p>}
          {vs.map((v) => (
            <button key={v.id} className="row" onClick={() => nav(`/learner/vacancies/${v.id}`)}>
              <span className="grow"><b className="t1">{v.title}</b><span className="t2">{[v.discipline, v.province].filter(Boolean).join(' · ')}</span></span>{Icon.chev}
            </button>
          ))}
        </div>
      )}</Load>
    </Page>
  )
}

export function LearnerVacancy() {
  const { id } = useParams()
  const v = useLoad(() => getVacancy(id), [id])
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  async function go() { setErr(''); try { await expressInterest(id); setSent(true); v.reload() } catch (e) { setErr(e.message) } }
  return (
    <Page title="Vacancy" sub={undefined}
      footer={v.data && <><button className="btn" disabled={v.data.interested} onClick={go}>{v.data.interested ? 'Interest sent' : 'Express interest'}</button><span className="hint" style={{ textAlign: 'center' }}>The contractor can see your profile.</span></>}>
      <Load state={v}>{(x) => (
        <>
          <h1 style={{ margin: 0, fontSize: 24 }}>{x.title}</h1>
          <p className="sub" style={{ margin: 0 }}>{[x.discipline, x.province].filter(Boolean).join(' · ')}</p>
          <Err>{err}</Err>{sent && <Ok>Your interest was sent to {x.contractor}.</Ok>}
          <div className="kv">
            <div><span>Contractor</span><span>{x.contractor}</span></div>
            <div><span>Discipline</span><span>{x.discipline || '–'}</span></div>
            <div><span>Province</span><span>{x.province || '–'}</span></div>
            <div><span>Level</span><span>{x.level || '–'}</span></div>
            <div><span>Project</span><span>{x.project || '–'}</span></div>
          </div>
        </>
      )}</Load>
    </Page>
  )
}

// ---------- Profile ----------
export function LearnerProfile() {
  const p = useLoad(getProfile)
  const [q, setQ] = useState({ title: '', level: '', institution: '' })
  const [err, setErr] = useState('')
  async function add() { setErr(''); try { await addQualification(q); setQ({ title: '', level: '', institution: '' }); p.reload() } catch (e) { setErr(e.message) } }
  async function toggle(orgId, granted) { setErr(''); try { await setConsent(orgId, granted); p.reload() } catch (e) { setErr(e.message) } }
  return (
    <Page home tabs title="Profile">
      <Err>{err}</Err>
      <Load state={p}>{(d) => (
        <>
          <div className="kv">
            <div><span>Name</span><span>{d.user.full_name}</span></div>
            <div><span>Type</span><span>{TYPE_LABEL[d.profile?.learner_type] || '–'}</span></div>
            <div><span>Placement</span><span>{d.placement?.name || 'Not placed yet'}</span></div>
            <div><span>Mentor</span><span>{d.mentor?.full_name || 'Not assigned yet'}</span></div>
          </div>
          <p className="lbl">Qualifications</p>
          {!d.qualifications.length && <p className="hint">None added yet.</p>}
          {d.qualifications.map((x) => <div className="card" key={x.id}><span className="a">{x.title}</span><span className="d">{[x.level, x.institution].filter(Boolean).join(' · ')}</span></div>)}
          <Field label="Add a qualification" htmlFor="qt"><input id="qt" type="text" value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} /></Field>
          <button className="btn alt" disabled={!q.title.trim()} onClick={add}>Add qualification</button>
          <p className="lbl">Share your data</p>
          <div className="stack">
            {d.consents.map((c) => <Tile key={c.org_id} type="checkbox" checked={c.granted} onChange={(e) => toggle(c.org_id, e.target.checked)} title={c.org_name} sub={c.granted ? 'Sharing' : 'Not sharing'} />)}
          </div>
        </>
      )}</Load>
    </Page>
  )
}
