import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getEntry, getLearnerEntries, getMentorLearners, signOff } from '../api.js'
import { Avatar, Err, Icon, Load, Ok, Page, STATUS_LABEL, Tile, fmtDate, fmtTime, useLoad } from '../ui.jsx'

// ---------- Mentor home ----------
export function MentorLearners() {
  const nav = useNavigate()
  const list = useLoad(getMentorLearners)
  return (
    <Page home tabs title="My learners">
      <Load state={list}>{(ls) => {
        const waiting = ls.reduce((s, l) => s + l.waiting, 0)
        return (
          <>
            <div className="summary"><b>{waiting}</b><span>{waiting === 1 ? 'entry is' : 'entries are'} waiting for your sign-off</span></div>
            <p className="lbl">Your learners</p>
            {!ls.length && <p className="hint">No learners are assigned to you yet.</p>}
            <div className="stack">
              {ls.map((l) => (
                <button key={l.id} className="row" onClick={() => nav(`/mentor/learner/${l.id}`)}>
                  <Avatar name={l.full_name} />
                  <span className="grow"><b className="t1">{l.full_name}</b><span className="t2">{l.template_name}</span></span>
                  {l.waiting ? <span className="pill">{l.waiting} waiting</span> : <span className="state">Up to date</span>}
                  {Icon.chev}
                </button>
              ))}
            </div>
          </>
        )
      }}</Load>
    </Page>
  )
}

