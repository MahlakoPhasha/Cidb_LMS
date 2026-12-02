import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getInterested, getMeta, getMyVacancies, getProjects, getVacancyInterest, linkToProject, postVacancy } from '../api.js'
import { Err, Field, Icon, Load, Ok, Page, Tile, TYPE_LABEL, useLoad } from '../ui.jsx'

export function ContractorHome() {
  const nav = useNavigate()
  const list = useLoad(getMyVacancies)
  return (
    <Page home tabs title="Vacancies" footer={<button className="btn" onClick={() => nav('/contractor/post')}>Post a vacancy</button>}>
      <p className="lbl">Your vacancies</p>
      <Load state={list}>{(vs) => (
        <div className="stack">
          {!vs.length && <p className="hint">You have not posted a vacancy yet.</p>}
          {vs.map((v) => (
            <button key={v.id} className="row" onClick={() => nav(`/contractor/vacancy/${v.id}`)}>
              <span className="grow"><b className="t1">{v.title}</b><span className="t2">{[v.discipline, v.province].filter(Boolean).join(' · ')}</span></span>
              {v.interest_count ? <span className="pill">{v.interest_count} interested</span> : <span className="state">No interest yet</span>}
              {Icon.chev}
            </button>
          ))}
        </div>
      )}</Load>
      <button className="row" style={{ minHeight: 56 }} onClick={() => nav('/contractor/link')}><b className="grow" style={{ fontSize: 15 }}>Link learners to a project</b>{Icon.chev}</button>
    </Page>
  )
}

export function ContractorPost() {
  const nav = useNavigate()
  const meta = useLoad(getMeta)
  const projects = useLoad(getProjects)
  const [f, setF] = useState({ title: '', discipline: '', province: '', level: '', project_id: '', visibility: 'matching' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function post() { setErr(''); setBusy(true); try { await postVacancy(f); nav('/contractor') } catch (e) { setErr(e.message) } setBusy(false) }
  return (
    <Page title="Post a vacancy" footer={<button className="btn" disabled={busy} onClick={post}>{busy ? 'Posting…' : 'Post vacancy'}</button>}>
      <Err>{err}</Err>
      <Field label="Title" htmlFor="t"><input id="t" type="text" value={f.title} onChange={set('title')} /></Field>
      <Load state={meta}>{(m) => (
        <>
          <div className="grid2">
            <Field label="Discipline" htmlFor="d"><select id="d" value={f.discipline} onChange={set('discipline')}><option value="">Choose</option>{m.disciplines.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Province" htmlFor="p"><select id="p" value={f.province} onChange={set('province')}><option value="">Choose</option>{m.provinces.map((x) => <option key={x}>{x}</option>)}</select></Field>
          </div>
          <Field label="Level" htmlFor="l"><select id="l" value={f.level} onChange={set('level')}><option value="">Choose a level</option>{m.levels.map((x) => <option key={x}>{x}</option>)}</select></Field>
        </>
      )}</Load>
      <Load state={projects}>{(ps) => <Field label="Project" htmlFor="pr"><select id="pr" value={f.project_id} onChange={set('project_id')}><option value="">Choose a project (optional)</option>{ps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}</Load>
      <fieldset className="stack" role="radiogroup">
        <legend>Who can see it</legend>
        <Tile name="vis" checked={f.visibility === 'matching'} onChange={() => setF({ ...f, visibility: 'matching' })} title="Matching learners only" sub="Discipline and province" />
        <Tile name="vis" checked={f.visibility === 'all'} onChange={() => setF({ ...f, visibility: 'all' })} title="All learners" />
      </fieldset>
    </Page>
  )
}

export function ContractorInterest() {
  const { id } = useParams()
  const nav = useNavigate()
  const data = useLoad(() => getVacancyInterest(id), [id])
  const [picked, setPicked] = useState([])
  const toggle = (lid, on) => setPicked(on ? [...picked, lid] : picked.filter((x) => x !== lid))
  return (
    <Page title={data.data?.vacancy.title || ''} sub={data.data ? [data.data.vacancy.discipline, data.data.vacancy.province].filter(Boolean).join(' · ') : ''}
      footer={<button className="btn" disabled={!picked.length} onClick={() => nav('/contractor/link', { state: { ids: picked } })}>Link {picked.length} to a project</button>}>
      <Load state={data}>{(d) => (
        <>
          <p className="lbl">{d.learners.length} {d.learners.length === 1 ? 'learner is' : 'learners are'} interested</p>
          <div className="stack">
            {d.learners.map((l) => <Tile key={l.id} type="checkbox" checked={picked.includes(l.id)} onChange={(e) => toggle(l.id, e.target.checked)} title={l.full_name} sub={TYPE_LABEL[l.learner_type]} />)}
          </div>
        </>
      )}</Load>
    </Page>
  )
}

export function ContractorLink() {
  const nav = useNavigate()
  const { state } = useLocation()
  const learners = useLoad(getInterested)
  const projects = useLoad(getProjects)
  const [picked, setPicked] = useState(state?.ids || [])
  const [project, setProject] = useState(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (projects.data && project === null && projects.data[0]) setProject(projects.data[0].id) }, [projects.data, project])
  async function link() {
    setErr(''); setMsg(''); setBusy(true)
    try { const r = await linkToProject(project, picked); setMsg(`${r.linked} linked to ${r.project.name}. They show in the project's progress view.`); setPicked([]) } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page tabs={!state} title="Link to project" sub="Choose learners who showed interest, then a project."
      footer={<button className="btn" disabled={busy || !picked.length || !project} onClick={link}>{busy ? 'Linking…' : 'Link to project'}</button>}>
      <Err>{err}</Err><Ok>{msg}</Ok>
      <Load state={learners}>{(ls) => (
        <fieldset className="stack">
          <legend>Learners</legend>
          {!ls.length && <p className="hint">No learners have shown interest yet.</p>}
          {ls.map((l) => <Tile key={l.id} type="checkbox" checked={picked.includes(l.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, l.id] : picked.filter((x) => x !== l.id))} title={l.full_name} sub={TYPE_LABEL[l.learner_type]} />)}
        </fieldset>
      )}</Load>
      <Load state={projects}>{(ps) => (
        <fieldset className="stack" role="radiogroup">
          <legend>Choose a project</legend>
          {ps.map((p) => <Tile key={p.id} name="proj" checked={project === p.id} onChange={() => setProject(p.id)} title={p.name} sub={p.province} />)}
        </fieldset>
      )}</Load>
      {!state && <button className="btn alt" onClick={() => nav('/contractor')}>Back to vacancies</button>}
    </Page>
  )
}
