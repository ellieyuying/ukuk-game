// E2E check of life-sim v2 on the Narrative Frame Engine: reuses the REAL
// martianConfig (system prompt), frame tool, FOL-lite validator and phrase-embed
// check, driving claude-sonnet-5 through a full life by auto-picking choices.
// Run from app/:  npx tsx scripts/life_v2_test.mts
import { readFileSync } from 'node:fs'
import { Kb } from '../src/game/kb.ts'
import type { KbFile } from '../src/game/kb.ts'
import type { Frame } from '../src/game/types.ts'
import { EMIT_FRAME_TOOL } from '../src/game/frameTool.ts'
import { validateFrame } from '../src/game/validate.ts'
import { corePhrase, phraseAppears } from '../src/games/phrase.ts'
import { martianConfig } from '../src/games/configs/martian.ts'

const env: Record<string, string> = {}
for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue
  const i = line.indexOf('=')
  env[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
const KEY = env.RELAY_API_KEY
const BASE = (env.RELAY_BASE_URL ?? 'https://api.chatanywhere.com.cn/v1').replace(/\/$/, '')
const kb = new Kb((JSON.parse(readFileSync('public/kb.json', 'utf8')) as KbFile).entries)

const menu = martianConfig
  .buildMenu(kb)
  .map((e) => `${e.id} | ${corePhrase(e)} | ${e.cefr} | ${e.definition}`)
  .join('\n')

const messages: Array<Record<string, unknown>> = [
  { role: 'system', content: martianConfig.systemPrompt },
  {
    role: 'user',
    content: `${martianConfig.openingInstruction}\n\nCurrent state:\n${JSON.stringify(martianConfig.initialState)}\n\nVOCAB MENU (use ids from here only):\n${menu}`,
  },
]

async function callModel() {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 1200,
      temperature: 0.9,
      messages,
      tools: [EMIT_FRAME_TOOL],
      tool_choice: { type: 'function', function: { name: 'emit_frame' } },
    }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return (await res.json()).choices[0].message
}

async function turn(retry = 0): Promise<Frame> {
  const msg = await callModel()
  const call = msg.tool_calls[0]
  const args = JSON.parse(call.function.arguments)
  const v = validateFrame(args, kb.ids())
  const extra: string[] = []
  if (v.ok) {
    const f = args as Frame
    for (const id of f.reveal_vocab_ids) {
      const e = kb.get(id)
      if (e && !phraseAppears(`${f.narration} ${f.scene}`, corePhrase(e))) extra.push(`phrase "${corePhrase(e)}" not embedded`)
    }
  }
  const ok = v.ok && extra.length === 0
  messages.push({ role: 'assistant', content: msg.content ?? null, tool_calls: [call] })
  messages.push({ role: 'tool', tool_call_id: call.id, content: ok ? 'ok' : 'rejected' })
  if (!ok) {
    const errs = [...v.errors, ...extra].join('; ')
    if (retry < 1) {
      messages.push({ role: 'user', content: `REJECTED: ${errs}. Regenerate using only menu ids and embed each phrase verbatim.` })
      return turn(retry + 1)
    }
    throw new Error(`validation failed twice: ${errs}`)
  }
  return args as Frame
}

let frame = await turn()
let step = 0
function showStats(s: Frame['state']) {
  return `智慧${s.intel} 财富${s.money} 快乐${s.joy} 健康${s.health} 机遇${s.luck}`
}

console.log('=== 开窗 ===')
console.log(frame.narration)
console.log(`  stats: ${showStats(frame.state)}  stage=${frame.state.stage}`)
console.log(`  choices: ${frame.buttons.map((b) => b.label).join(' | ')}`)

while (frame.status === 'playing' && step < 10) {
  step++
  const pick = frame.buttons[Math.floor(Math.random() * frame.buttons.length)]
  if (!pick) break
  messages.push({ role: 'user', content: `Player event:\n${JSON.stringify({ action: pick.action, buttonId: pick.id, choice: pick.label })}\n\nCurrent state snapshot:\n${JSON.stringify(frame.state)}\n\nProduce the next frame.` })
  frame = await turn()
  const revealed = frame.reveal_vocab_ids.map((id) => `${corePhrase(kb.get(id)!)} (${kb.get(id)!.cefr})`).join(', ') || '—'
  console.log(`\n=== 阶段 ${frame.state.stage} · 选了「${pick.label}」→ ${frame.status} ===`)
  console.log(frame.narration)
  console.log(`  短语: ${revealed}   stats: ${showStats(frame.state)}`)
  if (frame.buttons.length) console.log(`  choices: ${frame.buttons.map((b) => b.label).join(' | ')}`)
}
console.log(`\n=== 结局 status=${frame.status} (共 ${step} 步) ===`)
