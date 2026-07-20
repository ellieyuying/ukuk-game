// Tolerant parser for tool-call `arguments` strings.
//
// Some OpenAI-compatible relays stream tool arguments as an initial empty object
// followed by the real payload, so the concatenated string arrives as
// `{}{"scene": ...}` — valid JSON twice over, but not as a single document.
// We scan for balanced top-level objects and return the first one with content.

/** Split a string into the balanced top-level `{...}` chunks it contains. */
function objectChunks(s: string): string[] {
  const chunks: string[] = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false

  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') inString = true
    else if (c === '{') {
      if (depth === 0) start = i
      depth++
    } else if (c === '}') {
      depth--
      if (depth === 0 && start >= 0) {
        chunks.push(s.slice(start, i + 1))
        start = -1
      }
    }
  }
  return chunks
}

/**
 * Parse a tool-call arguments string, tolerating relay artifacts.
 * Throws if nothing usable can be recovered.
 */
export function parseToolArgs(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    // fall through to salvage
  }

  const candidates: unknown[] = []
  for (const chunk of objectChunks(raw)) {
    try {
      candidates.push(JSON.parse(chunk))
    } catch {
      // ignore unparseable chunk
    }
  }

  // Prefer the first object that actually carries fields; `{}` is the artifact.
  const useful = candidates.find((c) => c && typeof c === 'object' && Object.keys(c).length > 0)
  if (useful) return useful
  if (candidates.length) return candidates[0]

  throw new Error(`unparseable tool arguments: ${raw.slice(0, 200)}`)
}
