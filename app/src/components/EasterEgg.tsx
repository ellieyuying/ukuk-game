import { useState } from 'react'
import type { Kb } from '../game/kb'
import { WordCard } from './WordCard'

// Instant, no-LLM easter eggs for the portal's decorative chrome (登录/收藏/…).
// Each shows a witty random line + a random EVP phrase card — different every click.
const EGGS: Record<string, string[]> = {
  login: [
    '本站不需要登录——你早就是自己人了。',
    '登录失败:系统检测到你其实是来记单词的。',
    '账号:你　密码:再玩一局。已自动登录。',
  ],
  register: ['注册第 1 步:认识一个新短语。第 2 步:没有第 2 步,注册完成 ✓', '恭喜成为 ukuk 荣誉会员,专享福利:下面这个词。'],
  fav: ['收藏成功!不过我们更希望你收藏几个单词。', '已加入收藏夹,和另外 37 个你再没打开过的网站作伴。'],
  search: ['没搜到你要的,但给你变出一个短语当安慰奖。', '搜索结果 0 条,彩蛋 1 个 👇'],
  guess: ['我猜你喜欢……这个词。', '大数据显示:此刻的你,和这个短语最配。'],
  visitor: ['你是第 N 位访客,也是第 1 位真想记单词的。', '访客计数器:本数字纯属虚构,这个短语童叟无欺。'],
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function EasterEgg({ kb, kind }: { kb: Kb; kind: string }) {
  const [line] = useState(() => pick(EGGS[kind] ?? EGGS.login))
  const [entry] = useState(() => kb.sample({ count: 1, pos: ['phrasal verb'] })[0] ?? kb.entries[0])
  return (
    <div className="egg">
      <p className="wnarr">{line}</p>
      {entry && <WordCard entry={entry} />}
      <p className="life-note">随机彩蛋 · 短语取自 EVP 语料库</p>
    </div>
  )
}
