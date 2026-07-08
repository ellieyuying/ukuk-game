import type { Kb } from '../../game/kb'
import type { GameState } from '../../game/types'
import { NarrativeGame } from '../../narrative/NarrativeGame'
import { lifeConfig } from '../configs/lifeSim'

const n = (v: unknown) => (typeof v === 'number' ? v : 0)

function LifeStats(s: GameState) {
  return (
    <div className="lstat">
      🎂 {String(s.age ?? '')}　🧠 {n(s.intel)}　💰 {n(s.money)}　😊 {n(s.joy)}　❤️ {n(s.health)}　🍀 {n(s.luck)}
    </div>
  )
}

export function LifeGame({ kb }: { kb: Kb }) {
  return (
    <NarrativeGame
      kb={kb}
      config={lifeConfig}
      loadingText="🎲 投胎中……（约 10 秒）"
      renderState={LifeStats}
    />
  )
}
