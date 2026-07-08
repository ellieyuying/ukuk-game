import type { KbEntry } from '../game/kb'

/** Replace occurrences of the answer word inside a string with blanks. */
function maskWord(text: string, word: string): string {
  if (!word) return text
  const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
  return text.replace(re, '▁▁▁')
}

/**
 * Renders a vocab entry straight from the KB — the ONLY place vocab facts are
 * shown, always by id. In `masked` mode the target word is hidden (a spelling
 * challenge); otherwise the full card is shown.
 */
export function VocabCard({ entry, masked }: { entry: KbEntry; masked: boolean }) {
  const letters = entry.word.replace(/[^a-zA-Z]/g, '').length

  return (
    <div className={`card ${masked ? 'card-masked' : 'card-full'}`}>
      <div className="card-head">
        {masked ? (
          <span className="card-blanks" aria-label={`${letters} letters`}>
            {Array.from({ length: letters }).map((_, i) => (
              <span key={i} className="blank">
                ▁
              </span>
            ))}
            <span className="letter-count">{letters} letters</span>
          </span>
        ) : (
          <span className="card-word">{entry.word}</span>
        )}
        <span className="card-meta">
          <span className="pos">{entry.pos}</span>
          <span className={`level level-${entry.cefr}`}>{entry.cefr}</span>
        </span>
      </div>

      <div className="card-def">{masked ? maskWord(entry.definition, entry.word) : entry.definition}</div>

      {!masked && entry.examples.length > 0 && (
        <ul className="card-ex">
          {entry.examples.slice(0, 2).map((ex, i) => (
            <li key={i}>{ex}</li>
          ))}
        </ul>
      )}

      <div className="card-src">EVP · id: {entry.id}</div>
    </div>
  )
}
