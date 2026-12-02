// Mock API for the cidb LMS. Dummy data lives in memory and resets when you restart.
// Run:  npm run api   (listens on port 3001)
// Every route here is what src/api.js calls. Build the same routes in your real API.
import http from 'node:http'
import { makeDb, ACTIVITIES, PROVINCES, DISCIPLINES, LEVELS } from './seed.js'

const PORT = process.env.PORT || 3001
const DELAY = Number(process.env.MOCK_DELAY ?? 120)
const MOCK_CODE = '1234' // the verification code the mock accepts
const db = makeDb()

const nextId = (t) => Math.max(0, ...db[t].map((r) => r.id)) + 1
const now = () => new Date().toISOString()
const fail = (status, error) => Object.assign(new Error(error), { status })
const by = (t, id) => db[t].find((r) => r.id === Number(id))
const pub = (u) => u && { id: u.id, full_name: u.full_name, role: u.role, status: u.status, phone: u.phone, email: u.email }
const norm = (s) => String(s || '').trim().toLowerCase()
const orgOf = (user) => by('organisations', db.org_members.find((m) => m.user_id === user.id)?.org_id)

// ---------- helpers that join tables the way the screens need ----------
const profile = (id) => db.learner_profiles.find((p) => p.user_id === id) || null
const logbookOf = (learnerId) => db.learner_logbooks.find((l) => l.learner_id === learnerId) || null
const latestReview = (entryId) => db.entry_reviews.filter((r) => r.entry_id === entryId).sort((a, b) => b.id - a.id)[0] || null
const entryView = (e) => {
  const r = latestReview(e.id)
  return { ...e, review: r && { decision: r.decision, comment: r.comment, decided_at: r.decided_at, mentor_name: by('users', r.mentor_id)?.full_name } }
}
const templateView = (t) => t && { ...t, owner: by('organisations', t.owner_org_id)?.name, owner_type: by('organisations', t.owner_org_id)?.org_type }
const logbookView = (l) => l && {
  ...l,
  template: templateView(by('logbook_templates', l.template_id)),
  mentor: pub(by('users', l.mentor_id)) || null,
  placement: by('projects', by('placements', l.placement_id)?.project_id) || null,
}
const progress = (logbookId) => {
  const es = db.logbook_entries.filter((e) => e.logbook_id === logbookId && e.status !== 'draft')
  return { entries_total: es.length, entries_signed_off: es.filter((e) => e.status === 'signed_off').length, hours_logged: es.reduce((s, e) => s + e.hours, 0), waiting: es.filter((e) => e.status === 'pending').length }
}
const learnerSummary = (u) => ({ id: u.id, full_name: u.full_name, learner_type: profile(u.id)?.learner_type || null })
const vacancyView = (v, extra = {}) => ({ ...v, contractor: by('organisations', v.contractor_id)?.name, project: by('projects', v.project_id)?.name || null, ...extra })

// ---------- file helpers ----------
const csv = (headers, rows) => [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
function pdf(title, lines) {
  const esc = (s) => String(s).replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&')
  const rows = [title, '', ...lines].slice(0, 52)
  let content = 'BT /F1 10 Tf 40 800 Td 14 TL\n'
  for (const l of rows) content += `(${esc(l).slice(0, 100)}) Tj T*\n`
  content += 'ET'
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offs = []
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = Buffer.byteLength(out)
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(out, 'latin1')
}
const file = (name, format, headers, rows, title) =>
  format === 'pdf'
    ? { __file: { name: `${name}.pdf`, type: 'application/pdf', data: pdf(title, rows.map((r) => headers.map((h) => r[h] ?? '').join(' | '))) } }
    : { __file: { name: `${name}.csv`, type: 'text/csv', data: csv(headers, rows) } }

// ---------- entry validation ----------
function checkEntry(b, template) {
  if (!b.date) throw fail(400, 'Choose a date.')
  if (!String(b.activity || '').trim()) throw fail(400, 'Choose an activity.')
  const h = Number(b.hours)
  if (!(h > 0 && h <= 24)) throw fail(400, 'Hours must be more than 0 and at most 24.')
  if (b.status === 'pending') {
    for (const f of template.fields) if (!String(b.template_data?.[f.key] || '').trim()) throw fail(400, `${f.label} is required by this template.`)
  }
}
const mentorOwnsEntry = (user, entry) => by('learner_logbooks', entry.logbook_id)?.mentor_id === user.id

// ---------- routes ----------
const routes = []
const route = (method, path, roles, handler) => routes.push({ method, roles, keys: [...path.matchAll(/:(\w+)/g)].map((m) => m[1]), re: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), handler })

