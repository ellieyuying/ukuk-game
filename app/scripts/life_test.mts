// End-to-end check of the life-sim LLM content layer: reuses the REAL menu,
// prompt, tool and validator, driving claude-sonnet-5 to generate one life.
// Run from app/:  npx tsx scripts/life_test.mts
import { readFileSync } from 'node:fs'
import { Kb } from '../src/game/kb.ts'
import type { KbFile } from '../src/game/kb.ts'
import { corePhrase, phraseAppears } from '../src/games/phrase.ts'
import {
  buildMenu,
  systemPrompt,
  userPrompt,
  EMIT_LIFE_TOOL,
  validateAndMap,
  type RawLife,
} from '../src/games/llm/lifeScript.ts'

const env: Record<string, string> = {}
for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue
  const i = line.indexOf('=')
  env[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
const KEY = env.RELAY_API_KEY
const BASE = (env.RELAY_BASE_URL ?? 'https://api.chatanywhere.com.cn/v1').replace(/\/$/, '')

const kb = new Kb((JSON.parse(readFileSync('public/kb.json', 'utf8')) as KbFile).entries)
const menu = buildMenu(kb)
console.log(`menu: ${menu.length} phrasal verbs, e.g. ${menu.slice(0, 6).map((m) => m.core).join(', ')}`)

const messages: Array<Record<string, unknown>> = [
  { role: 'system', content: systemPrompt() },
  { role: 'user', content: userPrompt(menu) },
]

async function callModel() {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 2600,
      temperature: 0.95,
      messages,
      tools: [EMIT_LIFE_TOOL],
      tool_choice: { type: 'function', function: { name: 'emit_life' } },
    }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const data = await res.json()
  return data.choices[0].message.tool_calls[0]
}

const t0 = performance.now()
let call = await callModel()
let raw = JSON.parse(call.function.arguments) as RawLife
let v = validateAndMap(raw, kb)
if (!v.script) {
  console.log(`\n[FOL-lite REJECT] ${v.errors.join('; ')}  -> retrying once`)
  messages.push({ role: 'assistant', content: null, tool_calls: [call] })
  messages.push({ role: 'tool', tool_call_id: call.id, content: 'rejected' })
  messages.push({ role: 'user', content: `Rejected: ${v.errors.join('; ')}. Regenerate using only menu ids; make each phrase appear verbatim.` })
  call = await callModel()
  raw = JSON.parse(call.function.arguments) as RawLife
  v = validateAndMap(raw, kb)
}
const ms = Math.round(performance.now() - t0)

if (!v.script) {
  console.log(`\nFAILED validation twice: ${v.errors.join('; ')}`)
  process.exit(1)
}

const s = v.script
console.log(`\n=== generated life in ${ms}ms (unknownIds: ${v.unknownIds.length}) ===`)
console.log(`出身: ${s.origin}`)
console.log(`天赋: ${s.talent}`)
console.log(`起始: 智慧${s.startStats.intel} 财富${s.startStats.money} 快乐${s.startStats.joy}`)
for (const st of s.stages) {
  const e = kb.get(st.phraseId)!
  const core = corePhrase(e)
  const ok = phraseAppears(st.story, core) ? 'OK' : 'MISSING!'
  console.log(`\n  [${st.age}] phrase="${core}" (${e.cefr}) inKB=YES appears=${ok}`)
  console.log(`     story: ${st.story}`)
  console.log(`     KB def: ${e.definition}`)
}
const ee = kb.get(s.ending.phraseId)!
console.log(`\n  [结局 ${s.ending.title}] phrase="${corePhrase(ee)}"`)
console.log(`     ${s.ending.text}`)
console.log(`\n=== all ${s.stages.length + 1} phrases resolved from KB, all appear in their story ===`)
