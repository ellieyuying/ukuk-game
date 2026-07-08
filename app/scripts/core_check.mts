import { readFileSync } from 'node:fs'
import { Kb } from '../src/game/kb.ts'
import type { KbFile } from '../src/game/kb.ts'
import { corePhrase } from '../src/games/phrase.ts'
const kb = new Kb((JSON.parse(readFileSync('public/kb.json','utf8')) as KbFile).entries)
const ids = ['pick-up-sth-or-pick-sth-up-b2','line-sb-sth-up-or-line-up-sb-sth-b2','clear-up-sth-or-clear-sth-up-make-tidy-b2','hand-out-sth-or-hand-sth-out-b1','add-up-sth-or-add-sth-up-b1','carry-on-sth-or-carry-sth-on-b1']
for(const id of ids){ const e=kb.get(id); console.log(e? `${corePhrase(e).padEnd(12)} <- ${e.cefr} | ${e.entry}` : `MISSING ${id}`) }
