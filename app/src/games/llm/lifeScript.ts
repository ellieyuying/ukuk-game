// LLM content layer for 人生重开模拟器. Claude generates ONE complete, coherent
// life in a single structured call: a random origin + talent, 5–6 life stages
// each embodying an English phrasal verb (chosen from a KB menu), stat deltas,
// and an ending. The frontend plays it out and reveals each phrase's EVP card.
//
// Guardrail: Claude may only use phrase ids from the menu (all in the KB), and
// each stage's English phrase must actually appear in its story. Vocab FACTS
// (definition/example/level) are never taken from Claude — the card renders them
// from the KB by id. Claude writes the *story*; the KB owns the *knowledge*.

import type { Kb } from '../../game/kb'
import { corePhrase, phraseAppears, isCleanPhrase } from '../phrase'
import { parseToolArgs } from '../../game/parseToolArgs'

export interface Stats {
  intel: number
  money: number
  joy: number
}
export interface LifeStage {
  age: string
  phraseId: string
  story: string
  delta: Stats
}
export interface LifeScript {
  origin: string
  talent: string
  startStats: Stats
  stages: LifeStage[]
  ending: { phraseId: string; title: string; text: string }
}

export interface LifeResult {
  script: LifeScript
  unknownIds: string[]
  retries: number
}

const MODEL = 'claude-sonnet-5'

const STATS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    intel: { type: 'integer' },
    money: { type: 'integer' },
    joy: { type: 'integer' },
  },
  required: ['intel', 'money', 'joy'],
}

const EMIT_LIFE_TOOL = {
  type: 'function' as const,
  function: {
    name: 'emit_life',
    description: 'Emit one complete generated life for the 人生重开模拟器.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        origin: { type: 'string', description: 'Chinese: where/how you were born' },
        talent: { type: 'string', description: 'Chinese: a random talent 天赋【…】' },
        start_stats: STATS_SCHEMA,
        stages: {
          type: 'array',
          minItems: 5,
          maxItems: 6,
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              age: { type: 'string', description: 'e.g. "8岁"' },
              phrase_id: { type: 'string', description: 'an id from the MENU only' },
              story: {
                type: 'string',
                description:
                  'Chinese 1–2 sentence life event that naturally embeds the English phrase VERBATIM (base form).',
              },
              delta: STATS_SCHEMA,
            },
            required: ['age', 'phrase_id', 'story', 'delta'],
          },
        },
        ending: {
          type: 'object',
          additionalProperties: false,
          properties: {
            phrase_id: { type: 'string' },
            title: { type: 'string', description: 'e.g. "😊 平凡而快乐"' },
            text: { type: 'string', description: 'Chinese ending that embeds its English phrase verbatim' },
          },
          required: ['phrase_id', 'title', 'text'],
        },
      },
      required: ['origin', 'talent', 'start_stats', 'stages', 'ending'],
    },
  },
}

export interface MenuItem {
  id: string
  core: string
  cefr: string
  def: string
}

export function buildMenu(kb: Kb): MenuItem[] {
  const seen = new Set<string>()
  const out: MenuItem[] = []
  for (const e of kb.sample({ count: 200, pos: ['phrasal verb'] })) {
    const core = corePhrase(e)
    if (!isCleanPhrase(core) || seen.has(core)) continue // clean, spoken, de-duped
    seen.add(core)
    out.push({ id: e.id, core, cefr: e.cefr, def: e.definition })
    if (out.length >= 24) break
  }
  return out
}

export { EMIT_LIFE_TOOL }

export function systemPrompt(): string {
  return `You are the content engine for a Chinese "人生重开模拟器" (life-restart simulator) that quietly teaches English phrasal verbs. Generate ONE complete, coherent, emotionally-arced life via the emit_life tool — that call is your only output.

You are given a MENU of English phrasal verbs: "id | phrase | CEFR | definition". Rules:
- Choose 5–6 phrases from the menu, one per life stage, in a sensible life order (childhood → old age).
- Write each stage as a SHORT Chinese narrative (1–2 sentences) that naturally embeds the English phrase, written in English, VERBATIM in its base form (e.g. write "grow up", "settle down"), consistent with the phrase's given definition. The English phrase must literally appear in that stage's story.
- Also invent a vivid random 出身 (origin) and 天赋 (talent), starting stats (intel/money/joy, each 0–5), and per-stage stat deltas (small integers, may be negative), and an ending whose title reflects the strongest stat and whose text embeds one final menu phrase.
- Only use phrase_ids from the menu. NEVER translate or define the phrases or state their CEFR level — the app shows their meaning from a dictionary. You only tell the story.
Make each playthrough feel different and human.`
}

