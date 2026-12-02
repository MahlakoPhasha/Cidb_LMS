import { Navigate, Route, Routes } from 'react-router-dom'
import { HOME, useSession } from './session.jsx'
import { Login ,Verify, RegType, RegDetails, RegShare, RegProfile } from './pages/auth.jsx'
import { LearnerLogbook, LearnerTemplate, EntryForm, LearnerVacancies, LearnerVacancy, LearnerProfile } from './pages/learner.jsx'
import { MentorLearners, MentorReview, MentorDecision, MentorDone } from './pages/mentor.jsx'
import { ContractorHome, ContractorPost, ContractorInterest, ContractorLink } from './pages/contractor.jsx'
import { UniversityHome, UniversityStudent, UniversityNominate, UniversityTemplates } from './pages/university.jsx'
import { AdminDashboard, AdminUsers, AdminReport } from './pages/admin.jsx'

function Guard({ role, children }) {
  const { user } = useSession()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />
  return children
}
const G = (role, el) => <Guard role={role}>{el}</Guard>

export default function App() {
  const { user } = useSession()
  return (
    <Routes>
      <Route path="/" element={<Navigate to={user ? HOME[user.role] : '/login'} replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Navigate to="/register/type" replace />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/register/type" element={<RegType />} />
      <Route path="/register/details" element={<RegDetails />} />
      <Route path="/register/share" element={<RegShare />} />
      <Route path="/register/profile" element={G('learner', <RegProfile />)} />

      <Route path="/learner" element={G('learner', <LearnerLogbook />)} />
      <Route path="/learner/template" element={G('learner', <LearnerTemplate />)} />
      <Route path="/learner/entry/new" element={G('learner', <EntryForm />)} />
      <Route path="/learner/entry/:id" element={G('learner', <EntryForm />)} />
      <Route path="/learner/vacancies" element={G('learner', <LearnerVacancies />)} />
      <Route path="/learner/vacancies/:id" element={G('learner', <LearnerVacancy />)} />
      <Route path="/learner/profile" element={G('learner', <LearnerProfile />)} />

      <Route path="/mentor" element={G('mentor', <MentorLearners />)} />
      <Route path="/mentor/learner/:id" element={G('mentor', <MentorReview />)} />
      <Route path="/mentor/entry/:id" element={G('mentor', <MentorDecision />)} />
      <Route path="/mentor/done" element={G('mentor', <MentorDone />)} />

      <Route path="/contractor" element={G('contractor', <ContractorHome />)} />
      <Route path="/contractor/post" element={G('contractor', <ContractorPost />)} />
      <Route path="/contractor/vacancy/:id" element={G('contractor', <ContractorInterest />)} />
      <Route path="/contractor/link" element={G('contractor', <ContractorLink />)} />

      <Route path="/university" element={G('university', <UniversityHome />)} />
      <Route path="/university/student/:id" element={G('university', <UniversityStudent />)} />
      <Route path="/university/nominate" element={G('university', <UniversityNominate />)} />
      <Route path="/university/templates" element={G('university', <UniversityTemplates />)} />

      <Route path="/admin" element={G('cidb_admin', <AdminDashboard />)} />
      <Route path="/admin/users" element={G('cidb_admin', <AdminUsers />)} />
      <Route path="/admin/report" element={G('cidb_admin', <AdminReport />)} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
