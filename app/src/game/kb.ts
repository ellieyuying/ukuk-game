// The frozen knowledge base (EVP). This is the ONLY source of vocab facts shown
// at runtime. The LLM may only reference entries by `id`; everything displayed
// (word / pos / cefr / definition / examples) is rendered from here. See §3.3.

import type { Cefr } from './types'

export interface KbEntry {
  id: string
  /** primary headword */
  word: string
  /** every headword this sense is listed under (phrases span several) */
  words: string[]
  pos: string | null
  /** display form, may carry a sense hint e.g. "comfort (FOR SADNESS)" */
  entry: string
  gram: string | null
  cefr: Cefr
  definition: string
  examples: string[]
}

export interface KbFile {
  meta: Record<string, unknown>
  index: Record<string, unknown>
  entries: KbEntry[]
}

export interface SampleOpts {
  count: number
  levels?: Cefr[]
  pos?: string[]
  /** only entries whose headword/entry contains this substring (case-insensitive) */
  contains?: string
}

export class Kb {
  private byId = new Map<string, KbEntry>()
  private idSet = new Set<string>()
  readonly entries: KbEntry[]

  constructor(entries: KbEntry[]) {
    this.entries = entries
    for (const e of entries) {
      this.byId.set(e.id, e)
      this.idSet.add(e.id)
    }
  }

  get size(): number {
    return this.byId.size
  }

  get(id: string): KbEntry | undefined {
    return this.byId.get(id)
  }

  has(id: string): boolean {
    return this.idSet.has(id)
  }

  /** the set of all valid ids — passed to the FOL-lite validator */
  ids(): Set<string> {
    return this.idSet
  }

  /** pick `count` random entries matching the filters (for building a game prompt) */
  sample(opts: SampleOpts): KbEntry[] {
    const levels = opts.levels ? new Set(opts.levels) : null
    const pos = opts.pos ? new Set(opts.pos) : null
    const needle = opts.contains?.toLowerCase()

    const pool = this.entries.filter((e) => {
      if (levels && !levels.has(e.cefr)) return false
      if (pos && (e.pos === null || !pos.has(e.pos))) return false
      if (needle && !(e.entry.toLowerCase().includes(needle) || e.word.toLowerCase().includes(needle))) return false
      return true
    })

    // Fisher–Yates partial shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    return pool.slice(0, opts.count)
  }
}

let cached: Kb | null = null

/** Load and cache the KB from /kb.json (served from public/). */
export async function loadKb(url = '/kb.json'): Promise<Kb> {
  if (cached) return cached
  const res = await fetch(url)
  if (!res.ok) throw new Error(`failed to load KB: ${res.status}`)
  const data = (await res.json()) as KbFile
  cached = new Kb(data.entries)
  return cached
}
