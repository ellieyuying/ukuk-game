// ⚫ 五子连珠 — embodies "line up" (to arrange in a row). Get five of your stones
// in a line (any direction) against a simple AI.
import type { MountFn } from '../types'

const N = 9
const WIN = 5
const DIRS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]

export const mountGomoku: MountFn = (root, ctx) => {
  let g: number[] = []
  let over = false
  let firstMove = true
  let playerHas4 = false
  let aiHas4 = false
  const fired: Record<string, boolean> = {}
  const once = (k: string) => {
    if (!fired[k]) {
      fired[k] = true
      ctx.trigger(k)
    }
  }

  const at = (r: number, c: number) => g[r * N + c]
  const inb = (r: number, c: number) => r >= 0 && r < N && c >= 0 && c < N

  function run(r: number, c: number, p: number, dr: number, dc: number) {
    let n = 0
    let rr = r + dr
    let cc = c + dc
    while (inb(rr, cc) && at(rr, cc) === p) {
      n++
      rr += dr
      cc += dc
    }
    return n
  }
  function win(r: number, c: number, p: number) {
    return DIRS.some(([dr, dc]) => 1 + run(r, c, p, dr, dc) + run(r, c, p, -dr, -dc) >= WIN)
  }
  function maxRun(r: number, c: number, p: number) {
    return Math.max(...DIRS.map(([dr, dc]) => 1 + run(r, c, p, dr, dc) + run(r, c, p, -dr, -dc)))
  }
  function score(r: number, c: number, p: number) {
    let s = 0
    for (const [dr, dc] of DIRS) {
      const a = run(r, c, p, dr, dc)
      const b = run(r, c, p, -dr, -dc)
      const line = a + b + 1
      const oa = inb(r + dr * (a + 1), c + dc * (a + 1)) && at(r + dr * (a + 1), c + dc * (a + 1)) === 0
      const ob = inb(r - dr * (b + 1), c - dc * (b + 1)) && at(r - dr * (b + 1), c - dc * (b + 1)) === 0
      if (line >= WIN) s += 1e6
      else s += line * line * 10 + ((oa ? 1 : 0) + (ob ? 1 : 0)) * 4
    }
    return s
  }
  function ai() {
    let best = -1
    let bi = -1
    for (let i = 0; i < N * N; i++) {
      if (g[i]) continue
      const r = (i / N) | 0
      const c = i % N
      const v = score(r, c, 2) * 1.05 + score(r, c, 1) + Math.random() * 3
      if (v > best) {
        best = v
        bi = i
      }
    }
    return bi
  }

  const board = () => root.querySelector<HTMLElement>('[data-wz]')!
  const statEl = () => root.querySelector<HTMLElement>('[data-wstat]')!

  function render() {
    board().innerHTML = g.map((v, i) => `<div class="wc" data-i="${i}">${v === 1 ? '⚫' : v === 2 ? '⚪' : ''}</div>`).join('')
    board()
      .querySelectorAll<HTMLElement>('.wc')
      .forEach((el) => (el.onclick = () => tap(+el.dataset.i!)))
  }
  function finish(res: 'win' | 'lose' | 'draw') {
    over = true
    const st = statEl()
    if (res === 'win') {
      st.textContent = '五颗黑子连成一线——你赢了!'
      once('line-up')
    } else {
      st.textContent = res === 'lose' ? '白子先连成了五子…… 再来一局?' : '棋盘满了,平局。再来一局?'
    }
    st.insertAdjacentHTML('beforeend', ' <button class="gb b2" data-again>↺ 再来一局</button>')
    root.querySelector<HTMLButtonElement>('[data-again]')!.onclick = setup
  }
  function tap(i: number) {
    if (over || g[i]) return
    const r = (i / N) | 0
    const c = i % N
    if (firstMove) {
      firstMove = false
      once('take-turns') // 你和电脑轮流落子
    }
    g[i] = 1
    const pr = maxRun(r, c, 1)
    if (pr >= 3) once('in-a-row') // 连出 3+ 子
    if (pr >= 4) playerHas4 = true
    if (win(r, c, 1)) {
      render()
      return finish('win')
    }
    if (g.every((x) => x)) {
      render()
      return finish('draw')
    }
    const m = ai()
    g[m] = 2
    const mr = (m / N) | 0
    const mc = m % N
    if (maxRun(mr, mc, 2) >= 4) aiHas4 = true
    if (playerHas4 && aiHas4) once('neck-and-neck') // 双方僵持
    render()
    if (win(mr, mc, 2)) finish('lose')
  }
  function setup() {
    g = new Array(N * N).fill(0)
    over = false
    statEl().textContent = ''
    render()
  }

  root.innerHTML = `<div class="wnarr">你执黑子。把五颗棋子 line 成一条线就赢——横竖斜都算。</div><div class="wz" data-wz style="--n:${N}"></div><div class="wstat" data-wstat></div>`
  setup()
}
