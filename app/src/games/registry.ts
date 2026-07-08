// The game catalog. Each entry pairs a hand-coded engine with the EVP phrase id
// it embodies (curated for now; LLM auto-mapping from the 14k KB comes later).
import type { GameDef } from './types'
import { mountRowing } from './engines/rowing'
import { mount2048 } from './engines/g2048'
import { mountFishing } from './engines/fishing'
import { mountGomoku } from './engines/gomoku'
import { mountMatch3 } from './engines/match3'
import { mountRestaurant } from './engines/restaurant'
import { LifeGame } from './engines/LifeGame'
import { MartianGame } from './engines/MartianGame'
import { DialogueGame } from './engines/DialogueGame'

export const GAMES: GameDef[] = [
  {
    id: 'life',
    name: '人生重开模拟器',
    icon: '🎲',
    category: '模拟',
    gradient: 'linear-gradient(#ffb14d,#e8622e)',
    tagline: 'Claude 现编一整局人生,每个选择都改写命运,顺手教你短语。',
    Component: LifeGame,
  },
  {
    id: 'martian',
    name: '火星文猜猜猜',
    icon: '👽',
    category: '文字',
    gradient: 'linear-gradient(#ff7ac0,#c04dff)',
    tagline: '把乱码认回英文短语——你的眼睛自己把意思拼了出来。',
    Component: MartianGame,
  },
  {
    id: 'dialogue',
    name: '情景对话',
    icon: '🗣️',
    category: '文字',
    gradient: 'linear-gradient(#5fd0c8,#3ba89f)',
    tagline: '点咖啡、问路、面试……在真实场景里把短语用出来。',
    Component: DialogueGame,
  },
  {
    id: 'g2048',
    name: '2048合成大挑战',
    icon: '🔢',
    category: '合成',
    gradient: 'linear-gradient(#f6b352,#e07a2e)',
    events: {
      'add-up': 'add-up-sth-or-add-sth-up-b1',
      'again-and-again': 'again-and-again-b1',
      'a-narrow-escape': 'a-narrow-escape-c2',
      'build-up': 'build-sth-up-or-build-up-sth-c1',
      'pile-up': 'pile-up-b2',
    },
    tagline: '合并、连按、险消、破百——一局能收好几个词。',
    mount: mount2048,
  },
  {
    id: 'rowing',
    name: '疯狂划船模拟',
    icon: '🚣',
    category: '体育',
    gradient: 'linear-gradient(#5fd0c8,#3ba89f)',
    events: {
      'keep-on': 'keep-on-doing-sth-b1',
      'again-and-again': 'again-and-again-b1',
      'carry-on': 'carry-on-sth-or-carry-sth-on-b1',
    },
    tagline: '一桨一桨不停划,坚持到靠岸。',
    mount: mountRowing,
  },
  {
    id: 'fishing',
    name: '词海钓鱼',
    icon: '🎣',
    category: '经营',
    gradient: 'linear-gradient(#4aa3d8,#2a6fb0)',
    events: {
      'so-far-so-good': 'so-far-so-good-c2',
      'one-after-another': 'one-after-another-b2',
      'pick-up': 'pick-up-sth-or-pick-sth-up-b2',
    },
    tagline: '从词海里把词一条条捞起来,顺手就学会了。',
    mount: mountFishing,
  },
  {
    id: 'gomoku',
    name: '五子连珠',
    icon: '⚫',
    category: '棋牌',
    gradient: 'linear-gradient(#8a8f9c,#565c68)',
    events: {
      'take-turns': 'take-turns-or-take-it-in-turns-b2',
      'in-a-row': 'in-a-row-b2',
      'neck-and-neck': 'neck-and-neck-c2',
      'line-up': 'line-sb-sth-up-or-line-up-sb-sth-b2',
    },
    tagline: '轮流落子,连成一线定胜负。',
    mount: mountGomoku,
  },
  {
    id: 'match3',
    name: '开心消消乐',
    icon: '🍬',
    category: '消除',
    gradient: 'linear-gradient(#ff8fb0,#ff5a86)',
    events: {
      'one-after-another': 'one-after-another-b2',
      'all-at-once': 'all-at-once-c1',
      'bit-by-bit': 'bit-by-bit-c1',
      'clear-up': 'clear-up-sth-or-clear-sth-up-make-tidy-b2',
    },
    tagline: '连锁、大片、一点点清干净——边消边收词。',
    mount: mountMatch3,
  },
  {
    id: 'restaurant',
    name: '美食餐厅',
    icon: '🍜',
    category: '经营',
    gradient: 'linear-gradient(#ffcf5c,#f0932b)',
    events: {
      'pile-up': 'pile-up-b2',
      'fill-up': 'fill-up-sth-or-fill-sth-up-b1',
      'hand-out': 'hand-out-sth-or-hand-sth-out-b1',
      'one-after-another': 'one-after-another-b2',
      'run-out': 'run-out-all-used-b2',
    },
    tagline: '把美食叠进格子,堆够数量端出去,别让餐厅堆爆。',
    mount: mountRestaurant,
  },
]

/** games shown as "coming soon" tiles in the portal */
export const SOON = [
  { icon: '🐍', name: '贪吃蛇大作战' },
  { icon: '🔨', name: '火星打地鼠' },
  { icon: '🫧', name: '泡泡龙传说' },
]

export function getGame(id: string): GameDef | undefined {
  return GAMES.find((g) => g.id === id)
}