route('GET', '/health', null, () => ({ ok: true }))
route('GET', '/meta', null, () => ({ activities: ACTIVITIES, provinces: PROVINCES, disciplines: DISCIPLINES, levels: LEVELS }))

// --- sign in and registration ---
route('POST', '/auth/request-code', null, ({ body }) => {
  if (!norm(body.identifier)) throw fail(400, 'Enter a phone number or email.')
  return { sent: true, hint: `Mock code is ${MOCK_CODE}` }
})
route('POST', '/auth/verify', null, ({ body }) => {
  const id = norm(body.identifier)
  if (String(body.code).trim() !== MOCK_CODE) throw fail(400, 'That code is not right.')
  const u = db.users.find((x) => norm(x.phone) === id || norm(x.email) === id)
  if (!u) return { user: null, is_new: true }
  if (u.status === 'disabled') throw fail(403, 'This account is switched off.')
  u.status = 'active'
  return { user: pub(u), is_new: false }
})
route('GET', '/partners', null, () => db.organisations)
route('POST', '/eligibility', null, ({ body }) => {
  if (body.learner_type === 'wil_student') {
    if (!/^\d{8}$/.test(String(body.student_number || '').trim())) return { status: 'not_eligible', message: 'A WIL student number has 8 digits. Check it and try again.' }
  }
  return { status: 'eligible', message: 'You are eligible.' }
})
route('POST', '/register', null, ({ body }) => {
  const id = norm(body.identifier)
  if (!id) throw fail(400, 'Missing phone or email.')
  if (db.users.some((x) => norm(x.phone) === id || norm(x.email) === id)) throw fail(409, 'This phone or email is already registered.')
  if (!String(body.full_name || '').trim()) throw fail(400, 'Enter your name.')
  const isEmail = id.includes('@')
  const user = { id: nextId('users'), phone: isEmail ? null : id, email: isEmail ? id : null, full_name: body.full_name.trim(), role: 'learner', status: 'active', created_at: now() }
  db.users.push(user)
  const methods = { wil_student: 1, learner: 2, apprentice: 3, candidate: 4 }
  db.learner_profiles.push({ user_id: user.id, learner_type: body.learner_type, method: methods[body.learner_type], student_number: body.student_number || null, eligibility_status: body.eligibility_status || 'eligible', province: body.province || null, discipline: body.discipline || null })
  for (const [orgId, granted] of Object.entries(body.consents || {})) db.consents.push({ id: nextId('consents'), user_id: user.id, org_id: Number(orgId), granted: !!granted, granted_at: now(), withdrawn_at: null })
  const nom = db.nominations.find((n) => n.student_number === body.student_number && !n.learner_id)
  if (nom) {
    nom.learner_id = user.id
    nom.status = 'registered'
    if (nom.template_id) db.learner_logbooks.push({ id: nextId('learner_logbooks'), learner_id: user.id, template_id: nom.template_id, mentor_id: db.users.find((u) => u.role === 'mentor')?.id || null, placement_id: null, created_at: now() })
  }
  return { user: pub(user) }
})

// --- any signed-in user ---
route('GET', '/me', [], ({ user }) => ({ user: pub(user), profile: profile(user.id) }))

