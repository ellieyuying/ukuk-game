// The game engine: one GameSession per game (its own message history + state).
// It calls the model, runs FOL-lite before accepting a frame, retries once with
// the errors fed back, and treats the model's returned `state` as the next
// snapshot (state passing). Answer correctness is decided HERE, deterministically.

import type { Cefr, Frame, GameState } from './types'
import type { Kb, KbEntry } from './kb'
import type { GameConfig } from './prompts'
import { buildSystemPrompt, buildOpeningUser, buildStepUser, formatMenu } from './prompts'
import { callFrame, type ChatMessage } from './llm'
import { validateFrame, type ValidationResult } from './validate'

export type { GameConfig } from './prompts'

export interface StepResult {
  frame: Frame
  validation: ValidationResult
  latencyMs: number
  retries: number
}

export interface Evidence {
  round: number
  challengeId: string
  answer: string
  correct: boolean
  hintsUsed: number
  latencyMs: number
}

/** normalize for spelling comparison: lowercase, trim, collapse inner spaces */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** deterministic answer check — the frontend owns this, the model never sees the answer */
export function checkSpelling(kb: Kb, challengeId: string, text: string): boolean {
  const e = kb.get(challengeId)
  if (!e) return false
  return norm(text) === norm(e.word)
}

/** a word we can reasonably ask the player to spell: single alphabetic token */
function isSpellable(e: KbEntry): boolean {
  return /^[a-zA-Z][a-zA-Z'-]*$/.test(e.word)
}

export class GameSession {
  private messages: ChatMessage[] = []
  private kb: Kb
  readonly cfg: GameConfig
  state: GameState
  readonly evidence: Evidence[] = []

  constructor(kb: Kb, cfg: GameConfig) {
    this.kb = kb
    this.cfg = cfg
    this.state = {
      score: 0,
      round: 1,
      maxRounds: cfg.maxRounds,
      mechanic: cfg.mechanic,
      targetLevel: cfg.targetLevels[0] as Cefr,
      hintsUsed: 0,
    }
  }

  /** opening turn: seed system prompt + vocab menu, produce round-1 frame */
  async start(signal?: AbortSignal): Promise<StepResult> {
    const menuEntries = this.kb
      .sample({
        count: 40,
        levels: this.cfg.targetLevels as Cefr[],
        pos: ['noun', 'verb', 'adjective', 'adverb'],
      })
      .filter(isSpellable)
      .slice(0, 24)

    this.messages.push({ role: 'system', content: buildSystemPrompt(this.cfg) })
    this.messages.push({ role: 'user', content: buildOpeningUser(formatMenu(menuEntries), this.state) })
    return this.turn(0, signal)
  }

  /** a player action (button click or a submitted answer) */
  async step(event: Record<string, unknown>, signal?: AbortSignal): Promise<StepResult> {
    // record evidence when this event is an answer
    if (event.action === 'answer' && typeof this.state.challengeId === 'string') {
      this.evidence.push({
        round: Number(this.state.round ?? 0),
        challengeId: this.state.challengeId,
        answer: String(event.text ?? ''),
        correct: Boolean(event.correct),
        hintsUsed: Number(this.state.hintsUsed ?? 0),
        latencyMs: 0, // filled by turn()
      })
    }
    this.messages.push({ role: 'user', content: buildStepUser(event, this.state) })
    return this.turn(0, signal)
  }

  private async turn(retry: number, signal?: AbortSignal): Promise<StepResult> {
    const t0 = performance.now()
    const { args, assistant, toolCallId } = await callFrame(this.messages, signal)
    const validation = validateFrame(args, this.kb.ids())

    this.messages.push(assistant)
    this.messages.push({ role: 'tool', tool_call_id: toolCallId, content: validation.ok ? 'ok' : 'rejected' })

    if (!validation.ok) {
      if (retry < 1) {
        this.messages.push({
          role: 'user',
          content:
            `That frame was REJECTED by the FOL-lite validator: ${validation.errors.join('; ')}. ` +
            `Regenerate a corrected frame. Use ONLY ids from the vocab menu; put no vocab text in scene/narration/buttons.`,
        })
        return this.turn(retry + 1, signal)
      }
      throw new Error(`frame failed validation twice: ${validation.errors.join('; ')}`)
    }

    const frame = args as Frame
    const latencyMs = Math.round(performance.now() - t0)

    // adopt the model's updated state as the new source-of-truth snapshot
    this.state = frame.state
    if (this.evidence.length > 0 && this.evidence[this.evidence.length - 1].latencyMs === 0) {
      this.evidence[this.evidence.length - 1].latencyMs = latencyMs
    }

    return { frame, validation, latencyMs, retries: retry }
  }
}
