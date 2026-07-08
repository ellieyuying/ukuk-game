// 🎣 词海钓鱼 — embodies "pick up" (to learn a word/skill casually by doing).
// Click the swimming fish to pick them up out of the word-sea.
import type { MountFn } from '../types'

const FISH = ['🐟', '🐠', '🐡', '🐟', '🐠']

export const mountFishing: MountFn = (root, ctx) => {
  let caught = 0
  const goal = 3
  root.innerHTML = `
    <div class="wnarr">抛下线,把水里的词一条条 pick 上来。看准了,点它!</div>
    <div class="pond" data-pond></div>
    <span class="stat" data-c>钓到 0 / ${goal}</span>`
  const pond = root.querySelector<HTMLElement>('[data-pond]')!
  const stat = root.querySelector<HTMLElement>('[data-c]')!

  FISH.forEach((f, i) => {
    const s = document.createElement('span')
    s.className = 'fish'
    s.textContent = f
    s.style.top = 12 + i * 20 + 'px'
    s.style.animationDuration = 4 + Math.random() * 4 + 's'
    s.style.animationDelay = -Math.random() * 4 + 's'
    s.onclick = () => {
      if (s.dataset.got) return
      s.dataset.got = '1'
      s.style.opacity = '0.25'
      s.style.pointerEvents = 'none'
      caught++
      stat.textContent = `钓到 ${caught} / ${goal}`
      if (caught === 2) ctx.trigger('so-far-so-good') // 2/3,进展顺利
      if (caught >= goal) {
        root.insertAdjacentHTML('beforeend', '<div class="wnarr" style="margin-top:8px">线一紧,你把它们一条接一条拉了上来——不知不觉,词也捡进了脑子里。</div>')
        ctx.trigger('one-after-another') // 一条接一条
        ctx.trigger('pick-up') // 顺手捡起
      }
    }
    pond.appendChild(s)
  })
}