// --- learner ---
route('GET', '/me/profile', ['learner'], ({ user }) => {
  const lb = logbookOf(user.id)
  const consentRows = db.organisations.map((o) => {
    const c = db.consents.find((x) => x.user_id === user.id && x.org_id === o.id)
    return { org_id: o.id, org_name: o.name, org_type: o.org_type, granted: !!(c && c.granted && !c.withdrawn_at) }
  })
  const pl = db.placements.find((p) => p.learner_id === user.id)
  return { user: pub(user), profile: profile(user.id), qualifications: db.qualifications.filter((q) => q.user_id === user.id), placement: pl ? by('projects', pl.project_id) : null, mentor: lb ? pub(by('users', lb.mentor_id)) : null, consents: consentRows }
})
route('POST', '/qualifications', ['learner'], ({ user, body }) => {
  if (!String(body.title || '').trim()) throw fail(400, 'Enter the qualification title.')
  const q = { id: nextId('qualifications'), user_id: user.id, title: body.title.trim(), level: body.level || null, institution: body.institution || null }
  db.qualifications.push(q)
  return q
})
route('PATCH', '/consents/:orgId', ['learner'], ({ user, params, body }) => {
  let c = db.consents.find((x) => x.user_id === user.id && x.org_id === Number(params.orgId))
  if (!c) { c = { id: nextId('consents'), user_id: user.id, org_id: Number(params.orgId), granted: false, granted_at: now(), withdrawn_at: null }; db.consents.push(c) }
  c.granted = !!body.granted
  c.withdrawn_at = body.granted ? null : now()
  if (body.granted) c.granted_at = now()
  return c
})
route('GET', '/templates', [], () => db.logbook_templates.filter((t) => t.active).map(templateView))
route('GET', '/logbook', ['learner'], ({ user }) => logbookView(logbookOf(user.id)))
route('POST', '/logbook', ['learner'], ({ user, body }) => {
  const t = by('logbook_templates', body.template_id)
  if (!t) throw fail(400, 'Choose a template.')
  let lb = logbookOf(user.id)
  if (lb) lb.template_id = t.id
  else {
    lb = { id: nextId('learner_logbooks'), learner_id: user.id, template_id: t.id, mentor_id: db.users.find((u) => u.role === 'mentor')?.id || null, placement_id: null, created_at: now() }
    db.learner_logbooks.push(lb)
  }
  return logbookView(lb)
})
route('GET', '/entries', ['learner'], ({ user }) => {
  const lb = logbookOf(user.id)
  if (!lb) return []
  return db.logbook_entries.filter((e) => e.logbook_id === lb.id).sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1)).map(entryView)
})
route('GET', '/entries/:id', ['learner', 'mentor'], ({ user, params }) => {
  const e = by('logbook_entries', params.id)
  if (!e) throw fail(404, 'Entry not found.')
  const lb = by('learner_logbooks', e.logbook_id)
  if (user.role === 'learner' && lb.learner_id !== user.id) throw fail(403, 'Not your entry.')
  if (user.role === 'mentor' && lb.mentor_id !== user.id) throw fail(403, 'Not your learner.')
  return { ...entryView(e), learner: pub(by('users', lb.learner_id)), template: templateView(by('logbook_templates', lb.template_id)) }
})
route('POST', '/entries', ['learner'], ({ user, body }) => {
  const lb = logbookOf(user.id)
  if (!lb) throw fail(400, 'Choose a logbook template first.')
  const t = by('logbook_templates', lb.template_id)
  checkEntry(body, t)
  const e = { id: nextId('logbook_entries'), logbook_id: lb.id, entry_date: body.date, activity: body.activity.trim(), hours: Number(body.hours), notes: body.notes || '', template_data: body.template_data || {}, status: body.status === 'pending' ? 'pending' : 'draft', submitted_at: body.status === 'pending' ? now() : null, updated_at: now() }
  db.logbook_entries.push(e)
  return entryView(e)
})
route('PATCH', '/entries/:id', ['learner'], ({ user, params, body }) => {
  const e = by('logbook_entries', params.id)
  const lb = e && by('learner_logbooks', e.logbook_id)
  if (!e || lb.learner_id !== user.id) throw fail(404, 'Entry not found.')
  if (!['draft', 'rejected'].includes(e.status)) throw fail(409, 'Only drafts and rejected entries can be changed.')
  const merged = { date: body.date ?? e.entry_date, activity: body.activity ?? e.activity, hours: body.hours ?? e.hours, notes: body.notes ?? e.notes, template_data: body.template_data ?? e.template_data, status: body.status ?? e.status }
  checkEntry(merged, by('logbook_templates', lb.template_id))
  Object.assign(e, { entry_date: merged.date, activity: merged.activity, hours: Number(merged.hours), notes: merged.notes, template_data: merged.template_data, status: merged.status === 'pending' ? 'pending' : 'draft', submitted_at: merged.status === 'pending' ? now() : e.submitted_at, updated_at: now() })
  return entryView(e)
})
route('GET', '/logbook/export', ['learner'], ({ user, query }) => {
  const lb = logbookOf(user.id)
  if (!lb) throw fail(400, 'You have no logbook yet.')
  const rows = db.logbook_entries.filter((e) => e.logbook_id === lb.id && e.status !== 'draft').map((e) => ({ date: e.entry_date, activity: e.activity, hours: e.hours, status: e.status }))
  db.poe_exports = db.poe_exports || []
  db.poe_exports.push({ id: db.poe_exports.length + 1, logbook_id: lb.id, format: query.format === 'pdf' ? 'pdf' : 'csv', created_at: now() })
  return file('proof-of-experience', query.format, ['date', 'activity', 'hours', 'status'], rows, `Proof of experience: ${user.full_name}`)
})
const matches = (v, p) => v.visibility === 'all' || !p || (p.discipline && v.discipline === p.discipline) || (p.province && v.province === p.province)
route('GET', '/vacancies', ['learner'], ({ user }) => {
  const p = profile(user.id)
  return db.vacancies.filter((v) => v.status === 'open' && matches(v, p)).map((v) => vacancyView(v))
})
route('GET', '/vacancies/:id', ['learner'], ({ user, params }) => {
  const v = by('vacancies', params.id)
  if (!v) throw fail(404, 'Vacancy not found.')
  return vacancyView(v, { interested: db.vacancy_interest.some((i) => i.vacancy_id === v.id && i.learner_id === user.id) })
})
route('POST', '/vacancies/:id/interest', ['learner'], ({ user, params }) => {
  const v = by('vacancies', params.id)
  if (!v) throw fail(404, 'Vacancy not found.')
  if (!db.vacancy_interest.some((i) => i.vacancy_id === v.id && i.learner_id === user.id)) db.vacancy_interest.push({ vacancy_id: v.id, learner_id: user.id, created_at: now() })
  return { interested: true }
})

