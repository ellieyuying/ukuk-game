import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Thin dev-server proxy: injects the relay API key server-side and forwards
 * POST /api/chat -> {RELAY_BASE_URL}/chat/completions.
 *
 * Why: calling the relay directly from the browser would (a) leak the API key
 * into the client bundle and (b) hit CORS. Keeping this in the Vite dev server
 * means the key never leaves the node process, and to the app it is still a
 * "pure frontend + LLM as backend" setup (no separate backend to run).
 *
 * The proxy is deliberately dumb: it forwards the request body as-is (messages,
 * tools, tool_choice, model, stream). All game logic — system prompt, frame
 * schema, FOL-lite validation — lives in the frontend.
 */
function relayApi(env: Record<string, string>): Plugin {
  const KEY = env.RELAY_API_KEY
  const BASE = (env.RELAY_BASE_URL ?? 'https://api.chatanywhere.com.cn/v1').replace(/\/$/, '')
  const SITE = env.SITE_PASSWORD // optional password gate (unset in dev = open)
  return {
    name: 'relay-api',
    configureServer(server) {
      // cheap password check used by the gate screen
      server.middlewares.use('/api/auth', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'Method Not Allowed' }))
          return
        }
        if (!SITE || req.headers['x-site-pass'] === SITE) {
          res.end(JSON.stringify({ ok: true }))
        } else {
          res.statusCode = 401
          res.end(JSON.stringify({ ok: false }))
        }
      })

      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end('Method Not Allowed')
          return
        }
        if (SITE && req.headers['x-site-pass'] !== SITE) {
          res.statusCode = 401
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'unauthorized' }))
          return
        }
        if (!KEY) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'RELAY_API_KEY not set in app/.env' }))
          return
        }
        try {
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const body = Buffer.concat(chunks).toString('utf8')

          const upstream = await fetch(`${BASE}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${KEY}`,
            },
            body,
          })

          res.statusCode = upstream.status
          res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json')

          if (upstream.body) {
            const reader = upstream.body.getReader()
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              res.write(Buffer.from(value))
            }
          }
          res.end()
        } catch (e: unknown) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // load ALL env vars (empty prefix) so non-VITE_ secrets are available here in
  // the node process but are NOT injected into the client bundle.
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), relayApi(env)],
  }
})
