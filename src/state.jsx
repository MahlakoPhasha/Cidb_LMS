import { createContext, useContext, useState } from 'react'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const [user, setUser] = useState({ contact: '', type: 'wil', studentNo: '' })
  const [consent, setConsent] = useState({ cidb: true, tut: true, bnl: false })
  const [placement, setPlacement] = useState({
    contractor: 'Sample Build (Pty) Ltd',
    contract: 'Sample School Upgrade, Tshwane',
    supervisor: 'Ms N. Sample (Site supervisor)',
    start: '2026-11-23',
  })
  return (
    <Ctx.Provider value={{ user, setUser, consent, setConsent, placement, setPlacement }}>
      {children}
    </Ctx.Provider>
  )
}