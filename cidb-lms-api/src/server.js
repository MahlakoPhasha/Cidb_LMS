// cidb LMS API. Same routes and response shapes as the mock API, backed by MariaDB.
import http from 'node:http'
import { routes } from './routes.js'
import { one } from './db.js'
import { fail, pub, readToken } from './util.js'

const PORT = Number(process.env.PORT || 3001)
const ORIGIN = process.env.CORS_ORIGIN || '*'

const send = (res, status, data, extra = {}) => {
  res.writeHead(status, { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-User-Id', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Expose-Headers': 'Content-Disposition', Vary: 'Origin', ...extra })
  res.end(data)
}

async function currentUser(req) {
  const bearer = /^Bearer (.+)$/i.exec(req.headers.authorization || '')
  let id = bearer ? readToken(bearer[1]) : null
  if (!id && process.env.ALLOW_DEMO_HEADER === 'true') id = Number(req.headers['x-user-id']) || null
  if (!id) return null
  const u = await one('SELECT * FROM users WHERE id = ?', [id])
  return u && u.status !== 'disabled' ? u : null
}

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, '')
  const url = new URL(req.url, 'http://x')
  const r = routes.find((x) => x.method === req.method && x.re.test(url.pathname))
  try {
    if (!r) throw fail(404, 'No such route.')
    let raw = ''
    for await (const c of req) { raw += c; if (raw.length > 1e6) throw fail(413, 'Request too large.') }
    let body = {}
    if (raw) { try { body = JSON.parse(raw) } catch { throw fail(400, 'The request body is not valid JSON.') } }
    const user = r.roles ? await currentUser(req) : null
    if (r.roles) {
      if (!user) throw fail(401, 'Please sign in.')
      if (r.roles.length && !r.roles.includes(user.role)) throw fail(403, 'You cannot do that with this account.')
    }
    const m = url.pathname.match(r.re)
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
    const out = await r.handler({ params, query: Object.fromEntries(url.searchParams), body, user })
    if (out && out.__file) return send(res, 200, out.__file.data, { 'Content-Type': out.__file.type, 'Content-Disposition': `attachment; filename="${out.__file.name}"` })
    send(res, 200, JSON.stringify(out ?? null), { 'Content-Type': 'application/json' })
  } catch (e) {
    const status = e.status || (e.code === 'ER_DUP_ENTRY' ? 409 : 500)
    const message = e.status ? e.message : e.code === 'ER_DUP_ENTRY' ? 'That already exists.' : 'Something went wrong on the server.'
    send(res, status, JSON.stringify({ error: message }), { 'Content-Type': 'application/json' })
    if (status === 500) console.error(e)
  }
}).listen(PORT, () => console.log(`cidb LMS API on http://localhost:${PORT}`))

export { pub }