// --- mentor ---
route('GET', '/mentor/learners', ['mentor'], ({ user }) =>
  db.learner_logbooks.filter((l) => l.mentor_id === user.id).map((l) => {
    const u = by('users', l.learner_id)
    return { id: u.id, full_name: u.full_name, template_name: by('logbook_templates', l.template_id).name, ...progress(l.id) }
  }))
route('GET', '/mentor/learners/:id/entries', ['mentor'], ({ user, params }) => {
  const lb = logbookOf(Number(params.id))
  if (!lb || lb.mentor_id !== user.id) throw fail(404, 'Learner not found.')
  const es = db.logbook_entries.filter((e) => e.logbook_id === lb.id && e.status !== 'draft').sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1)).map(entryView)
  return { learner: pub(by('users', lb.learner_id)), template_name: by('logbook_templates', lb.template_id).name, entries: es }
})
route('POST', '/entries/:id/signoff', ['mentor'], ({ user, params, body }) => {
  const e = by('logbook_entries', params.id)
  if (!e) throw fail(404, 'Entry not found.')
  if (!mentorOwnsEntry(user, e)) throw fail(403, 'This learner is not assigned to you.')
  if (e.status !== 'pending') throw fail(409, 'This entry is not waiting for sign-off.')
  if (!['signed', 'rejected'].includes(body.decision)) throw fail(400, 'Choose sign off or send back.')
  if (body.decision === 'rejected' && !String(body.comment || '').trim()) throw fail(400, 'Write a comment when you send an entry back.')
  const r = { id: nextId('entry_reviews'), entry_id: e.id, mentor_id: user.id, decision: body.decision === 'signed' ? 'accepted' : 'rejected', comment: String(body.comment || '').trim() || null, decided_at: now() }
  db.entry_reviews.push(r) // reviews are never edited or deleted
  e.status = r.decision === 'accepted' ? 'signed_off' : 'rejected'
  e.updated_at = now()
  return { ...entryView(e), decided_by: user.full_name }
})

