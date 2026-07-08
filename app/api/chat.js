// Vercel serverless function — production counterpart of the Vite dev proxy.
// Injects the relay API key server-side and forwards to the LLM endpoint, so the
// key never reaches the browser. Optional password gate via SITE_PASSWORD.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed')

  const SITE = process.env.SITE_PASSWORD
  if (SITE && req.headers['x-site-pass'] !== SITE) {
    return res.status(401).json({ error: 'unauthorized' })
  }

  const KEY = process.env.RELAY_API_KEY
  const BASE = (process.env.RELAY_BASE_URL || 'https://api.chatanywhere.com.cn/v1').replace(/\/$/, '')
  if (!KEY) return res.status(500).json({ error: 'RELAY_API_KEY not set' })

  try {
    const upstream = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(req.body),
    })
    const text = await upstream.text()
    res.status(upstream.status)
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json')
    return res.send(text)
  } catch (e) {
    return res.status(502).json({ error: e instanceof Error ? e.message : String(e) })
  }
}

// LLM calls take ~6–8s; give the function headroom.
export const config = { maxDuration: 30 }
