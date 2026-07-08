import type { Kb } from '../../game/kb'
import { NarrativeGame } from '../../narrative/NarrativeGame'
import { dialogueConfig } from '../configs/dialogue'

export function DialogueGame({ kb }: { kb: Kb }) {
  return <NarrativeGame kb={kb} config={dialogueConfig} loadingText="🗣️ 正在布置场景……" />
}
