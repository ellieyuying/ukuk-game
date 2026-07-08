import type { KbEntry } from '../game/kb'
import { corePhrase, boldParts } from '../games/phrase'

/**
 * The reveal card. The ONLY place vocab facts appear — always rendered from the
 * KB entry (spelling / pos / CEFR / definition / example). The game engine never
 * supplies any of this; it only says which id to reveal.
 */
export function WordCard({ entry }: { entry: KbEntry }) {
  const core = corePhrase(entry)
  const example = entry.examples[0] ?? ''
  return (
    <div className="wnail">
      <div className="wn-head">
        <span className="wn-phrase">{core}</span>
        <span className="wn-meta">
          <span className="pos">{entry.pos}</span>
          <span className={`cefr level-${entry.cefr}`}>{entry.cefr}</span>
        </span>
      </div>
      <div className="wn-def">{entry.definition}</div>
      {example && (
        <div className="wn-ex">
          “
          {boldParts(example, core).map((p, i) => (p.b ? <b key={i}>{p.t}</b> : <span key={i}>{p.t}</span>))}
          ”
        </div>
      )}
      <div className="wn-src">✓ 已收进「我玩过的」 · 释义取自 EVP · id: {entry.id}</div>
    </div>
  )
}
