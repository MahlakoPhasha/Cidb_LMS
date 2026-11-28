import { Routes, Route, Navigate } from 'react-router-dom'
import SignUp from './screens/SignUp.jsx'
import Consent from './screens/Consent.jsx'
import Placement from './screens/Placement.jsx'
import Logbook from './screens/LogBook.jsx'
import AddEntry from './screens/AddEntry.jsx'
import Signoff from './screens/SignOff.jsx'

export default function App() {
  return (
    <div className="phone">
      <Routes>
        <Route path="/" element={<Navigate to="/signup" />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/consent" element={<Consent />} />
        <Route path="/placement" element={<Placement />} />
        <Route path="/logbook" element={<Logbook />} />
        <Route path="/logbook/new" element={<AddEntry />} />
        <Route path="/signoff" element={<Signoff />} />
        <Route path="*" element={<main><h1>Page not built yet</h1></main>} />
      </Routes>
    </div>
  )
}