// --- contractor ---
const myOrg = (user) => orgOf(user)?.id
route('GET', '/contractor/vacancies', ['contractor'], ({ user }) =>
  db.vacancies.filter((v) => v.contractor_id === myOrg(user)).map((v) => vacancyView(v, { interest_count: db.vacancy_interest.filter((i) => i.vacancy_id === v.id).length })))
route('POST', '/contractor/vacancies', ['contractor'], ({ user, body }) => {
  if (!String(body.title || '').trim()) throw fail(400, 'Enter a title.')
  const v = { id: nextId('vacancies'), contractor_id: myOrg(user), project_id: body.project_id ? Number(body.project_id) : null, title: body.title.trim(), discipline: body.discipline || null, level: body.level || null, province: body.province || null, visibility: body.visibility === 'all' ? 'all' : 'matching', status: 'open', created_by: user.id, created_at: now() }
  db.vacancies.push(v)
  return vacancyView(v)
})
route('GET', '/contractor/vacancies/:id/interest', ['contractor'], ({ user, params }) => {
  const v = by('vacancies', params.id)
  if (!v || v.contractor_id !== myOrg(user)) throw fail(404, 'Vacancy not found.')
  const learners = db.vacancy_interest.filter((i) => i.vacancy_id === v.id).map((i) => learnerSummary(by('users', i.learner_id)))
  return { vacancy: vacancyView(v), learners }
})
route('GET', '/contractor/interested', ['contractor'], ({ user }) => {
  const mine = db.vacancies.filter((v) => v.contractor_id === myOrg(user)).map((v) => v.id)
  const ids = [...new Set(db.vacancy_interest.filter((i) => mine.includes(i.vacancy_id)).map((i) => i.learner_id))]
  return ids.map((id) => learnerSummary(by('users', id)))
})
route('GET', '/projects', ['contractor'], ({ user }) => db.projects.filter((p) => p.contractor_id === myOrg(user)))
route('POST', '/placements', ['contractor'], ({ user, body }) => {
  const p = by('projects', body.project_id)
  if (!p || p.contractor_id !== myOrg(user)) throw fail(400, 'Choose a project.')
  if (!Array.isArray(body.learner_ids) || !body.learner_ids.length) throw fail(400, 'Choose at least one learner.')
  const made = body.learner_ids.map((lid) => {
    let pl = db.placements.find((x) => x.learner_id === Number(lid))
    if (pl) pl.project_id = p.id
    else { pl = { id: nextId('placements'), learner_id: Number(lid), project_id: p.id, started_on: now().slice(0, 10), ended_on: null }; db.placements.push(pl) }
    const lb = logbookOf(Number(lid))
    if (lb) lb.placement_id = pl.id
    return pl
  })
  return { linked: made.length, project: p }
})

// --- university ---
const uniStudents = (user) => db.nominations.filter((n) => n.university_id === myOrg(user))
route('GET', '/university/students', ['university'], ({ user }) =>
  uniStudents(user).map((n) => {
    const u = by('users', n.learner_id)
    const lb = u && logbookOf(u.id)
    return { nomination_id: n.id, student_number: n.student_number, status: n.status, id: u?.id || null, full_name: u?.full_name || null, ...(lb ? progress(lb.id) : { entries_total: 0, entries_signed_off: 0, hours_logged: 0, waiting: 0 }) }
  }))
