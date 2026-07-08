import { useEffect, useRef, useState } from 'react'
import type { GameDef } from '../games/types'
import type { Kb } from '../game/kb'
import { WordCard } from './WordCard'

/**
 * Hosts one game. For imperative engines it provides a DOM node and a `trigger`
 * that maps game-moment keys → EVP phrase ids (via GameDef.events); each newly
 * triggered phrase is collected into a growing "本局收集" card stack. For
 * React-component (LLM) games it just renders the component.
 */
export function GameHost({ game, kb, onBack }: { game: GameDef; kb: Kb; onBack: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [collected, setCollected] = useState<string[]>([])
  const Component = game.Component

  useEffect(() => {
    if (Component) return // React-component games manage themselves
    const root = boxRef.current
    if (!root || !game.mount) return
    setCollected([])
    const events = game.events ?? {}
    const trigger = (key: string) => {
      const id = events[key]
      if (!id || !kb.has(id)) return
      setCollected((prev) => (prev.includes(id) ? prev : [...prev, id]))
    }
    root.innerHTML = ''
    const cleanup = game.mount(root, { trigger })
    return () => {
      if (typeof cleanup === 'function') cleanup()
      root.innerHTML = ''
    }
  }, [game, kb, Component])

  return (
    <div className="play">
      <div className="pbar">
        <a className="back" onClick={onBack}>
          ← 返回首页
        </a>
        <span className="ptitle">
          {game.icon} {game.name}
        </span>
        <span className="teach2">· {game.category}</span>
        <span className="sp" />
        <span className="fk">☆ 收藏</span>
        <span className="fk">⛶ 全屏</span>
      </div>
      <div className="parea">
        <div className="stage-row">
          <div className="gamebox">
            <div className="gbtitle">
              {game.icon} {game.name}
            </div>
            <div className="gbbody">{Component ? <Component kb={kb} /> : <div ref={boxRef} />}</div>
          </div>

          {!Component && (
            <aside className="collected-box">
              <div className="collected-h">🎁 本局收集 · {collected.length} 词</div>
              {collected.length === 0 ? (
                <div className="collected-empty">触发游戏里的“时刻”,短语会一张张出现在这里~</div>
              ) : (
                <div className="collected-cards">
                  {collected.map((id) => {
                    const e = kb.get(id)
                    return e ? <WordCard key={id} entry={e} /> : null
                  })}
                </div>
              )}
            </aside>
          )}
        </div>
      </div>

      <p className="tagline">{game.tagline}</p>
    </div>
  )
}
