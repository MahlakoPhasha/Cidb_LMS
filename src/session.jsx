import { createContext, useContext, useState } from 'react'
import { setUserId } from './api.js'

const Ctx = createContext(null)
export const useSession = () => useContext(Ctx)

export const HOME = { learner: '/learner', mentor: '/mentor', contractor: '/contractor', university: '/university', cidb_admin: '/admin' }

export function SessionProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cidb_user')) } catch { return null }
  })
  const login = (u) => { localStorage.setItem('cidb_user', JSON.stringify(u)); setUserId(u.id); setUser(u) }
  const logout = () => { localStorage.removeItem('cidb_user'); setUserId(null); setUser(null) }
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>
}
