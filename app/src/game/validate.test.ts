// Quick FOL-lite validator checks. Run: npx tsx src/game/validate.test.ts
import { validateFrame } from './validate'
import type { Frame } from './types'

const validIds = new Set(['iceberg-noun-c1', 'comfort-for-sadness-c2'])

let failures = 0
function check(name: string, cond: boolean) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
  if (!cond) failures++
}

// --- a fully valid frame ---
const good: Frame = {
  scene: 'A frozen sea. One giant shape drifts in the mist.',
  narration: 'What long word names the ice mountain?',
  buttons: [
    { id: 'b1', label: 'Guess', action: 'guess' },
    { id: 'b2', label: 'Hint', action: 'hint' },
  ],
  reveal_vocab_ids: ['iceberg-noun-c1'],
  state: { round: 1, score: 0 },
  status: 'playing',
}
const r1 = validateFrame(good, validIds)
check('valid frame passes', r1.ok)
check('valid frame has no unknown ids', r1.unknownIds.length === 0)

// --- THE guardrail: model invents a word not in the KB ---
const hallucination = { ...good, reveal_vocab_ids: ['iceberg-noun-c1', 'made-up-word-b2'] }
const r2 = validateFrame(hallucination, validIds)
check('hallucinated id is rejected', !r2.ok)
check('hallucinated id is reported', r2.unknownIds.includes('made-up-word-b2'))
check('real id in same frame not flagged', !r2.unknownIds.includes('iceberg-noun-c1'))

// --- structural failures ---
check('bad status rejected', !validateFrame({ ...good, status: 'won' }, validIds).ok)
check('playing frame with no buttons rejected', !validateFrame({ ...good, buttons: [] }, validIds).ok)
check(
  'duplicate button id rejected',
  !validateFrame({ ...good, buttons: [{ id: 'x', label: 'a', action: 'a' }, { id: 'x', label: 'b', action: 'b' }] }, validIds).ok,
)
check('extra smuggled key rejected', !validateFrame({ ...good, definitions: { 'iceberg-noun-c1': 'fake gloss' } }, validIds).ok)
check('missing key rejected', !validateFrame({ scene: 'x' }, validIds).ok)
check('non-object rejected', !validateFrame('nope', validIds).ok)

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`)
process.exit(failures === 0 ? 0 : 1)
