import type { Kb } from '../../game/kb'
import { NarrativeGame } from '../../narrative/NarrativeGame'
import { martianConfig } from '../configs/martian'

export function MartianGame({ kb }: { kb: Kb }) {
  return <NarrativeGame kb={kb} config={martianConfig} loadingText="📡 火星电波接收中……" />
}
