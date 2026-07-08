// Shared vocab samplers for the narrative configs.
import type { Kb, KbEntry } from '../game/kb'
import { corePhrase, isCleanPhrase } from './phrase'

/** a de-duped set of phrasal verbs with clean spoken cores (for embodiment) */
export function cleanPhrasalMenu(kb: Kb, n = 26): KbEntry[] {
  const seen = new Set<string>()
  const out: KbEntry[] = []
  for (const e of kb.sample({ count: 240, pos: ['phrasal verb'] })) {
    const core = corePhrase(e)
    if (!isCleanPhrase(core) || seen.has(core)) continue
    seen.add(core)
    out.push(e)
    if (out.length >= n) break
  }
  return out
}
