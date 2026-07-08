// The Narrative Frame Engine — a generalized, config-driven revival of the Step-4
// frame loop. ONE engine powers every LLM-live narrative experience (life-sim v2,
// dialogue, martian text, and the "internet windows"): each turn the model emits
// one frame (scene/narration/buttons/input/reveal_vocab_ids/state/status), which
// is FOL-lite validated before rendering, and the real state is passed back every
// turn (no reliance on model memory).

import type { Kb, KbEntry } from '../game/kb'
import type { Frame, GameState } from '../game/types'
import { validateFrame, type ValidationResult } from '../game/validate'
import { callFrame, type ChatMessage } from '../game/llm'
import { corePhrase, phraseAppears } from '../games/phrase'

export interface NarrativeConfig {
  /** the system prompt that defines this narrative game/window */
  systemPrompt: string
  /** starting game state (also the source of truth passed back each turn) */
  initialState: GameState
  /** sample the KB entries offered to the model as the vocab menu */
  buildMenu: (kb: Kb) => KbEntry[]
  /** what the opening frame should do */
  openingInstruction: string
  /** if set, also require every revealed phrase to appear verbatim in the narration */
  requirePhraseInNarration?: boolean
}

export interface StepResult {
  frame: Frame
  validation: ValidationResult
  latencyMs: number
  retries: number
}

function formatMenu(entries: KbEntry[]): string {
  return entries.map((e) => `${e.id} | ${corePhrase(e)} | ${e.cefr} | ${e.definition}`).join('\n')
}

export class NarrativeSession {
  private kb: Kb
  private cfg: NarrativeConfig
  private messages: ChatMessage[] = []
  state: GameState

  constructor(kb: Kb, cfg: NarrativeConfig) {
    this.kb = kb
    this.cfg = cfg
    this.state = { ...cfg.initialState }
  }

  async start(signal?: AbortSignal): Promise<StepResult> {
    const menu = formatMenu(this.cfg.buildMenu(this.kb))
    this.messages.push({ role: 'system', content: this.cfg.systemPrompt })
    this.messages.push({
      role: 'user',
      content: `${this.cfg.openingInstruction}\n\nCurrent state:\n${JSON.stringify(this.state)}\n\nVOCAB MENU (use ids from here only):\n${menu}`,
    })
    return this.turn(0, signal)
  }

  async step(event: Record<string, unknown>, signal?: AbortSignal): Promise<StepResult> {
    this.messages.push({
      role: 'user',
      content: `Player event:\n${JSON.stringify(event)}\n\nCurrent state snapshot (source of truth — do not rely on memory):\n${JSON.stringify(this.state)}\n\nProduce the next frame.`,
    })
    return this.turn(0, signal)
  }

  private async turn(retry: number, signal?: AbortSignal): Promise<StepResult> {
    const t0 = performance.now()
    const { args, assistant, toolCallId } = await callFrame(this.messages, signal)
    const validation = validateFrame(args, this.kb.ids())

    // optional per-game guardrail: the revealed phrase must be embodied in the text
    const extraErrors: string[] = []
    if (validation.ok && this.cfg.requirePhraseInNarration) {
      const f = args as Frame
      const text = `${f.narration} ${f.scene}`
      for (const id of f.reveal_vocab_ids) {
        const e = this.kb.get(id)
        if (e && !phraseAppears(text, corePhrase(e))) {
          extraErrors.push(`phrase "${corePhrase(e)}" (id ${id}) not embedded verbatim in the narration`)
        }
      }
    }
    const ok = validation.ok && extraErrors.length === 0

    this.messages.push(assistant)
    this.messages.push({ role: 'tool', tool_call_id: toolCallId, content: ok ? 'ok' : 'rejected' })

    if (!ok) {
      const errs = [...validation.errors, ...extraErrors].join('; ')
      if (retry < 1) {
        this.messages.push({
          role: 'user',
          content: `Frame REJECTED by validation: ${errs}. Regenerate: use ONLY menu ids, embed each revealed phrase verbatim in the narration, and keep the schema valid.`,
        })
        return this.turn(retry + 1, signal)
      }
      throw new Error(`frame failed validation twice: ${errs}`)
    }

    const frame = args as Frame
    this.state = frame.state
    return { frame, validation, latencyMs: Math.round(performance.now() - t0), retries: retry }
  }
}
