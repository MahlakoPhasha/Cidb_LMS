// ALL data access for the app lives in this file.
// Screens never call fetch themselves, so switching from the dummy data to your
// real API means changing VITE_API_URL in .env (and, if your routes differ,
// the paths in this file). Each function lists the route it calls.

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '')
const ID_KEY = 'cidb_user_id'

export const setUserId = (id) => (id ? localStorage.setItem(ID_KEY, String(id)) : localStorage.removeItem(ID_KEY))

async function send(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-User-Id': localStorage.getItem(ID_KEY) || '' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Cannot reach the server. Is the mock API running on port 3001?')
  }
  if (!res.ok) {
    let message = 'Something went wrong.'
    try { message = (await res.json()).error || message } catch { /* keep default */ }
    throw new Error(message)
  }
  return res
}
const json = async (path, opts) => {
  const res = await send(path, opts)
  return res.status === 204 ? null : res.json()
}
const qs = (o) => {
  const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null))
  return p.size ? `?${p}` : ''
}
async function download(path, filename) {
  const blob = await (await send(path)).blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(a.href)
}

// ---- lists for dropdowns ----
export const getMeta = () => json('/meta') // GET /meta -> { activities, provinces, disciplines, levels }

// ---- sign in and registration ----
export const requestCode = (identifier) => json('/auth/request-code', { method: 'POST', body: { identifier } })
export const verifyCode = (identifier, code) => json('/auth/verify', { method: 'POST', body: { identifier, code } }) // -> { user|null, is_new }
export const getPartners = () => json('/partners')
export const checkEligibility = (data) => json('/eligibility', { method: 'POST', body: data }) // -> { status, message }
export const register = (data) => json('/register', { method: 'POST', body: data }) // -> { user }

// ---- learner ----
export const getProfile = () => json('/me/profile')
export const addQualification = (q) => json('/qualifications', { method: 'POST', body: q })
export const setConsent = (orgId, granted) => json(`/consents/${orgId}`, { method: 'PATCH', body: { granted } })
export const getTemplates = () => json('/templates')
export const getLogbook = () => json('/logbook') // null until the learner picks a template
export const chooseTemplate = (template_id) => json('/logbook', { method: 'POST', body: { template_id } })
export const getEntries = () => json('/entries')
export const getEntry = (id) => json(`/entries/${id}`)
export const createEntry = (entry) => json('/entries', { method: 'POST', body: entry }) // status: 'draft' | 'pending'
export const updateEntry = (id, entry) => json(`/entries/${id}`, { method: 'PATCH', body: entry })
export const exportLogbook = (format) => download(`/logbook/export${qs({ format })}`, `proof-of-experience.${format}`)
export const getVacancies = () => json('/vacancies')
export const getVacancy = (id) => json(`/vacancies/${id}`)
export const expressInterest = (id) => json(`/vacancies/${id}/interest`, { method: 'POST', body: {} })

// ---- mentor ----
export const getMentorLearners = () => json('/mentor/learners')
export const getLearnerEntries = (learnerId) => json(`/mentor/learners/${learnerId}/entries`)
export const signOff = (entryId, { decision, comment }) => json(`/entries/${entryId}/signoff`, { method: 'POST', body: { decision, comment } }) // decision: 'signed' | 'rejected'

// ---- contractor ----
export const getMyVacancies = () => json('/contractor/vacancies')
export const postVacancy = (v) => json('/contractor/vacancies', { method: 'POST', body: v })
export const getVacancyInterest = (id) => json(`/contractor/vacancies/${id}/interest`)
export const getInterested = () => json('/contractor/interested')
export const getProjects = () => json('/projects')
export const linkToProject = (project_id, learner_ids) => json('/placements', { method: 'POST', body: { project_id, learner_ids } })

// ---- university ----
export const getStudents = () => json('/university/students')
export const getStudent = (id) => json(`/university/students/${id}`)
export const exportStudent = (id, format) => download(`/university/students/${id}/export${qs({ format })}`, `logbook.${format}`)
export const nominate = (template_id, student_numbers) => json('/nominations', { method: 'POST', body: { template_id, student_numbers } })
export const uploadTemplate = (name) => json('/templates', { method: 'POST', body: { name } })

// ---- cidb administrator ----
export const getDashboard = (province) => json(`/admin/dashboard${qs({ province })}`)
export const getUsers = ({ role, q }) => json(`/admin/users${qs({ role, q })}`)
export const invite = (data) => json('/admin/invite', { method: 'POST', body: data })
export const downloadReport = ({ type, province, format }) => download(`/admin/report${qs({ type, province, format })}`, `report.${format}`)
