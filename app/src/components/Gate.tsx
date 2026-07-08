import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

/**
 * Simple password gate. Validates against the server (/api/auth), which checks
 * SITE_PASSWORD. If no password is configured (e.g. local dev), the gate opens
 * automatically. The accepted password is kept in sessionStorage and sent with
 * every LLM request (x-site-pass) so the serverless proxy also enforces it.
 */
async function tryAuth(pass: string): Promise<boolean> {
  try {
    const r = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-site-pass': pass },
      body: '{}',
    })
    if (r.ok) {
      sessionStorage.setItem('ukuk_pass', pass)
      return true
    }
  } catch {
    // treat network/endpoint errors as "open" so a static/dev build still runs
    return true
  }
  return false
}

export function Gate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'need' | 'ok'>('checking')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState(false)

  useEffect(() => {
    tryAuth(sessionStorage.getItem('ukuk_pass') ?? '').then((ok) => setState(ok ? 'ok' : 'need'))
  }, [])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr(false)
    const ok = await tryAuth(pass.trim())
    if (ok) setState('ok')
    else setErr(true)
  }

  if (state === 'checking') return <div className="booting">…</div>
  if (state === 'ok') return <>{children}</>

  return (
    <div className="gate">
      <div className="gate-box">
        <div className="gate-logo">ukuk</div>
        <div className="gate-sub">玩着记单词 · 请输入口令进入</div>
        <form onSubmit={onSubmit}>
          <input
            autoFocus
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="口令"
          />
          <button type="submit">进入</button>
        </form>
        {err && <div className="gate-err">口令不对,再试一次~</div>}
      </div>
    </div>
  )
}
