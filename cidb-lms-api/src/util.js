import crypto from 'node:crypto'

export const fail = (status, error) => Object.assign(new Error(error), { status })
export const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '')
export const pub = (u) => u && { id: u.id, full_name: u.full_name, role: u.role, status: u.status, phone: u.phone, email: u.email }
export const json = (v, fallback) => {
  if (v == null) return fallback
  if (typeof v !== 'string') return v
  try { return JSON.parse(v) } catch { return fallback }
}

// ---- login tokens: signed, expire after 7 days. No library needed. ----
const SECRET = () => process.env.TOKEN_SECRET || 'dev-secret'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const sig = (s) => crypto.createHmac('sha256', SECRET()).update(s).digest('base64url')
export function signToken(uid) {
  const body = b64({ uid, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600 })
  return `${body}.${sig(body)}`
}
export function readToken(token) {
  const [body, mac] = String(token || '').split('.')
  if (!body || !mac) return null
  const a = Buffer.from(mac), b = Buffer.from(sig(body))
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString())
    return p.exp > Date.now() / 1000 ? p.uid : null
  } catch { return null }
}

// ---- file downloads ----
const csv = (headers, rows) => [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
function pdf(title, lines) {
  const esc = (s) => String(s).replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&')
  const out = [title, '', ...lines].slice(0, 52)
  let content = 'BT /F1 10 Tf 40 800 Td 14 TL\n'
  for (const l of out) content += `(${esc(l).slice(0, 100)}) Tj T*\n`
  content += 'ET'
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let s = '%PDF-1.4\n'
  const offs = []
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(s)); s += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = Buffer.byteLength(s)
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  s += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(s, 'latin1')
}
export const file = (name, format, headers, rows, title) =>
  format === 'pdf'
    ? { __file: { name: `${name}.pdf`, type: 'application/pdf', data: pdf(title, rows.map((r) => headers.map((h) => r[h] ?? '').join(' | '))) } }
    : { __file: { name: `${name}.csv`, type: 'text/csv', data: csv(headers, rows) } }

// ---- dropdown lists (dummy values: replace with the real ones) ----
export const PROVINCES = ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape']
export const DISCIPLINES = ['Civil engineering', 'Quantity surveying', 'Construction management', 'Architecture', 'Landscape architecture', 'Property valuation']
export const LEVELS = ['Entry', 'Intermediate', 'Advanced']
export const ACTIVITIES = ['Site setting-out', 'Material delivery checks', 'Concrete pour review', 'Reading drawings', 'Safety toolbox talk', 'Quantity take-off', 'Site diary update', 'Shuttering inspection', 'Survey levels', 'Progress meeting notes']
