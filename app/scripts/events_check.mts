import { readFileSync } from 'node:fs'
import { Kb } from '../src/game/kb.ts'
import type { KbFile } from '../src/game/kb.ts'
import { corePhrase } from '../src/games/phrase.ts'
import { GAMES } from '../src/games/registry.ts'
const kb = new Kb((JSON.parse(readFileSync('public/kb.json','utf8')) as KbFile).entries)
let bad = 0
for (const g of GAMES) {
  if (!g.events) continue
  console.log(`\n== ${g.name} ==`)
  for (const [ev, id] of Object.entries(g.events)) {
    const e = kb.get(id)
    if (!e) { console.log(`  MISSING ${ev} -> ${id}`); bad++ }
    else console.log(`  ${ev.padEnd(18)} -> ${corePhrase(e).padEnd(16)} ${e.cefr}`)
  }
}
console.log(bad ? `\n${bad} MISSING` : '\nall event ids resolve OK')
