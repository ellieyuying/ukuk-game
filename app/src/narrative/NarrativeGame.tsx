import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Kb } from '../game/kb'
import type { GameState } from '../game/types'
import { NarrativeSession, type NarrativeConfig, type StepResult } from './engine'
import { WordCard } from '../components/WordCard'

/**
 * Reusable renderer for any narrative-frame game/window. Runs a NarrativeSession,
 * renders the current frame (scene / narration / revealed KB cards / choice
 * buttons / text input), and loops on player events. Every vocab card is rendered
 * from the KB by id via WordCard.
 *
 * `config` MUST be a stable (module-level) object, or the loop will restart.
 */
export function NarrativeGame({
  kb,
  config,
  loadingText = '……',
  renderState,
}: {
  kb: Kb
  config: NarrativeConfig
  loadingText?: string
  renderState?: (s: GameState) => ReactNode
}) {
  const sessionRef = useRef<NarrativeSession | null>(null)
  const [result, setResult] = useState<StepResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [answer, setAnswer] = useState('')
  const [learned, setLearned] = useState<string[]>([])

  const run = useCallback(async (fn: () => Promise<StepResult>) => {
    setLoading(true)
    setError(null)
    try {
      const r = await fn()
      setResult(r)
      setAnswer('')
      setLearned((prev) => {
        const s = new Set(prev)
        r.frame.reveal_vocab_ids.forEach((id) => s.add(id))
        return [...s]
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  const start = useCallback(() => {
    const s = new NarrativeSession(kb, config)
    sessionRef.current = s
    setResult(null)
    setLearned([])
    void run(() => s.start())
  }, [kb, config, run])

  useEffect(() => {
    if (!sessionRef.current) start()
  }, [start])

  const frame = result?.frame
  const state = frame?.state ?? {}
  const status = frame?.status ?? 'playing'

  function onButton(action: string, id: string, label: string) {
    const s = sessionRef.current
    if (!s || loading) return
    void run(() => s.step({ action, buttonId: id, choice: label }))
  }
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const s = sessionRef.current
    if (!s || loading || !frame?.input) return
    const t = answer.trim()
    if (!t) return
    void run(() => s.step({ action: frame.input!.action, text: t }))
  }

  return (
    <div className="narr">
      {renderState && frame && renderState(state)}

      {loading && !frame && <div className="wnarr life-loading">{loadingText}</div>}

      {frame && (
        <>
          {frame.scene && <p className="scene2">{frame.scene}</p>}
          <p className="wnarr">{frame.narration}</p>

          {frame.reveal_vocab_ids.map((id) => {
            const e = kb.get(id)
            return e ? <WordCard key={id} entry={e} /> : null
          })}

          {status === 'playing' && frame.input && (
            <form className="answer2" onSubmit={onSubmit}>
              <input
                autoFocus
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder={frame.input.placeholder}
                disabled={loading}
              />
              <button className="gb" disabled={loading || !answer.trim()}>
                确定
              </button>
            </form>
          )}

          {status === 'playing' && frame.buttons.length > 0 && (
            <div className="choices">
              {frame.buttons.map((b) => (
                <button key={b.id} className="choice2" onClick={() => onButton(b.action, b.id, b.label)} disabled={loading}>
                  {b.label}
                </button>
              ))}
            </div>
          )}

          {status !== 'playing' && (
            <div className="life-ctrls">
              <button className="gb b2" onClick={start}>
                ↺ 再来一局
              </button>
            </div>
          )}
        </>
      )}

      {loading && frame && <div className="loading2">· · ·</div>}
      {error && (
        <div className="error">
          出错: {error}
          <button className="gb" style={{ marginLeft: 10 }} onClick={start}>
            重开
          </button>
        </div>
      )}

      {learned.length > 0 && <div className="learned">本局学到 {learned.length} 个短语</div>}
      <p className="life-note">短语的释义 / 例句 / 等级取自 EVP 语料库</p>
    </div>
  )
}
