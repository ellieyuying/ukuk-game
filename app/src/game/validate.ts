// FOL-lite: deterministic, per-frame validation that runs BEFORE rendering and
// never calls the LLM. See ukukclaudecodeprompt.md §5.
//
// The core guarantee: the LLM physically cannot touch vocab facts. It may only
// emit KB ids; the frontend renders all vocab text from the KB by id. This
// validator rejects any frame that (a) references an id not in the KB, or
// (b) is structurally malformed. "Displayed text == KB by id" is then enforced
// at render time (the renderer looks up by id and ignores any model-authored
// vocab text).

import type { Frame } from './types'
import { REQUIRED_FRAME_KEYS, ALLOWED_FRAME_KEYS, STATUSES } from './types'

export interface ValidationResult {
  ok: boolean
  errors: string[]
  /** ids the model tried to reveal that are NOT in the KB (the key guardrail hit) */
  unknownIds: string[]
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/**
 * Validate a candidate frame against the KB's valid id set.
 * @param frame  the raw object parsed from the LLM tool call
 * @param validIds  kb.ids()
 */
export function validateFrame(frame: unknown, validIds: Set<string>): ValidationResult {
  const errors: string[] = []
  const unknownIds: string[] = []

  if (!isPlainObject(frame)) {
    return { ok: false, errors: ['frame is not an object'], unknownIds }
  }

  // 1. strict schema: only allowed keys (blocks smuggling a "definitions"/
  //    "answers" field carrying model-authored vocab text); all required present
  for (const k of Object.keys(frame)) {
    if (!ALLOWED_FRAME_KEYS.includes(k)) errors.push(`unexpected key "${k}"`)
  }
  for (const k of REQUIRED_FRAME_KEYS) {
    if (!(k in frame)) errors.push(`missing key "${k}"`)
  }

  const f = frame as Partial<Frame>

  if (typeof f.scene !== 'string') errors.push('scene must be a string')
  if (typeof f.narration !== 'string') errors.push('narration must be a string')

  // 2. status enum
  if (typeof f.status !== 'string' || !(STATUSES as readonly string[]).includes(f.status)) {
    errors.push(`status must be one of ${STATUSES.join(' | ')}`)
  }

  // 3. buttons well-formed
  if (!Array.isArray(f.buttons)) {
    errors.push('buttons must be an array')
  } else {
    const seen = new Set<string>()
    f.buttons.forEach((b, i) => {
      if (!isPlainObject(b)) {
        errors.push(`buttons[${i}] must be an object`)
        return
      }
      for (const key of ['id', 'label', 'action'] as const) {
        if (typeof b[key] !== 'string' || (b[key] as string).length === 0) {
          errors.push(`buttons[${i}].${key} must be a non-empty string`)
        }
      }
      const id = b.id as string
      if (typeof id === 'string') {
        if (seen.has(id)) errors.push(`buttons[${i}].id "${id}" is duplicated`)
        seen.add(id)
      }
    })
    // a playing frame with no buttons is a dead end
    if (f.status === 'playing' && f.buttons.length === 0) {
      errors.push('a "playing" frame must offer at least one button')
    }
  }

  // 4. THE guardrail: every revealed id must exist in the KB
  if (!Array.isArray(f.reveal_vocab_ids)) {
    errors.push('reveal_vocab_ids must be an array')
  } else {
    f.reveal_vocab_ids.forEach((id, i) => {
      if (typeof id !== 'string') {
        errors.push(`reveal_vocab_ids[${i}] must be a string`)
      } else if (!validIds.has(id)) {
        unknownIds.push(id)
      }
    })
    if (unknownIds.length > 0) {
      errors.push(`reveal_vocab_ids not in KB: ${unknownIds.join(', ')}`)
    }
  }

  // 5. state must be a plain object
  if (!isPlainObject(f.state)) {
    errors.push('state must be an object')
  } else if (typeof f.state.challengeId === 'string') {
    // the masked-challenge id is also a KB reference — it must exist AND be
    // among the validated reveal ids
    const cid = f.state.challengeId
    if (!validIds.has(cid)) {
      if (!unknownIds.includes(cid)) unknownIds.push(cid)
      errors.push(`state.challengeId "${cid}" not in KB`)
    } else if (Array.isArray(f.reveal_vocab_ids) && !f.reveal_vocab_ids.includes(cid)) {
      errors.push(`state.challengeId "${cid}" must also appear in reveal_vocab_ids`)
    }
  }

  // 6. optional input spec
  if (f.input !== undefined && f.input !== null) {
    if (!isPlainObject(f.input)) {
      errors.push('input must be an object or null')
    } else {
      for (const key of ['placeholder', 'action'] as const) {
        if (typeof f.input[key] !== 'string' || (f.input[key] as string).length === 0) {
          errors.push(`input.${key} must be a non-empty string`)
        }
      }
    }
  }

  return { ok: errors.length === 0, errors, unknownIds }
}
