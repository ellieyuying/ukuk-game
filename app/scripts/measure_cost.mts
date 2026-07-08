// Measure real token usage per narrative game (drives each to completion,
// auto-picking choices) so the cost doc is grounded in actual numbers.
// Run from app/:  npx tsx scripts/measure_cost.mts
import { readFileSync } from 'node:fs'
import { Kb } from '../src/game/kb.ts'
import type { KbFile } from '../src/game/kb.ts'
import type { Frame } from '../src/game/types.ts'
import { EMIT_FRAME_TOOL } from '../src/game/frameTool.ts'
import { validateFrame } from '../src/game/validate.ts'
import { corePhrase } from '../src/games/phrase.ts'
import type { NarrativeConfig } from '../src/narrative/engine.ts'
import { lifeConfig } from '../src/games/configs/lifeSim.ts'
import { martianConfig } from '../src/games/configs/martian.ts'
import { bottleConfig } from '../src/games/configs/bottle.ts'

const env: Record<string, string> = {}
for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue
  const i = line.indexOf('=')
  env[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
const KEY = env.RELAY_API_KEY
const BASE = (env.RELAY_BASE_URL ?? 'https://api.chatanywhere.com.cn/v1').replace(/\/$/, '')
const kb = new Kb((JSON.parse(readFileSync('public/kb.json', 'utf8')) as KbFile).entries)

type Msg = Record<string, unknown>

async function runGame(name: string, cfg: NarrativeConfig, maxSteps: number) {
  const menu = cfg
    .buildMenu(kb)
    .map((e) => `${e.id} | ${corePhrase(e)} | ${e.cefr} | ${e.definition}`)
    .join('\n')
  const messages: Msg[] = [
    { role: 'system', content: cfg.systemPrompt },
    { role: 'user', content: `${cfg.openingInstruction}\n\nCurrent state:\n${JSON.stringify(cfg.initialState)}\n\nVOCAB MENU (use ids from here only):\n${menu}` },
  ]
  let promptTok = 0
  let compTok = 0
  let frames = 0

  async function turn(): Promise<Frame> {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model: 'claude-sonnet-5', max_tokens: 1200, temperature: 0.8, messages, tools: [EMIT_FRAME_TOOL], tool_choice: { type: 'function', function: { name: 'emit_frame' } } }),
    })
    const data = await res.json()
    promptTok += data.usage?.prompt_tokens ?? 0
    compTok += data.usage?.completion_tokens ?? 0
    frames++
    const call = data.choices[0].message.tool_calls[0]
    const args = JSON.parse(call.function.arguments)
    validateFrame(args, kb.ids())
    messages.push({ role: 'assistant', content: null, tool_calls: [call] })
    messages.push({ role: 'tool', tool_call_id: call.id, content: 'ok' })
    return args as Frame
  }

  let frame = await turn()
  let step = 0
  while (frame.status === 'playing' && step < maxSteps) {
    step++
    const pick = frame.buttons[Math.floor(Math.random() * frame.buttons.length)]
    if (!pick) break
    messages.push({ role: 'user', content: `Player event:\n${JSON.stringify({ action: pick.action, buttonId: pick.id, choice: pick.label })}\n\nCurrent state snapshot:\n${JSON.stringify(frame.state)}\n\nProduce the next frame.` })
    frame = await turn()
  }
  console.log(`${name.padEnd(12)} frames=${String(frames).padStart(2)}  prompt=${String(promptTok).padStart(6)}  completion=${String(compTok).padStart(5)}  total=${String(promptTok + compTok).padStart(6)}`)
  return { frames, promptTok, compTok }
}

console.log('=== real token usage per game (claude-sonnet-5 via relay) ===')
const life = await runGame('人生重开', lifeConfig, 7)
const martian = await runGame('火星文', martianConfig, 8)
const bottle = await runGame('漂流瓶', bottleConfig, 4)

const totP = life.promptTok + martian.promptTok + bottle.promptTok
const totC = life.compTok + martian.compTok + bottle.compTok
console.log(`\nmeasured 3 games: prompt=${totP}  completion=${totC}  total=${totP + totC}`)
console.log(`avg per frame: prompt=${Math.round(totP / (life.frames + martian.frames + bottle.frames))}  completion=${Math.round(totC / (life.frames + martian.frames + bottle.frames))}`)