route('GET', '/university/students/:id', ['university'], ({ user, params }) => {
  const n = uniStudents(user).find((x) => x.learner_id === Number(params.id))
  if (!n) throw fail(404, 'Student not found.') // universities see only their own students
  const u = by('users', n.learner_id)
  const lb = logbookOf(u.id)
  const pl = db.placements.find((p) => p.learner_id === u.id)
  return { id: u.id, full_name: u.full_name, learner_type: profile(u.id)?.learner_type, template_name: lb && by('logbook_templates', lb.template_id).name, placement: pl ? by('projects', pl.project_id) : null, mentor: lb ? pub(by('users', lb.mentor_id)) : null, ...(lb ? progress(lb.id) : {}), recent: lb ? db.logbook_entries.filter((e) => e.logbook_id === lb.id && e.status !== 'draft').sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1)).slice(0, 3) : [] }
})
route('GET', '/university/students/:id/export', ['university'], ({ user, params, query }) => {
  const n = uniStudents(user).find((x) => x.learner_id === Number(params.id))
  if (!n) throw fail(404, 'Student not found.')
  const lb = logbookOf(n.learner_id)
  const rows = db.logbook_entries.filter((e) => lb && e.logbook_id === lb.id && e.status !== 'draft').map((e) => ({ date: e.entry_date, activity: e.activity, hours: e.hours, status: e.status }))
  return file('logbook', query.format, ['date', 'activity', 'hours', 'status'], rows, `Logbook: ${by('users', n.learner_id).full_name}`)
})
route('POST', '/nominations', ['university'], ({ user, body }) => {
  const numbers = [...new Set(String(Array.isArray(body.student_numbers) ? body.student_numbers.join('\n') : body.student_numbers || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))]
  if (!numbers.length) throw fail(400, 'Enter at least one student number.')
  if (!by('logbook_templates', body.template_id)) throw fail(400, 'Choose a template.')
  let added = 0
  for (const sn of numbers) {
    if (db.nominations.some((n) => n.university_id === myOrg(user) && n.student_number === sn)) continue
    const learnerProfile = db.learner_profiles.find((p) => p.student_number === sn)
    db.nominations.push({ id: nextId('nominations'), university_id: myOrg(user), template_id: Number(body.template_id), student_number: sn, learner_id: learnerProfile?.user_id || null, status: learnerProfile ? 'registered' : 'invited', created_at: now() })
    added++
  }
  return { added, skipped: numbers.length - added }
})
route('POST', '/templates', ['university'], ({ user, body }) => {
  if (!String(body.name || '').trim()) throw fail(400, 'Enter a template name.')
  const t = { id: nextId('logbook_templates'), owner_org_id: myOrg(user), name: body.name.trim(), version: 1, active: true, fields: body.fields || [] }
  db.logbook_templates.push(t)
  return templateView(t)
})