// ---------- One learner's entries ----------
export function MentorReview() {
  const { id } = useParams()
  const nav = useNavigate()
  const data = useLoad(() => getLearnerEntries(id), [id])
  const [picked, setPicked] = useState(null) // ids ticked for bulk sign-off
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = data.data ? data.data.entries.filter((e) => e.status === 'pending') : []
  useEffect(() => { if (data.data && picked === null) setPicked(pending.map((e) => e.id)) }, [data.data]) // eslint-disable-line
  const chosen = (picked || []).filter((x) => pending.some((e) => e.id === x))

  async function signAll() {
    setBusy(true); setErr(''); setMsg('')
    try {
      for (const eid of chosen) await signOff(eid, { decision: 'signed' })
      setMsg(`${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'} signed off. Your name and the time are saved.`)
      setPicked(null)
      await data.reload()
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title={data.data?.learner.full_name || ''} sub={data.data ? data.data.template_name : ''}
      footer={pending.length > 0 && (
        <>
          <button className="btn" disabled={busy || !chosen.length} onClick={signAll}>{busy ? 'Signing off…' : `Sign off ${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'}`}</button>
          <span className="hint" style={{ textAlign: 'center' }}>Your name and the time are saved with each sign-off.</span>
        </>
      )}>
      <Err>{err}</Err><Ok>{msg}</Ok>
      <Load state={data}>{(d) => (
        <>
          {!pending.length && <p className="hint">No entries are waiting for sign-off.</p>}
          {pending.length > 0 && <p className="lbl">Waiting for sign-off</p>}
          <div className="stack">
            {pending.map((e) => (
              <div key={e.id} className={`row ${chosen.includes(e.id) ? 'on' : ''}`} style={{ alignItems: 'flex-start' }}>
                <input type="checkbox" aria-label={`Select ${e.activity}`} checked={chosen.includes(e.id)} onChange={(ev) => setPicked(ev.target.checked ? [...chosen, e.id] : chosen.filter((x) => x !== e.id))} style={{ width: 24, height: 24, accentColor: '#C8102E', margin: 0, marginTop: 2 }} />
                <span className="grow">
                  <span className="t2">{fmtDate(e.entry_date)} · {e.hours} hrs</span>
                  <b className="t1" style={{ margin: '2px 0 6px' }}>{e.activity}</b>
                  <span style={{ fontSize: 14, lineHeight: 1.45, display: 'block' }}>{e.notes}</span>
                  <button className="link" onClick={() => nav(`/mentor/entry/${e.id}`)}>Review and decide</button>
                </span>
              </div>
            ))}
          </div>
          <details>
            <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer', fontWeight: 600 }}>Earlier entries</summary>
            <div className="stack">
              {d.entries.filter((e) => e.status !== 'pending').map((e) => (
                <div key={e.id} className="row plain" style={{ minHeight: 60 }}>
                  <span className="grow"><b className="t1" style={{ fontSize: 15 }}>{e.activity}</b><span className="t2">{fmtDate(e.entry_date)} · {e.hours} hrs</span></span>
                  <span className="state">{STATUS_LABEL[e.status]}</span>
                </div>
              ))}
            </div>
          </details>
        </>
      )}</Load>
    </Page>
  )
}

// ---------- Accept or reject ----------
export function MentorDecision() {
  const { id } = useParams()
  const nav = useNavigate()
  const entry = useLoad(() => getEntry(id), [id])
  const [decision, setDecision] = useState('rejected')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function commit() {
    setErr(''); setBusy(true)
    try {
      const r = await signOff(id, { decision: decision === 'signed' ? 'signed' : 'rejected', comment })
      nav('/mentor/done', { state: { activity: r.activity, decision, by: r.decided_by, at: r.review?.decided_at, learnerId: entry.data.learner.id, comment } })
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Page title="Sign off entry" sub={entry.data ? entry.data.learner.full_name : ''}
      footer={<><button className="btn" disabled={busy || entry.data?.status !== 'pending'} onClick={commit}>{busy ? 'Saving…' : 'Commit decision'}</button><span className="hint" style={{ textAlign: 'center' }}>Your name and the time are saved with it.</span></>}>
      <Load state={entry}>{(e) => (
        <>
          <div className="card"><span className="d">{fmtDate(e.entry_date)} · {e.hours} hrs</span><span className="a">{e.activity}</span><span style={{ fontSize: 14 }}>{e.notes}</span></div>
          {e.status !== 'pending' && <div className="note">This entry is already {STATUS_LABEL[e.status].toLowerCase()}.</div>}
          <Err>{err}</Err>
          <fieldset className="stack" role="radiogroup">
            <legend>Your decision</legend>
            <Tile name="d" checked={decision === 'signed'} onChange={() => setDecision('signed')} title="Accept" sub="Entry is correct" />
            <Tile name="d" checked={decision === 'rejected'} onChange={() => setDecision('rejected')} title="Reject" sub="Send back to the learner" />
          </fieldset>
          <div className="f"><label htmlFor="c">Comment</label><textarea id="c" value={comment} onChange={(ev) => setComment(ev.target.value)} /><span className="hint">Required when you reject.</span></div>
        </>
      )}</Load>
    </Page>
  )
}

export function MentorDone() {
  const { state } = useLocation()
  const nav = useNavigate()
  if (!state) return <Navigate to="/mentor" replace />
  return (
    <Page back={false} title="" sub={undefined}
      footer={<><button className="btn" onClick={() => nav(`/mentor/learner/${state.learnerId}`, { replace: true })}>Next entry</button><button className="btn alt" onClick={() => nav('/mentor', { replace: true })}>Back to learners</button></>}>
      <div className="center">
        {Icon.tick}
        <h1>Decision saved</h1>
        <p className="sub" style={{ margin: 0 }}>The learner will see that this entry was {state.decision === 'signed' ? 'signed off' : 'rejected, with your comment'}.</p>
      </div>
      <div className="kv">
        <div><span>Entry</span><span>{state.activity}</span></div>
        <div><span>Decision</span><span>{state.decision === 'signed' ? 'Accepted' : 'Rejected'}</span></div>
        <div><span>By</span><span>{state.by || 'You'}</span></div>
        <div><span>When</span><span>{state.at ? fmtTime(state.at) : fmtTime(new Date())}</span></div>
      </div>
    </Page>
  )
}
