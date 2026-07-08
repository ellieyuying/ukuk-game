// End-to-end check of the live loop's "brain": reuses the real prompts, frame
// tool, FOL-lite validator, KB and deterministic answer check, driving a full
// game against claude-sonnet-5 (opening -> wrong answer -> correct answers -> win).
// Run from app/:  npx tsx scripts/loop_test.mts
import { readFileSync } from 'node:fs'
import { Kb } from '../src/game/kb.ts'
import type { KbFile } from '../src/game/kb.ts'
import { buildSystemPrompt, buildOpeningUser, buildStepUser, formatMenu, type GameConfig } from '../src/game/prompts.ts'
import { EMIT_FRAME_TOOL } from '../src/game/frameTool.ts'
import { validateFrame } from '../src/game/validate.ts'
import { checkSpelling } from '../src/game/session.ts'
import type { Cefr, Frame, GameState } from '../src/game/types.ts'

// --- load .env + KB ---
const env: Record<string, string> = {}
for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue
  const i = line.indexOf('=')
  env[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
const KEY = env.RELAY_API_KEY
const BASE = (env.RELAY_BASE_URL ?? 'https://api.chatanywhere.com.cn/v1').replace(/\/$/, '')

const kbData = JSON.parse(readFileSync('public/kb.json', 'utf8')) as KbFile
const kb = new Kb(kbData.entries)

const GAME: GameConfig = {
  name: '词海钓鱼',
  theme: 'a misty sea where every word is a fish; you hook it by spelling it from its meaning',
  mechanic: 'retrieval / production (recall & spell the word from its meaning)',
  targetLevels: ['A2', 'B1'],
  maxRounds: 4,
}

type Msg = Record<string, unknown>

async function callFrame(messages: Msg[]) {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 1200,
      temperature: 0.7,
      messages,
      tools: [EMIT_FRAME_TOOL],
      tool_choice: { type: 'function', function: { name: 'emit_frame' } },
    }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const data = await res.json()
  const msg = data.choices[0].message
  const call = msg.tool_calls[0]
  return { args: JSON.parse(call.function.arguments), assistant: { role: 'assistant', content: msg.content ?? null, tool_calls: [call] }, toolCallId: call.id }
}

const messages: Msg[] = []

async function turn(retry = 0): Promise<Frame> {
  const t0 = performance.now()
  const { args, assistant, toolCallId } = await callFrame(messages)
  const v = validateFrame(args, kb.ids())
  messages.push(assistant)
  messages.push({ role: 'tool', tool_call_id: toolCallId, content: v.ok ? 'ok' : 'rejected' })
  const ms = Math.round(performance.now() - t0)

  const f = args as Frame
  const cid = typeof f?.state?.challengeId === 'string' ? f.state.challengeId : '—'
  console.log(`  FOL-lite: ${v.ok ? '✓ pass' : '✗ REJECT ' + v.errors.join('; ')}${retry ? ` [retry ${retry}]` : ''}  ${ms}ms`)
  if (v.ok) {
    console.log(`  scene    : ${f.scene}`)
    console.log(`  narration: ${f.narration}`)
    console.log(`  reveal   : [${f.reveal_vocab_ids.join(', ')}]  challengeId=${cid}  status=${f.status}`)
    console.log(`  state    : ${JSON.stringify(f.state)}`)
  }

  if (!v.ok) {
    if (retry < 1) {
      messages.push({ role: 'user', content: `That frame was REJECTED by FOL-lite: ${v.errors.join('; ')}. Regenerate using ONLY menu ids; no vocab text in scene/narration/buttons.` })
      return turn(retry + 1)
    }
    throw new Error('failed validation twice')
  }
  return f
}

// --- drive the game ---
const state: GameState = { score: 0, round: 1, maxRounds: GAME.maxRounds, mechanic: GAME.mechanic, targetLevel: GAME.targetLevels[0] as Cefr, hintsUsed: 0 }
const menu = kb
  .sample({ count: 40, levels: GAME.targetLevels as Cefr[], pos: ['noun', 'verb', 'adjective', 'adverb'] })
  .filter((e) => /^[a-zA-Z][a-zA-Z'-]*$/.test(e.word))
  .slice(0, 24)

messages.push({ role: 'system', content: buildSystemPrompt(GAME) })
messages.push({ role: 'user', content: buildOpeningUser(formatMenu(menu), state) })

console.log('=== OPENING ===')
let frame = await turn()

let step = 0
let didWrong = false
while (frame.status === 'playing' && step < 8) {
  step++
  const cid = typeof frame.state.challengeId === 'string' ? frame.state.challengeId : null
  if (!cid) {
    console.log('\n(no challengeId — clicking first button)')
    messages.push({ role: 'user', content: buildStepUser({ action: frame.buttons[0]?.action ?? 'continue' }, frame.state) })
  } else {
    const correctWord = kb.get(cid)!.word
    let answer: string
    if (!didWrong) {
      answer = 'zzxxqq' // deliberately wrong once
      didWrong = true
    } else {
      answer = correctWord // then correct
    }
    const correct = checkSpelling(kb, cid, answer)
    console.log(`\n=== STEP ${step}: answer "${answer}" (target "${correctWord}") -> checkSpelling=${correct} ===`)
    messages.push({ role: 'user', content: buildStepUser({ action: frame.input?.action ?? 'answer', text: answer, correct }, frame.state) })
  }
  frame = await turn()
}

console.log(`\n=== FINAL status: ${frame.status} (after ${step} steps) ===`)