// --- administrator ---
const learnersIn = (province) => db.learner_profiles.filter((p) => !province || p.province === province)
route('GET', '/admin/dashboard', ['cidb_admin'], ({ query }) => {
  const ls = learnersIn(query.province)
  const ids = ls.map((p) => p.user_id)
  const lbs = db.learner_logbooks.filter((l) => ids.includes(l.learner_id)).map((l) => l.id)
  const types = ['wil_student', 'learner', 'apprentice', 'candidate']
  return {
    registered_users: query.province ? ls.length : db.users.length,
    placements: db.placements.filter((p) => ids.includes(p.learner_id)).length,
    entries_signed_off: db.logbook_entries.filter((e) => e.status === 'signed_off' && lbs.includes(e.logbook_id)).length,
    projects_linked: new Set(db.placements.filter((p) => ids.includes(p.learner_id)).map((p) => p.project_id)).size,
    users_by_type: types.map((t) => ({ learner_type: t, count: ls.filter((p) => p.learner_type === t).length })),
  }
})
route('GET', '/admin/users', ['cidb_admin'], ({ query }) => {
  const q = norm(query.q)
  return db.users
    .filter((u) => !query.role || query.role === 'all' || u.role === query.role)
    .filter((u) => !q || norm(u.full_name).includes(q) || norm(u.phone).includes(q) || norm(u.email).includes(q))
    .map((u) => ({ ...pub(u), learner_type: profile(u.id)?.learner_type || null }))
})
route('POST', '/admin/invite', ['cidb_admin'], ({ body }) => {
  const id = norm(body.identifier)
  if (!id) throw fail(400, 'Enter a phone number or email.')
  if (!['learner', 'mentor', 'contractor', 'university', 'cidb_admin'].includes(body.role)) throw fail(400, 'Choose a role.')
  if (db.users.some((x) => norm(x.phone) === id || norm(x.email) === id)) throw fail(409, 'This phone or email already has an account.')
  const isEmail = id.includes('@')
  const u = { id: nextId('users'), phone: isEmail ? null : id, email: isEmail ? id : null, full_name: body.full_name || null, role: body.role, status: 'invited', created_at: now() }
  db.users.push(u)
  return pub(u)
})
route('GET', '/admin/report', ['cidb_admin'], ({ query }) => {
  const ls = learnersIn(query.province)
  const name = (id) => by('users', id)?.full_name
  if (query.type === 'users') return file('registered-users', query.format, ['name', 'role', 'status', 'province'], db.users.map((u) => ({ name: u.full_name, role: u.role, status: u.status, province: profile(u.id)?.province })).filter((r) => !query.province || r.province === query.province), 'Registered users')
  if (query.type === 'logbooks') return file('logbook-completion', query.format, ['learner', 'entries_total', 'entries_signed_off', 'hours_logged'], db.learner_logbooks.filter((l) => ls.some((p) => p.user_id === l.learner_id)).map((l) => ({ learner: name(l.learner_id), ...progress(l.id) })), 'Logbook completion')
  if (query.type === 'projects') return file('build-projects', query.format, ['project', 'province', 'build_ref', 'learners'], db.projects.filter((p) => !query.province || p.province === query.province).map((p) => ({ project: p.name, province: p.province, build_ref: p.build_ref, learners: db.placements.filter((x) => x.project_id === p.id).length })), 'BUILD projects')
  return file('placements', query.format, ['learner', 'project', 'started_on'], db.placements.filter((p) => ls.some((l) => l.user_id === p.learner_id)).map((p) => ({ learner: name(p.learner_id), project: by('projects', p.project_id)?.name, started_on: p.started_on })), 'Placements')
})

// ---------- server ----------
const send = (res, status, data, extra = {}) => {
  res.writeHead(status, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-User-Id', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', ...extra })
  res.end(data)
}
http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, '')
  const url = new URL(req.url, 'http://x')
  const r = routes.find((x) => x.method === req.method && x.re.test(url.pathname))
  try {
    if (!r) throw fail(404, 'No such route.')
    let raw = ''
    for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : {}
    const user = db.users.find((u) => u.id === Number(req.headers['x-user-id']))
    if (r.roles) {
      if (!user) throw fail(401, 'Please sign in.')
      if (r.roles.length && !r.roles.includes(user.role)) throw fail(403, 'You cannot do that with this account.')
    }
    const m = url.pathname.match(r.re)
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
    const out = await r.handler({ params, query: Object.fromEntries(url.searchParams), body, user })
    await new Promise((ok) => setTimeout(ok, DELAY))
    if (out && out.__file) return send(res, 200, out.__file.data, { 'Content-Type': out.__file.type, 'Content-Disposition': `attachment; filename="${out.__file.name}"` })
    send(res, 200, JSON.stringify(out ?? null), { 'Content-Type': 'application/json' })
  } catch (e) {
    send(res, e.status || 500, JSON.stringify({ error: e.status ? e.message : 'Something went wrong in the mock API.' }), { 'Content-Type': 'application/json' })
    if (!e.status) console.error(e)
  }
}).listen(PORT, () => console.log(`Mock API on http://localhost:${PORT}  (verification code ${MOCK_CODE})`))
