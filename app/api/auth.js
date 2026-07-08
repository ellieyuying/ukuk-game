// Cheap password check (no LLM). The gate screen calls this to validate the
// entered password. If SITE_PASSWORD is unset (e.g. local dev), the gate is open.
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed')
  const SITE = process.env.SITE_PASSWORD
  if (!SITE) return res.status(200).json({ ok: true }) // no gate configured
  const pass = req.headers['x-site-pass'] || (req.body && req.body.pass)
  if (pass === SITE) return res.status(200).json({ ok: true })
  return res.status(401).json({ ok: false })
}
