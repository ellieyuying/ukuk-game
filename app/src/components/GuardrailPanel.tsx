import type { ValidationResult } from '../game/validate'
import type { Evidence } from '../game/session'

/**
 * Makes the guardrail visible (§6): shows the last FOL-lite result (and any
 * rejected/hallucinated ids) plus the per-answer evidence log {correct, hints, latency}.
 */
export function GuardrailPanel({
  validation,
  retries,
  evidence,
}: {
  validation: ValidationResult | null
  retries: number
  evidence: Evidence[]
}) {
  return (
    <aside className="guardrail">
      <h2>护栏 · FOL-lite</h2>

      {validation && (
        <div className={`fol ${validation.ok ? 'fol-ok' : 'fol-bad'}`}>
          <div className="fol-status">
            {validation.ok ? '✓ 本帧通过' : '✗ 本帧被拦'}
            {retries > 0 && <span className="fol-retry"> (重生成 {retries} 次)</span>}
          </div>
          {validation.unknownIds.length > 0 && (
            <div className="fol-unknown">KB 外 id：{validation.unknownIds.join(', ')}</div>
          )}
          {!validation.ok && <div className="fol-errors">{validation.errors.join('；')}</div>}
        </div>
      )}

      <h3>证据日志</h3>
      {evidence.length === 0 ? (
        <p className="muted">还没有作答记录</p>
      ) : (
        <table className="evidence">
          <thead>
            <tr>
              <th>轮</th>
              <th>答案</th>
              <th>对</th>
              <th>提示</th>
              <th>延迟</th>
            </tr>
          </thead>
          <tbody>
            {evidence.map((e, i) => (
              <tr key={i}>
                <td>{e.round}</td>
                <td className="ev-answer">{e.answer || '—'}</td>
                <td>{e.correct ? '✓' : '✗'}</td>
                <td>{e.hintsUsed}</td>
                <td>{e.latencyMs}ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="note">词卡的拼写 / 释义 / 例句 / 等级全部按 id 来自 EVP,模型只能给 id。</p>
    </aside>
  )
}
