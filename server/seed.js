// Dummy data for the mock API. Table and column names match
// cidb_lms_schema_mariadb.sql so your real API can return the same shapes.
// Lists marked "dummy" are placeholders: replace them with the real values.

export const PROVINCES = ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape']
export const DISCIPLINES = ['Civil engineering', 'Quantity surveying', 'Construction management', 'Architecture', 'Landscape architecture', 'Property valuation']
export const LEVELS = ['Entry', 'Intermediate', 'Advanced'] // dummy
export const ACTIVITIES = ['Site setting-out', 'Material delivery checks', 'Concrete pour review', 'Reading drawings', 'Safety toolbox talk', 'Quantity take-off', 'Site diary update', 'Shuttering inspection', 'Survey levels', 'Progress meeting notes'] // dummy

const T = '2026-11-01T08:00:00.000Z'

export function makeDb() {
  const users = [
    { id: 1, phone: '0710000001', email: null, full_name: 'Naledi Khumalo', role: 'learner', status: 'active', created_at: T },
    { id: 2, phone: '0710000002', email: null, full_name: 'Pieter Botha', role: 'learner', status: 'active', created_at: T },
    { id: 3, phone: '0710000003', email: null, full_name: 'Zanele Mthembu', role: 'learner', status: 'active', created_at: T },
    { id: 4, phone: '0710000004', email: null, full_name: 'Karabo Sithole', role: 'learner', status: 'active', created_at: T },
    { id: 5, phone: '0720000001', email: null, full_name: 'J. Naidoo', role: 'mentor', status: 'active', created_at: T },
    { id: 6, phone: '0730000001', email: null, full_name: 'Build Co', role: 'contractor', status: 'active', created_at: T },
    { id: 7, phone: '0740000001', email: null, full_name: 'University coordinator', role: 'university', status: 'active', created_at: T },
    { id: 8, phone: '0750000001', email: null, full_name: 'cidb administrator', role: 'cidb_admin', status: 'active', created_at: T },
  ]

  const organisations = [
    { id: 1, name: 'Sample University of Technology', org_type: 'university', province: 'Gauteng' },
    { id: 2, name: 'Build Co', org_type: 'contractor', province: 'Gauteng' },
    { id: 3, name: 'ECSA', org_type: 'professional_body', province: null },
    { id: 4, name: 'SACPCMP', org_type: 'professional_body', province: null },
    { id: 5, name: 'SACQSP', org_type: 'professional_body', province: null },
    { id: 6, name: 'SACAP', org_type: 'professional_body', province: null },
    { id: 7, name: 'SACLAP', org_type: 'professional_body', province: null },
    { id: 8, name: 'SACPVP', org_type: 'professional_body', province: null },
  ]

  const org_members = [{ user_id: 6, org_id: 2 }, { user_id: 7, org_id: 1 }]

  const learner_profiles = [
    { user_id: 1, learner_type: 'wil_student', method: 1, student_number: '21004567', eligibility_status: 'eligible', province: 'Gauteng', discipline: 'Civil engineering' },
    { user_id: 2, learner_type: 'wil_student', method: 1, student_number: '21004890', eligibility_status: 'eligible', province: 'Gauteng', discipline: 'Civil engineering' },
    { user_id: 3, learner_type: 'candidate', method: 4, student_number: null, eligibility_status: 'eligible', province: 'Gauteng', discipline: 'Quantity surveying' },
    { user_id: 4, learner_type: 'apprentice', method: 3, student_number: null, eligibility_status: 'eligible', province: 'Gauteng', discipline: 'Construction management' },
  ]

  const qualifications = [{ id: 1, user_id: 1, title: 'National Diploma: Civil Engineering', level: 'NQF 6', institution: 'Sample University of Technology' }]

  const consents = [
    { id: 1, user_id: 1, org_id: 1, granted: true, granted_at: T, withdrawn_at: null },
    { id: 2, user_id: 1, org_id: 2, granted: true, granted_at: T, withdrawn_at: null },
  ]

  const field = (key, label, type, options) => ({ key, label, type, ...(options ? { options } : {}), required: true })
  const logbook_templates = [
    { id: 1, owner_org_id: 1, name: 'UoT WIL logbook', version: 1, active: true, fields: [field('learning_outcome', 'Learning outcome', 'select', ['Apply safe site practice', 'Interpret drawings', 'Record and report work'])] }, // dummy options
    { id: 2, owner_org_id: 3, name: 'ECSA logbook', version: 1, active: true, fields: [field('competency', 'Competency element', 'text')] },
    { id: 3, owner_org_id: 4, name: 'SACPCMP logbook', version: 1, active: true, fields: [field('competency', 'Competency element', 'text')] },
    { id: 4, owner_org_id: 5, name: 'SACQSP logbook', version: 1, active: true, fields: [field('competency', 'Competency element', 'text')] },
    { id: 5, owner_org_id: 6, name: 'SACAP logbook', version: 1, active: true, fields: [field('competency', 'Competency element', 'text')] },
    { id: 6, owner_org_id: 7, name: 'SACLAP logbook', version: 1, active: true, fields: [field('competency', 'Competency element', 'text')] },
    { id: 7, owner_org_id: 8, name: 'SACPVP logbook', version: 1, active: true, fields: [field('competency', 'Competency element', 'text')] },
  ]

  const projects = [
    { id: 1, contractor_id: 2, name: 'School block, Phase 1', province: 'Gauteng', build_ref: 'BUILD-0001' },
    { id: 2, contractor_id: 2, name: 'Clinic upgrade', province: 'Gauteng', build_ref: 'BUILD-0002' },
    { id: 3, contractor_id: 2, name: 'Road rehabilitation', province: 'Mpumalanga', build_ref: 'BUILD-0003' },
  ]

  const placements = [{ id: 1, learner_id: 1, project_id: 1, started_on: '2026-10-15', ended_on: null }]

  const learner_logbooks = [
    { id: 1, learner_id: 1, template_id: 1, mentor_id: 5, placement_id: 1, created_at: T },
    { id: 2, learner_id: 2, template_id: 1, mentor_id: 5, placement_id: null, created_at: T },
    { id: 3, learner_id: 4, template_id: 2, mentor_id: 5, placement_id: null, created_at: T },
  ]

  const logbook_entries = []
  const entry_reviews = []
  let eid = 1
  let rid = 1
  const addEntry = (logbook_id, day, i, status, comment) => {
    const id = eid++
    const date = `2026-11-${String(day).padStart(2, '0')}`
    const outcome = logbook_id <= 2 ? { learning_outcome: 'Apply safe site practice' } : { competency: 'Element 1' }
    logbook_entries.push({
      id, logbook_id, entry_date: date, activity: ACTIVITIES[i % ACTIVITIES.length], hours: [4, 6, 5, 8][i % 4],
      notes: 'Sample notes for this entry.', template_data: outcome, status,
      submitted_at: `${date}T16:00:00.000Z`, updated_at: `${date}T16:00:00.000Z`,
    })
    if (status === 'signed_off') entry_reviews.push({ id: rid++, entry_id: id, mentor_id: 5, decision: 'accepted', comment: null, decided_at: `${date}T18:00:00.000Z` })
    if (status === 'rejected') entry_reviews.push({ id: rid++, entry_id: id, mentor_id: 5, decision: 'rejected', comment, decided_at: `${date}T18:00:00.000Z` })
  }
  // Naledi: 8 signed off, 1 rejected, 1 pending
  for (let i = 0; i < 8; i++) addEntry(1, 16 + i, i, 'signed_off')
  addEntry(1, 24, 0, 'rejected', 'Hours do not match the site diary. Please check and resubmit.')
  addEntry(1, 25, 2, 'pending')
  // Pieter: 5 signed off, 4 pending
  for (let i = 0; i < 5; i++) addEntry(2, 10 + i, i, 'signed_off')
  for (let i = 0; i < 4; i++) addEntry(2, 16 + i, i + 5, 'pending')

  const vacancies = [
    { id: 1, contractor_id: 2, project_id: 1, title: 'Site engineering trainee', discipline: 'Civil engineering', level: 'Entry', province: 'Gauteng', visibility: 'matching', status: 'open', created_by: 6, created_at: T },
    { id: 2, contractor_id: 2, project_id: null, title: 'Quantity surveying intern', discipline: 'Quantity surveying', level: 'Entry', province: 'Gauteng', visibility: 'matching', status: 'open', created_by: 6, created_at: T },
    { id: 3, contractor_id: 2, project_id: 2, title: 'Site agent trainee', discipline: 'Construction management', level: 'Intermediate', province: 'Gauteng', visibility: 'matching', status: 'open', created_by: 6, created_at: T },
  ]
  const vacancy_interest = [
    { vacancy_id: 1, learner_id: 1, created_at: T }, { vacancy_id: 1, learner_id: 2, created_at: T },
    { vacancy_id: 1, learner_id: 3, created_at: T }, { vacancy_id: 1, learner_id: 4, created_at: T },
    { vacancy_id: 2, learner_id: 1, created_at: T }, { vacancy_id: 2, learner_id: 4, created_at: T },
  ]

  const nominations = [
    { id: 1, university_id: 1, template_id: 1, student_number: '21004567', learner_id: 1, status: 'registered', created_at: T },
    { id: 2, university_id: 1, template_id: 1, student_number: '21004890', learner_id: 2, status: 'registered', created_at: T },
    { id: 3, university_id: 1, template_id: 1, student_number: '21008888', learner_id: null, status: 'invited', created_at: T },
  ]

  return { users, organisations, org_members, learner_profiles, qualifications, consents, logbook_templates, projects, placements, learner_logbooks, logbook_entries, entry_reviews, vacancies, vacancy_interest, nominations }
}
