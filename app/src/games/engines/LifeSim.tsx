import { useCallback, useEffect, useState } from 'react'
import type { Kb } from '../../game/kb'
import { corePhrase, boldParts } from '../phrase'
import { generateLife, type LifeScript, type LifeResult, type Stats } from '../llm/lifeScript'
import { WordCard } from '../../components/WordCard'

function StatsBar({ s }: { s: Stats }) {
  return (
    <div className="lstat">
      🧠 智慧 {s.intel}　💰 财富 {s.money}　😊 快乐 {s.joy}
    </div>
  )
}

function Story({ kb, phraseId, text }: { kb: Kb; phraseId: string; text: string }) {
  const entry = kb.get(phraseId)
  const core = entry ? corePhrase(entry) : ''
  return (
    <p className="wnarr">
      {boldParts(text, core).map((p, i) => (p.b ? <b key={i}>{p.t}</b> : <span key={i}>{p.t}</span>))}
    </p>
  )
}

export function LifeSim({ kb }: { kb: Kb }) {
  const [result, setResult] = useState<LifeResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // idx: -1 = origin screen; 0..n-1 = stages revealed so far; n = ending
  const [idx, setIdx] = useState(-1)
  const [stats, setStats] = useState<Stats | null>(null)

  const gen = useCallback(async () => {
    setLoading(true)
    setError(null)
    setResult(null)
    setIdx(-1)
    setStats(null)
    try {
      const r = await generateLife(kb)
      setResult(r)
      setStats(r.script.startStats)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [kb])

  useEffect(() => {
    void gen()
  }, [gen])

  const script: LifeScript | null = result?.script ?? null

  function applyDelta(d: Stats) {
    setStats((s) => (s ? { intel: s.intel + d.intel, money: s.money + d.money, joy: s.joy + d.joy } : s))
  }

  function advance() {
    if (!script) return
    const next = idx + 1
    if (next < script.stages.length) applyDelta(script.stages[next].delta)
    setIdx(next)
  }

  if (loading || !script || !stats) {
    return (
      <div>
        {error ? (
          <div className="error">
            出错: {error}
            <button className="gb" style={{ marginLeft: 10 }} onClick={() => void gen()}>
              重试
            </button>
          </div>
        ) : (
          <div className="wnarr life-loading">🎲 投胎中…Claude 正在为你写一段人生（约 10 秒）</div>
        )}
      </div>
    )
  }

  const atEnding = idx >= script.stages.length
  const shownStages = script.stages.slice(0, Math.max(0, atEnding ? script.stages.length : idx + 1))

  return (
    <div className="life">
      <div className="life-log">
        <p className="wnarr">
          <b>出身：</b>
          {script.origin}
        </p>
        <p className="wnarr">
          <b>天赋：</b>
          {script.talent}
        </p>

        {idx === -1 ? (
          <StatsBar s={stats} />
        ) : (
          shownStages.map((st, i) => {
            const entry = kb.get(st.phraseId)
            return (
              <div key={i} className="life-stage">
                <div className="stage-age">{st.age}</div>
                <Story kb={kb} phraseId={st.phraseId} text={st.story} />
                {entry && <WordCard entry={entry} />}
              </div>
            )
          })
        )}

        {atEnding && (
          <div className="life-ending">
            <p className="wnarr">
              <b>【结局 · {script.ending.title}】</b>
            </p>
            <Story kb={kb} phraseId={script.ending.phraseId} text={script.ending.text} />
            {kb.get(script.ending.phraseId) && <WordCard entry={kb.get(script.ending.phraseId)!} />}
            <div className="lstat" style={{ marginTop: 8 }}>
              这一生你顺手学会了 {script.stages.length + 1} 个短语
            </div>
          </div>
        )}
      </div>

      {!atEnding && <StatsBar s={stats} />}

      <div className="life-ctrls">
        {idx === -1 && (
          <button className="gb" onClick={advance}>
            开始这一生 ▶
          </button>
        )}
        {idx >= 0 && idx < script.stages.length - 1 && (
          <button className="gb" onClick={advance}>
            再过些年 ▶
          </button>
        )}
        {idx === script.stages.length - 1 && (
          <button className="gb b2" onClick={() => setIdx(script.stages.length)}>
            走到人生尽头 ⚑
          </button>
        )}
        {atEnding && (
          <button className="gb b2" onClick={() => void gen()}>
            ↺ 换个开局,再重开一次
          </button>
        )}
      </div>

      <p className="life-note">剧情由 Claude 现编 · 短语的释义/例句/等级按 id 取自 EVP{result && result.retries > 0 ? ` · 校验重生成 ${result.retries} 次` : ''}</p>
    </div>
  )
}
