import { one, rows, run, tx } from './db.js'
import { ACTIVITIES, DISCIPLINES, LEVELS, PROVINCES, fail, file, json, norm, pub, signToken } from './util.js'

export const routes = []
// roles: null = public, [] = any signed-in user, ['mentor', ...] = only those roles
const route = (method, path, roles, handler) => routes.push({ method, roles, handler, keys: [...path.matchAll(/:(\w+)/g)].map((m) => m[1]), re: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`) })

const OTP = () => process.env.OTP_CODE || '1234' // fixed dummy code, nothing is ever sent
const withToken = (u) => ({ ...pub(u), token: signToken(u.id) })

// ---------- shared queries ----------
const profileOf = (uid, c) => one('SELECT * FROM learner_profiles WHERE user_id = ?', [uid], c)
const logbookOf = (uid, c) => one('SELECT * FROM learner_logbooks WHERE learner_id = ? ORDER BY id LIMIT 1', [uid], c)
const userById = (id) => one('SELECT * FROM users WHERE id = ?', [id])
const firstMentor = (c) => one("SELECT id FROM users WHERE role = 'mentor' AND status <> 'disabled' ORDER BY id LIMIT 1", [], c)
async function orgIdOf(user) {
  const m = await one('SELECT org_id FROM org_members WHERE user_id = ? LIMIT 1', [user.id])
  if (!m) throw fail(403, 'Your account is not linked to an organisation yet.')
  return m.org_id
}

const TPL_SQL = 'SELECT t.id, t.owner_org_id, t.name, t.version, t.active, t.`fields`, o.name AS owner, o.org_type AS owner_type FROM logbook_templates t JOIN organisations o ON o.id = t.owner_org_id'
const tplView = (t) => t && { id: t.id, owner_org_id: t.owner_org_id, name: t.name, version: t.version, active: !!t.active, fields: json(t.fields, []), owner: t.owner, owner_type: t.owner_type }

const ENTRY_SQL = `SELECT e.id, e.logbook_id, e.entry_date, e.activity, e.hours, e.notes, e.template_data, e.status, e.submitted_at, e.updated_at,
  r.decision AS r_decision, r.comment AS r_comment, r.decided_at AS r_at, m.full_name AS r_mentor
  FROM logbook_entries e
  LEFT JOIN entry_reviews r ON r.id = (SELECT MAX(x.id) FROM entry_reviews x WHERE x.entry_id = e.id)
  LEFT JOIN users m ON m.id = r.mentor_id`
const entryView = (r) => r && {
  id: r.id, logbook_id: r.logbook_id, entry_date: r.entry_date, activity: r.activity, hours: r.hours, notes: r.notes ?? '',
  template_data: json(r.template_data, {}), status: r.status, submitted_at: r.submitted_at, updated_at: r.updated_at,
  review: r.r_decision ? { decision: r.r_decision, comment: r.r_comment, decided_at: r.r_at, mentor_name: r.r_mentor } : null,
}

async function logbookView(l) {
  if (!l) return null
  const t = await one(`${TPL_SQL} WHERE t.id = ?`, [l.template_id])
  const mentor = l.mentor_id ? pub(await userById(l.mentor_id)) : null
  const placement = l.placement_id ? await one('SELECT p.* FROM projects p JOIN placements pl ON pl.project_id = p.id WHERE pl.id = ?', [l.placement_id]) : null
  return { id: l.id, learner_id: l.learner_id, template_id: l.template_id, mentor_id: l.mentor_id, placement_id: l.placement_id, created_at: l.created_at, template: tplView(t), mentor, placement }
}
async function progress(logbookId) {
  const r = await one(`SELECT COUNT(*) AS entries_total, COALESCE(SUM(status = 'signed_off'), 0) AS entries_signed_off,
    COALESCE(SUM(hours), 0) AS hours_logged, COALESCE(SUM(status = 'pending'), 0) AS waiting
    FROM logbook_entries WHERE logbook_id = ? AND status <> 'draft'`, [logbookId])
  return { entries_total: Number(r.entries_total), entries_signed_off: Number(r.entries_signed_off), hours_logged: Number(r.hours_logged), waiting: Number(r.waiting) }
}
const EMPTY_PROGRESS = { entries_total: 0, entries_signed_off: 0, hours_logged: 0, waiting: 0 }
const learnerSummary = async (id) => {
  const r = await one('SELECT u.id, u.full_name, p.learner_type FROM users u LEFT JOIN learner_profiles p ON p.user_id = u.id WHERE u.id = ?', [id])
  return { id: r.id, full_name: r.full_name, learner_type: r.learner_type || null }
}
const vacancyView = async (v, extra = {}) => {
  const o = await one('SELECT name FROM organisations WHERE id = ?', [v.contractor_id])
  const p = v.project_id ? await one('SELECT name FROM projects WHERE id = ?', [v.project_id]) : null
  return { ...v, contractor: o?.name, project: p?.name || null, ...extra }
}
const exportRows = (logbookId) => rows("SELECT entry_date AS date, activity, hours, status FROM logbook_entries WHERE logbook_id = ? AND status <> 'draft' ORDER BY entry_date", [logbookId])

// ---------- entry checks ----------
function checkEntry(b, template) {
  if (!b.date) throw fail(400, 'Choose a date.')
  if (!String(b.activity || '').trim()) throw fail(400, 'Choose an activity.')
  const h = Number(b.hours)
  if (!(h > 0 && h <= 24)) throw fail(400, 'Hours must be more than 0 and at most 24.')
  if (b.status === 'pending') {
    for (const f of json(template.fields, [])) if (!String(b.template_data?.[f.key] || '').trim()) throw fail(400, `${f.label} is required by this template.`)
  }
}

// =====================================================================
// Public
// =====================================================================
route('GET', '/health', null, () => ({ ok: true }))
route('GET', '/meta', null, () => ({ activities: ACTIVITIES, provinces: PROVINCES, disciplines: DISCIPLINES, levels: LEVELS }))

// ---- sign in. The code is a fixed dummy value. Nothing is sent. ----
route('POST', '/auth/request-code', null, ({ body }) => {
  if (!norm(body.identifier)) throw fail(400, 'Enter a phone number or email.')
  return { sent: true, hint: process.env.SHOW_OTP_HINT === 'false' ? '' : `Mock code is ${OTP()}` }
})
route('POST', '/auth/verify', null, async ({ body }) => {
  const id = norm(body.identifier)
  if (String(body.code ?? '').trim() !== OTP()) throw fail(400, 'That code is not right.')
  const u = await one('SELECT * FROM users WHERE phone = ? OR email = ?', [id, id])
  if (!u) return { user: null, is_new: true }
  if (u.status === 'disabled') throw fail(403, 'This account is switched off.')
  if (u.status === 'invited') await run("UPDATE users SET status = 'active' WHERE id = ?", [u.id])
  return { user: withToken({ ...u, status: 'active' }), is_new: false }
})

route('GET', '/partners', null, () => rows('SELECT id, name, org_type, province FROM organisations ORDER BY id'))

const eligible = (learner_type, student_number) =>
  learner_type === 'wil_student' && !/^\d{8}$/.test(String(student_number || '').trim())
    ? { status: 'not_eligible', message: 'A WIL student number has 8 digits. Check it and try again.' }
    : { status: 'eligible', message: 'You are eligible.' }
route('POST', '/eligibility', null, ({ body }) => eligible(body.learner_type, body.student_number))

const METHODS = { wil_student: 1, learner: 2, apprentice: 3, candidate: 4 }
route('POST', '/register', null, async ({ body }) => {
  const id = norm(body.identifier)
  if (!id) throw fail(400, 'Missing phone or email.')
  if (!String(body.full_name || '').trim()) throw fail(400, 'Enter your name.')
  if (!METHODS[body.learner_type]) throw fail(400, 'Choose your type.')
  const el = eligible(body.learner_type, body.student_number)
  if (el.status !== 'eligible') throw fail(400, el.message)
  const isEmail = id.includes('@')
  let userId
  try {
    userId = await tx(async (c) => {
      const ins = await run('INSERT INTO users (phone, email, full_name, role, status) VALUES (?, ?, ?, ?, ?)', [isEmail ? null : id, isEmail ? id : null, body.full_name.trim(), 'learner', 'active'], c)
      const uid = ins.insertId
      const sn = String(body.student_number || '').trim() || null
      await run('INSERT INTO learner_profiles (user_id, learner_type, method, student_number, eligibility_status, province, discipline) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [uid, body.learner_type, METHODS[body.learner_type], sn, 'eligible', body.province || null, body.discipline || null], c)
      for (const [orgId, granted] of Object.entries(body.consents || {})) {
        await run('INSERT INTO consents (user_id, org_id, granted) VALUES (?, ?, ?)', [uid, Number(orgId), granted ? 1 : 0], c)
      }
      // A university may have nominated this student number: link it and give the student its logbook
      const nom = sn && await one('SELECT * FROM nominations WHERE student_number = ? AND learner_id IS NULL ORDER BY id LIMIT 1', [sn], c)
      if (nom) {
        await run("UPDATE nominations SET learner_id = ?, status = 'registered' WHERE id = ?", [uid, nom.id], c)
        if (nom.template_id) {
          const mentor = await firstMentor(c)
          await run('INSERT INTO learner_logbooks (learner_id, template_id, mentor_id) VALUES (?, ?, ?)', [uid, nom.template_id, mentor?.id || null], c)
        }
      }
      return uid
    })
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw fail(409, 'This phone or email is already registered.')
    throw e
  }
  return { user: withToken(await userById(userId)) }
})

// =====================================================================
// Any signed-in user
// =====================================================================
route('GET', '/me', [], async ({ user }) => ({ user: pub(user), profile: await profileOf(user.id) }))
route('GET', '/templates', [], async () => (await rows(`${TPL_SQL} WHERE t.active = 1 ORDER BY t.id`)).map(tplView))

// =====================================================================
// Learner
// =====================================================================
route('GET', '/me/profile', ['learner'], async ({ user }) => {
  const lb = await logbookOf(user.id)
  const consents = (await rows(`SELECT o.id AS org_id, o.name AS org_name, o.org_type, (c.granted = 1 AND c.withdrawn_at IS NULL) AS granted
    FROM organisations o LEFT JOIN consents c ON c.org_id = o.id AND c.user_id = ? ORDER BY o.id`, [user.id])).map((c) => ({ ...c, granted: !!c.granted }))
  const placement = await one('SELECT p.* FROM projects p JOIN placements pl ON pl.project_id = p.id WHERE pl.learner_id = ? ORDER BY pl.id DESC LIMIT 1', [user.id])
  return {
    user: pub(user), profile: await profileOf(user.id),
    qualifications: await rows('SELECT id, user_id, title, level, institution FROM qualifications WHERE user_id = ? ORDER BY id', [user.id]),
    placement, mentor: lb?.mentor_id ? pub(await userById(lb.mentor_id)) : null, consents,
  }
})
route('POST', '/qualifications', ['learner'], async ({ user, body }) => {
  if (!String(body.title || '').trim()) throw fail(400, 'Enter the qualification title.')
  const r = await run('INSERT INTO qualifications (user_id, title, level, institution) VALUES (?, ?, ?, ?)', [user.id, body.title.trim(), body.level || null, body.institution || null])
  return one('SELECT id, user_id, title, level, institution FROM qualifications WHERE id = ?', [r.insertId])
})
route('PATCH', '/consents/:orgId', ['learner'], async ({ user, params, body }) => {
  if (!(await one('SELECT id FROM organisations WHERE id = ?', [params.orgId]))) throw fail(404, 'Unknown organisation.')
  const g = body.granted ? 1 : 0
  await run(`INSERT INTO consents (user_id, org_id, granted, granted_at, withdrawn_at) VALUES (?, ?, ?, UTC_TIMESTAMP(), ${g ? 'NULL' : 'UTC_TIMESTAMP()'})
    ON DUPLICATE KEY UPDATE granted = VALUES(granted), withdrawn_at = VALUES(withdrawn_at), granted_at = IF(VALUES(granted) = 1, UTC_TIMESTAMP(), granted_at)`, [user.id, params.orgId, g])
  return one('SELECT * FROM consents WHERE user_id = ? AND org_id = ?', [user.id, params.orgId])
})

route('GET', '/logbook', ['learner'], async ({ user }) => logbookView(await logbookOf(user.id)))
route('POST', '/logbook', ['learner'], async ({ user, body }) => {
  const t = await one('SELECT id FROM logbook_templates WHERE id = ? AND active = 1', [body.template_id])
  if (!t) throw fail(400, 'Choose a template.')
  let lb = await logbookOf(user.id)
  if (lb) await run('UPDATE learner_logbooks SET template_id = ? WHERE id = ?', [t.id, lb.id])
  else {
    const mentor = await firstMentor()
    await run('INSERT INTO learner_logbooks (learner_id, template_id, mentor_id) VALUES (?, ?, ?)', [user.id, t.id, mentor?.id || null])
  }
  return logbookView(await logbookOf(user.id))
})

route('GET', '/entries', ['learner'], async ({ user }) => {
  const lb = await logbookOf(user.id)
  if (!lb) return []
  return (await rows(`${ENTRY_SQL} WHERE e.logbook_id = ? ORDER BY e.entry_date DESC, e.id DESC`, [lb.id])).map(entryView)
})
route('GET', '/entries/:id', ['learner', 'mentor'], async ({ user, params }) => {
  const e = await one(`${ENTRY_SQL} WHERE e.id = ?`, [params.id])
  if (!e) throw fail(404, 'Entry not found.')
  const lb = await one('SELECT * FROM learner_logbooks WHERE id = ?', [e.logbook_id])
  if (user.role === 'learner' && lb.learner_id !== user.id) throw fail(403, 'Not your entry.')
  if (user.role === 'mentor' && lb.mentor_id !== user.id) throw fail(403, 'Not your learner.')
  const t = await one(`${TPL_SQL} WHERE t.id = ?`, [lb.template_id])
  return { ...entryView(e), learner: pub(await userById(lb.learner_id)), template: tplView(t) }
})
route('POST', '/entries', ['learner'], async ({ user, body }) => {
  const lb = await logbookOf(user.id)
  if (!lb) throw fail(400, 'Choose a logbook template first.')
  const t = await one('SELECT `fields` FROM logbook_templates WHERE id = ?', [lb.template_id])
  checkEntry(body, t)
  const pending = body.status === 'pending'
  const r = await run('INSERT INTO logbook_entries (logbook_id, entry_date, activity, hours, notes, template_data, status, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [lb.id, body.date, body.activity.trim(), Number(body.hours), body.notes || '', JSON.stringify(body.template_data || {}), pending ? 'pending' : 'draft', pending ? new Date() : null])
  return entryView(await one(`${ENTRY_SQL} WHERE e.id = ?`, [r.insertId]))
})
route('PATCH', '/entries/:id', ['learner'], async ({ user, params, body }) => {
  const e = await one('SELECT e.*, l.learner_id, l.template_id FROM logbook_entries e JOIN learner_logbooks l ON l.id = e.logbook_id WHERE e.id = ?', [params.id])
  if (!e || e.learner_id !== user.id) throw fail(404, 'Entry not found.')
  if (!['draft', 'rejected'].includes(e.status)) throw fail(409, 'Only drafts and rejected entries can be changed.')
  const merged = { date: body.date ?? e.entry_date, activity: body.activity ?? e.activity, hours: body.hours ?? e.hours, notes: body.notes ?? e.notes, template_data: body.template_data ?? json(e.template_data, {}), status: body.status ?? e.status }
  checkEntry(merged, await one('SELECT `fields` FROM logbook_templates WHERE id = ?', [e.template_id]))
  const pending = merged.status === 'pending'
  await run('UPDATE logbook_entries SET entry_date = ?, activity = ?, hours = ?, notes = ?, template_data = ?, status = ?, submitted_at = ? WHERE id = ?',
    [merged.date, String(merged.activity).trim(), Number(merged.hours), merged.notes || '', JSON.stringify(merged.template_data), pending ? 'pending' : 'draft', pending ? new Date() : e.submitted_at, e.id])
  return entryView(await one(`${ENTRY_SQL} WHERE e.id = ?`, [e.id]))
})
route('GET', '/logbook/export', ['learner'], async ({ user, query }) => {
  const lb = await logbookOf(user.id)
  if (!lb) throw fail(400, 'You have no logbook yet.')
  const format = query.format === 'pdf' ? 'pdf' : 'csv'
  await run('INSERT INTO poe_exports (logbook_id, format) VALUES (?, ?)', [lb.id, format])
  return file('proof-of-experience', format, ['date', 'activity', 'hours', 'status'], await exportRows(lb.id), `Proof of experience: ${user.full_name}`)
})

// vacancies a learner can see: open, and visible to all or matching the learner's discipline or province
const VISIBLE = `v.status = 'open' AND (v.visibility = 'all' OR ? IS NULL OR v.discipline = ? OR v.province = ?)`
route('GET', '/vacancies', ['learner'], async ({ user }) => {
  const p = await profileOf(user.id)
  const list = await rows(`SELECT v.* FROM vacancies v WHERE ${VISIBLE} ORDER BY v.id`, [p ? 1 : null, p?.discipline ?? null, p?.province ?? null])
  return Promise.all(list.map((v) => vacancyView(v)))
})
route('GET', '/vacancies/:id', ['learner'], async ({ user, params }) => {
  const v = await one('SELECT * FROM vacancies WHERE id = ?', [params.id])
  if (!v) throw fail(404, 'Vacancy not found.')
  const i = await one('SELECT 1 AS x FROM vacancy_interest WHERE vacancy_id = ? AND learner_id = ?', [v.id, user.id])
  return vacancyView(v, { interested: !!i })
})
route('POST', '/vacancies/:id/interest', ['learner'], async ({ user, params }) => {
  if (!(await one('SELECT id FROM vacancies WHERE id = ?', [params.id]))) throw fail(404, 'Vacancy not found.')
  await run('INSERT IGNORE INTO vacancy_interest (vacancy_id, learner_id) VALUES (?, ?)', [params.id, user.id])
  return { interested: true }
})

// =====================================================================
// Mentor
// =====================================================================
route('GET', '/mentor/learners', ['mentor'], async ({ user }) => {
  const ls = await rows(`SELECT l.id AS logbook_id, u.id, u.full_name, t.name AS template_name FROM learner_logbooks l
    JOIN users u ON u.id = l.learner_id JOIN logbook_templates t ON t.id = l.template_id WHERE l.mentor_id = ? ORDER BY u.id`, [user.id])
  return Promise.all(ls.map(async (l) => ({ id: l.id, full_name: l.full_name, template_name: l.template_name, ...(await progress(l.logbook_id)) })))
})
route('GET', '/mentor/learners/:id/entries', ['mentor'], async ({ user, params }) => {
  const lb = await logbookOf(Number(params.id))
  if (!lb || lb.mentor_id !== user.id) throw fail(404, 'Learner not found.')
  const t = await one('SELECT name FROM logbook_templates WHERE id = ?', [lb.template_id])
  const es = await rows(`${ENTRY_SQL} WHERE e.logbook_id = ? AND e.status <> 'draft' ORDER BY e.entry_date DESC, e.id DESC`, [lb.id])
  return { learner: pub(await userById(lb.learner_id)), template_name: t.name, entries: es.map(entryView) }
})
route('POST', '/entries/:id/signoff', ['mentor'], async ({ user, params, body }) => {
  if (!['signed', 'rejected'].includes(body.decision)) throw fail(400, 'Choose sign off or send back.')
  const comment = String(body.comment || '').trim()
  if (body.decision === 'rejected' && !comment) throw fail(400, 'Write a comment when you send an entry back.')
  await tx(async (c) => {
    const e = await one('SELECT e.id, e.status, l.mentor_id FROM logbook_entries e JOIN learner_logbooks l ON l.id = e.logbook_id WHERE e.id = ? FOR UPDATE', [params.id], c)
    if (!e) throw fail(404, 'Entry not found.')
    if (e.mentor_id !== user.id) throw fail(403, 'This learner is not assigned to you.')
    if (e.status !== 'pending') throw fail(409, 'This entry is not waiting for sign-off.')
    // reviews are never edited or deleted. The database trigger sets the entry's status.
    await run('INSERT INTO entry_reviews (entry_id, mentor_id, decision, comment) VALUES (?, ?, ?, ?)', [e.id, user.id, body.decision === 'signed' ? 'accepted' : 'rejected', comment || null], c)
  })
  return { ...entryView(await one(`${ENTRY_SQL} WHERE e.id = ?`, [params.id])), decided_by: user.full_name }
})

// =====================================================================
// Contractor
// =====================================================================
route('GET', '/contractor/vacancies', ['contractor'], async ({ user }) => {
  const vs = await rows('SELECT v.*, (SELECT COUNT(*) FROM vacancy_interest i WHERE i.vacancy_id = v.id) AS interest_count FROM vacancies v WHERE v.contractor_id = ? ORDER BY v.id', [await orgIdOf(user)])
  return Promise.all(vs.map((v) => vacancyView({ ...v, interest_count: Number(v.interest_count) })))
})
route('POST', '/contractor/vacancies', ['contractor'], async ({ user, body }) => {
  if (!String(body.title || '').trim()) throw fail(400, 'Enter a title.')
  const org = await orgIdOf(user)
  if (body.project_id && !(await one('SELECT id FROM projects WHERE id = ? AND contractor_id = ?', [body.project_id, org]))) throw fail(400, 'Choose one of your projects.')
  const r = await run('INSERT INTO vacancies (contractor_id, project_id, title, discipline, `level`, province, visibility, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [org, body.project_id || null, body.title.trim(), body.discipline || null, body.level || null, body.province || null, body.visibility === 'all' ? 'all' : 'matching', user.id])
  return vacancyView(await one('SELECT * FROM vacancies WHERE id = ?', [r.insertId]))
})
route('GET', '/contractor/vacancies/:id/interest', ['contractor'], async ({ user, params }) => {
  const v = await one('SELECT * FROM vacancies WHERE id = ? AND contractor_id = ?', [params.id, await orgIdOf(user)])
  if (!v) throw fail(404, 'Vacancy not found.')
  const ids = await rows('SELECT learner_id FROM vacancy_interest WHERE vacancy_id = ? ORDER BY created_at, learner_id', [v.id])
  return { vacancy: await vacancyView(v), learners: await Promise.all(ids.map((i) => learnerSummary(i.learner_id))) }
})
route('GET', '/contractor/interested', ['contractor'], async ({ user }) => {
  const ids = await rows(`SELECT DISTINCT i.learner_id FROM vacancy_interest i JOIN vacancies v ON v.id = i.vacancy_id WHERE v.contractor_id = ? ORDER BY i.learner_id`, [await orgIdOf(user)])
  return Promise.all(ids.map((i) => learnerSummary(i.learner_id)))
})
route('GET', '/projects', ['contractor'], async ({ user }) => rows('SELECT * FROM projects WHERE contractor_id = ? ORDER BY id', [await orgIdOf(user)]))
route('POST', '/placements', ['contractor'], async ({ user, body }) => {
  const p = await one('SELECT * FROM projects WHERE id = ? AND contractor_id = ?', [body.project_id, await orgIdOf(user)])
  if (!p) throw fail(400, 'Choose a project.')
  if (!Array.isArray(body.learner_ids) || !body.learner_ids.length) throw fail(400, 'Choose at least one learner.')
  await tx(async (c) => {
    for (const lid of body.learner_ids.map(Number)) {
      if (!(await one("SELECT id FROM users WHERE id = ? AND role = 'learner'", [lid], c))) throw fail(400, 'One of the learners does not exist.')
      const pl = await one('SELECT id FROM placements WHERE learner_id = ? ORDER BY id DESC LIMIT 1', [lid], c)
      let plId
      if (pl) { await run('UPDATE placements SET project_id = ? WHERE id = ?', [p.id, pl.id], c); plId = pl.id }
      else plId = (await run('INSERT INTO placements (learner_id, project_id, started_on) VALUES (?, ?, UTC_DATE())', [lid, p.id], c)).insertId
      await run('UPDATE learner_logbooks SET placement_id = ? WHERE learner_id = ?', [plId, lid], c)
    }
  })
  return { linked: body.learner_ids.length, project: p }
})

// =====================================================================
// University (sees only its own nominated students)
// =====================================================================
route('GET', '/university/students', ['university'], async ({ user }) => {
  const ns = await rows(`SELECT n.id AS nomination_id, n.student_number, n.status, n.learner_id, u.full_name FROM nominations n LEFT JOIN users u ON u.id = n.learner_id WHERE n.university_id = ? ORDER BY n.id`, [await orgIdOf(user)])
  return Promise.all(ns.map(async (n) => {
    const lb = n.learner_id && (await logbookOf(n.learner_id))
    return { nomination_id: n.nomination_id, student_number: n.student_number, status: n.status, id: n.learner_id || null, full_name: n.full_name || null, ...(lb ? await progress(lb.id) : EMPTY_PROGRESS) }
  }))
})
async function ownStudent(user, id) {
  const n = await one('SELECT * FROM nominations WHERE university_id = ? AND learner_id = ?', [await orgIdOf(user), Number(id)])
  if (!n) throw fail(404, 'Student not found.')
  return n
}
route('GET', '/university/students/:id', ['university'], async ({ user, params }) => {
  const n = await ownStudent(user, params.id)
  const u = await userById(n.learner_id)
  const p = await profileOf(u.id)
  const lb = await logbookOf(u.id)
  const t = lb && (await one('SELECT name FROM logbook_templates WHERE id = ?', [lb.template_id]))
  const placement = await one('SELECT p.* FROM projects p JOIN placements pl ON pl.project_id = p.id WHERE pl.learner_id = ? ORDER BY pl.id DESC LIMIT 1', [u.id])
  const recent = lb ? await rows("SELECT id, logbook_id, entry_date, activity, hours, status FROM logbook_entries WHERE logbook_id = ? AND status <> 'draft' ORDER BY entry_date DESC, id DESC LIMIT 3", [lb.id]) : []
  return { id: u.id, full_name: u.full_name, learner_type: p?.learner_type, template_name: t?.name || null, placement, mentor: lb?.mentor_id ? pub(await userById(lb.mentor_id)) : null, ...(lb ? await progress(lb.id) : {}), recent }
})
route('GET', '/university/students/:id/export', ['university'], async ({ user, params, query }) => {
  const n = await ownStudent(user, params.id)
  const lb = await logbookOf(n.learner_id)
  return file('logbook', query.format === 'pdf' ? 'pdf' : 'csv', ['date', 'activity', 'hours', 'status'], lb ? await exportRows(lb.id) : [], `Logbook: ${(await userById(n.learner_id)).full_name}`)
})
route('POST', '/nominations', ['university'], async ({ user, body }) => {
  const numbers = [...new Set(String(Array.isArray(body.student_numbers) ? body.student_numbers.join('\n') : body.student_numbers || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))]
  if (!numbers.length) throw fail(400, 'Enter at least one student number.')
  if (!(await one('SELECT id FROM logbook_templates WHERE id = ?', [body.template_id]))) throw fail(400, 'Choose a template.')
  const org = await orgIdOf(user)
  let added = 0
  for (const sn of numbers) {
    const learner = await one('SELECT user_id FROM learner_profiles WHERE student_number = ?', [sn])
    const r = await run('INSERT IGNORE INTO nominations (university_id, template_id, student_number, learner_id, status) VALUES (?, ?, ?, ?, ?)', [org, Number(body.template_id), sn, learner?.user_id || null, learner ? 'registered' : 'invited'])
    added += r.affectedRows
  }
  return { added, skipped: numbers.length - added }
})
route('POST', '/templates', ['university'], async ({ user, body }) => {
  if (!String(body.name || '').trim()) throw fail(400, 'Enter a template name.')
  const r = await run('INSERT INTO logbook_templates (owner_org_id, name, `fields`) VALUES (?, ?, ?)', [await orgIdOf(user), body.name.trim(), JSON.stringify(body.fields || [])])
  return tplView(await one(`${TPL_SQL} WHERE t.id = ?`, [r.insertId]))
})

// =====================================================================
// cidb administrator
// =====================================================================
route('GET', '/admin/dashboard', ['cidb_admin'], async ({ query }) => {
  const pv = query.province || null
  const learnerIn = pv ? ' AND learner_id IN (SELECT user_id FROM learner_profiles WHERE province = ?)' : ''
  const a = pv ? [pv] : []
  const [u] = await rows(`SELECT COUNT(*) AS n FROM ${pv ? 'learner_profiles WHERE province = ?' : 'users'}`, a)
  const [pl] = await rows(`SELECT COUNT(*) AS n, COUNT(DISTINCT project_id) AS projects FROM placements WHERE 1 = 1${learnerIn}`, a)
  const [en] = await rows(`SELECT COUNT(*) AS n FROM logbook_entries e JOIN learner_logbooks l ON l.id = e.logbook_id WHERE e.status = 'signed_off'${learnerIn.replace('learner_id', 'l.learner_id')}`, a)
  const types = await rows(`SELECT learner_type, COUNT(*) AS n FROM learner_profiles ${pv ? 'WHERE province = ?' : ''} GROUP BY learner_type`, a)
  return {
    registered_users: Number(u.n), placements: Number(pl.n), entries_signed_off: Number(en.n), projects_linked: Number(pl.projects),
    users_by_type: ['wil_student', 'learner', 'apprentice', 'candidate'].map((t) => ({ learner_type: t, count: Number(types.find((x) => x.learner_type === t)?.n || 0) })),
  }
})
route('GET', '/admin/users', ['cidb_admin'], async ({ query }) => {
  const where = []
  const args = []
  if (query.role && query.role !== 'all') { where.push('u.role = ?'); args.push(query.role) }
  if (query.q) { where.push('(u.full_name LIKE ? OR u.phone LIKE ? OR u.email LIKE ?)'); args.push(...Array(3).fill(`%${query.q.trim()}%`)) }
  const us = await rows(`SELECT u.*, p.learner_type FROM users u LEFT JOIN learner_profiles p ON p.user_id = u.id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY u.id`, args)
  return us.map((u) => ({ ...pub(u), learner_type: u.learner_type || null }))
})
route('POST', '/admin/invite', ['cidb_admin'], async ({ body }) => {
  const id = norm(body.identifier)
  if (!id) throw fail(400, 'Enter a phone number or email.')
  if (!['learner', 'mentor', 'contractor', 'university', 'cidb_admin'].includes(body.role)) throw fail(400, 'Choose a role.')
  const isEmail = id.includes('@')
  try {
    const r = await run("INSERT INTO users (phone, email, full_name, role, status) VALUES (?, ?, ?, ?, 'invited')", [isEmail ? null : id, isEmail ? id : null, body.full_name || null, body.role])
    return pub(await userById(r.insertId)) // no message is sent: the person signs in with this phone or email
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw fail(409, 'This phone or email already has an account.')
    throw e
  }
})
route('GET', '/admin/report', ['cidb_admin'], async ({ query }) => {
  const pv = query.province || null
  const a = pv ? [pv] : []
  const format = query.format === 'pdf' ? 'pdf' : 'csv'
  if (query.type === 'users') return file('registered-users', format, ['name', 'role', 'status', 'province'], await rows(`SELECT u.full_name AS name, u.role, u.status, p.province FROM users u LEFT JOIN learner_profiles p ON p.user_id = u.id ${pv ? 'WHERE p.province = ?' : ''} ORDER BY u.id`, a), 'Registered users')
  if (query.type === 'logbooks') {
    const ls = await rows(`SELECT l.id, u.full_name AS learner FROM learner_logbooks l JOIN users u ON u.id = l.learner_id LEFT JOIN learner_profiles p ON p.user_id = l.learner_id ${pv ? 'WHERE p.province = ?' : ''} ORDER BY l.id`, a)
    return file('logbook-completion', format, ['learner', 'entries_total', 'entries_signed_off', 'hours_logged'], await Promise.all(ls.map(async (l) => ({ learner: l.learner, ...(await progress(l.id)) }))), 'Logbook completion')
  }
  if (query.type === 'projects') return file('build-projects', format, ['project', 'province', 'build_ref', 'learners'], await rows(`SELECT p.name AS project, p.province, p.build_ref, (SELECT COUNT(*) FROM placements x WHERE x.project_id = p.id) AS learners FROM projects p ${pv ? 'WHERE p.province = ?' : ''} ORDER BY p.id`, a), 'BUILD projects')
  return file('placements', format, ['learner', 'project', 'started_on'], await rows(`SELECT u.full_name AS learner, pr.name AS project, pl.started_on FROM placements pl JOIN users u ON u.id = pl.learner_id JOIN projects pr ON pr.id = pl.project_id LEFT JOIN learner_profiles p ON p.user_id = pl.learner_id ${pv ? 'WHERE p.province = ?' : ''} ORDER BY pl.id`, a), 'Placements')
})
