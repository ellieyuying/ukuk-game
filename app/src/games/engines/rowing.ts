// 疯狂划船模拟 — embodies "carry on" (to continue doing something).
// You keep rowing, stroke after stroke, until you reach the shore.
import type { MountFn } from '../types'

export const mountRowing: MountFn = (root, ctx) => {
  let c = 0
  const goal = 8
  root.innerHTML = `
    <div class="wnarr">海很静。握住桨,一下一下划出去。</div>
    <div class="track"><span class="boat" style="left:0">🚣</span><span class="shore">🏝️</span></div>
    <button class="gb" data-row>划!</button> <span class="stat" data-c>0 / ${goal}</span>`

  const boat = root.querySelector<HTMLElement>('.boat')!
  const btn = root.querySelector<HTMLButtonElement>('[data-row]')!
  const stat = root.querySelector<HTMLElement>('[data-c]')!

  btn.onclick = () => {
    if (c >= goal) return
    c++
    boat.style.left = Math.min(86, (c / goal) * 80) + '%'
    stat.textContent = `${c} / ${goal}`
    if (c === 4) ctx.trigger('keep-on') // halfway: you keep on rowing
    if (c === 6) ctx.trigger('again-and-again') // stroke after stroke
    if (c >= goal) {
      root.insertAdjacentHTML('beforeend', '<div class="wnarr" style="margin-top:8px">你不急不缓,一直划——靠岸了。</div>')
      btn.disabled = true
      ctx.trigger('carry-on')
    }
  }
}
