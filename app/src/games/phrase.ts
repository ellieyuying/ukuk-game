// Helpers to display an EVP phrase entry nicely. The KB `entry` is authoritative
// but verbose (e.g. "add up (sth) or add (sth) up"); we derive a clean core
// phrase for headlines and bold it inside example sentences.

import type { KbEntry } from '../game/kb'

// object placeholders EVP appends to phrasal verbs — not part of the spoken phrase
const PLACEHOLDERS = new Set([
  'sth', 'sb', 'sb/sth', 'sth/sb', 'something', 'someone', 'somebody',
  "one's", 'your', 'yours', 'yourself', 'yourselves', 'oneself',
])

/**
 * Derive the clean spoken phrase from an EVP entry:
 * "add up (sth) or add (sth) up" -> "add up"
 * "put up with sth/sb"           -> "put up with"
 * "fill in/out sth or fill..."   -> "fill in"   (first variant)
 */
export function corePhrase(entry: KbEntry): string {
  let s = entry.entry
  const orIdx = s.indexOf(' or ')
  if (orIdx >= 0) s = s.slice(0, orIdx) // take the first alternative
  s = s.replace(/\([^)]*\)/g, ' ') // drop parenthetical groups: "line (sb/sth) up" -> "line  up"
  const tokens = s
    .split(/\s+/)
    .map((t) => (t.includes('/') ? t.split('/')[0] : t)) // "in/out" -> "in"
    .filter((t) => t && !PLACEHOLDERS.has(t.toLowerCase()))
  return tokens.join(' ').trim() || entry.word
}

/** a "clean" phrasal verb suitable for embodiment: 2–4 all-alphabetic words */
export function isCleanPhrase(core: string): boolean {
  return /^[a-z]+( [a-z]+){1,3}$/.test(core)
}

/**
 * A regex matching the core phrase in running text, allowing an inserted object
 * ("add up" also matches "add it up") and regular verb inflections
 * ("add" -> adds/adding/added).
 */
export function phraseRegex(core: string): RegExp {
  const words = core.split(/\s+/).filter(Boolean)
  const [verb, ...rest] = words
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const verbStem = esc(verb).replace(/e$/, '')
  const particle = rest.map(esc).join('\\s+')
  const pattern = particle
    ? `\\b${verbStem}\\w*\\b(?:\\s+\\w+){0,3}\\s+\\b${particle}\\b`
    : `\\b${verbStem}\\w*\\b`
  return new RegExp(pattern, 'i')
}

/** true if the core phrase appears (loosely) in the text */
export function phraseAppears(text: string, core: string): boolean {
  return phraseRegex(core).test(text)
}

/** split text so the core phrase can be bolded by the renderer */
export function boldParts(example: string, core: string): Array<{ t: string; b: boolean }> {
  const m = phraseRegex(core).exec(example)
  if (!m) return [{ t: example, b: false }]
  const start = m.index
  const end = start + m[0].length
  const out: Array<{ t: string; b: boolean }> = []
  if (start > 0) out.push({ t: example.slice(0, start), b: false })
  out.push({ t: example.slice(start, end), b: true })
  if (end < example.length) out.push({ t: example.slice(end), b: false })
  return out
}
