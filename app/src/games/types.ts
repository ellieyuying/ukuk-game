// Vision B — hybrid. Games are hand-coded, reusable engines. Each embodies one
// EVP phrase (facts pinned by id). Engines are imperative (mount into a DOM
// node) so the artifact's proven game code ports directly; the React host owns
// the KB word-card reveal so all vocab facts stay rendered-by-id from the KB.

import type { FC } from 'react'
import type { Kb } from '../game/kb'

export interface GameContext {
  /**
   * Fire a named game MOMENT (e.g. 'add-up', 'a-narrow-escape'). The host maps it
   * to an EVP phrase id via GameDef.events and reveals that phrase's card. The
   * engine knows only the event name — never the vocab facts.
   */
  trigger: (eventKey: string) => void
}

/** mount an engine into `root`; return an optional cleanup (timers/listeners). */
export type MountFn = (root: HTMLElement, ctx: GameContext) => (() => void) | void

export interface GameDef {
  id: string
  name: string
  icon: string
  category: string
  /** CSS gradient for the tile/thumb */
  gradient: string
  /** one-line hook shown under the game box */
  tagline: string
  // A game is EITHER an imperative engine (mount + events) OR a React component
  // that manages its own content/reveals (LLM-driven games).
  /** map of game-moment key -> EVP phrase id; triggered phrases get collected */
  events?: Record<string, string>
  mount?: MountFn
  /** React-component game (owns its own KB access and reveals) */
  Component?: FC<{ kb: Kb }>
}
