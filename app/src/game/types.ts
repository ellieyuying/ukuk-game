// The frame protocol — the fixed schema every LLM turn must produce, and the
// frontend-owned game state. See ukukclaudecodeprompt.md §3.2.

export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export type Status = 'playing' | 'win' | 'lose'

/** A clickable choice. `action` is a semantic marker the LLM reads back next turn. */
export interface Button {
  id: string
  label: string
  action: string
}

/** Optional free-text input (for production/spelling mechanics — §4 retrieval). */
export interface InputSpec {
  placeholder: string
  /** action marker sent back with the typed text next turn */
  action: string
}

/**
 * The real, frontend-owned game state. It is the source of truth and is sent
 * back to the LLM every turn (state passing, §3.1) so the model never has to
 * "remember" anything. Games may add arbitrary fields; these are the common ones.
 */
export interface GameState {
  score?: number
  round?: number
  maxRounds?: number
  correct?: number
  mechanic?: string
  targetLevel?: Cefr
  [k: string]: unknown
}

/** One rendered frame returned by the LLM via forced tool call. */
export interface Frame {
  /** one-line description of the current screen/layout */
  scene: string
  /** plain narration text (theme-free-form, may stream) */
  narration: string
  /** the choices to render */
  buttons: Button[]
  /** KB ids ONLY — the frontend renders word/pos/cefr/definition/examples from these */
  reveal_vocab_ids: string[]
  /** updated game state snapshot */
  state: GameState
  status: Status
  /** optional text input for production mechanics; omit/null for button-only frames */
  input?: InputSpec | null
}

export const REQUIRED_FRAME_KEYS = ['scene', 'narration', 'buttons', 'reveal_vocab_ids', 'state', 'status'] as const
export const OPTIONAL_FRAME_KEYS = ['input'] as const
export const ALLOWED_FRAME_KEYS: readonly string[] = [...REQUIRED_FRAME_KEYS, ...OPTIONAL_FRAME_KEYS]
export const STATUSES: readonly Status[] = ['playing', 'win', 'lose']
export const CEFR_LEVELS: readonly Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