export function userPrompt(menu: MenuItem[]): string {
  const lines = menu.map((m) => `${m.id} | ${m.core} | ${m.cefr} | ${m.def}`).join('\n')
  return `Generate a fresh life now.\n\nMENU (use phrase_ids from here only):\n${lines}`
}

export interface RawLife {
  origin: string
  talent: string
  start_stats: Stats
  stages: Array<{ age: string; phrase_id: string; story: string; delta: Stats }>
  ending: { phrase_id: string; title: string; text: string }
}

export function validateAndMap(raw: RawLife, kb: Kb): { script?: LifeScript; errors: string[]; unknownIds: string[] } {
  const errors: string[] = []
  const unknownIds: string[] = []

  const checkPhrase = (id: string, text: string, where: string) => {
    const e = kb.get(id)
    if (!e) {
      unknownIds.push(id)
      errors.push(`${where}: phrase_id "${id}" not in KB`)
      return
    }
    if (!phraseAppears(text, corePhrase(e))) {
      errors.push(`${where}: story does not contain the phrase "${corePhrase(e)}"`)
    }
  }

  if (!Array.isArray(raw.stages) || raw.stages.length < 4) errors.push('need at least 4 stages')
  raw.stages?.forEach((s, i) => checkPhrase(s.phrase_id, s.story, `stage ${i}`))
  checkPhrase(raw.ending?.phrase_id, raw.ending?.text, 'ending')

  if (errors.length > 0) return { errors, unknownIds }

  return {
    errors,
    unknownIds,
    script: {
      origin: raw.origin,
      talent: raw.talent,
      startStats: raw.start_stats,
      stages: raw.stages.map((s) => ({ age: s.age, phraseId: s.phrase_id, story: s.story, delta: s.delta })),
      ending: { phraseId: raw.ending.phrase_id, title: raw.ending.title, text: raw.ending.text },
    },
  }
}

export async function generateLife(kb: Kb, signal?: AbortSignal): Promise<LifeResult> {
  const menu = buildMenu(kb)
  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemPrompt() },
    { role: 'user', content: userPrompt(menu) },
  ]

  for (let attempt = 0; attempt <= 1; attempt++) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2600,
        temperature: 0.95,
        messages,
        tools: [EMIT_LIFE_TOOL],
        tool_choice: { type: 'function', function: { name: 'emit_life' } },
      }),
    })
    if (!res.ok) throw new Error(`life request failed (${res.status}): ${(await res.text()).slice(0, 200)}`)

    const data = await res.json()
    const msg = data?.choices?.[0]?.message
    const call = msg?.tool_calls?.[0]
    if (!call) throw new Error('life: no tool call returned')

    let raw: RawLife
    try {
      raw = parseToolArgs(call.function.arguments) as RawLife
    } catch {
      throw new Error('life: unparseable tool arguments')
    }

    const { script, errors, unknownIds } = validateAndMap(raw, kb)
    if (script) return { script, unknownIds, retries: attempt }

    if (attempt === 0) {
      messages.push({ role: 'assistant', content: msg.content ?? null, tool_calls: [call] })
      messages.push({ role: 'tool', tool_call_id: call.id, content: 'rejected' })
      messages.push({
        role: 'user',
        content: `Rejected by validation: ${errors.join('; ')}. Regenerate: use ONLY menu phrase_ids and make each English phrase appear verbatim in its story.`,
      })
      continue
    }
    throw new Error(`life failed validation twice: ${errors.join('; ')}`)
  }
  throw new Error('life: unreachable')
}
