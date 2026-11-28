export async function getEntries() {
  const r = await fetch('/api/entries')
  if (!r.ok) throw new Error('Server error')
  return r.json()
}

export async function addEntry(entry) {
  const r = await fetch('/api/entries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  })
  if (!r.ok) throw new Error((await r.json()).error || 'Could not save')
  return r.json()
}
export async function signOff(id, body) {
  const r = await fetch(`/api/entries/${id}/signoff`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error((await r.json()).error || 'Could not save')
  return r.json()
}