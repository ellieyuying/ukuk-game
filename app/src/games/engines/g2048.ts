// 2048合成大挑战 — embodies "add up" (to calculate the total; combine into a sum).
// Merge equal tiles; the first merge reveals the phrase. Ported from the artifact,
// scoped to its own root (no global ids) with keyboard cleanup.
import type { MountFn } from '../types'

type Grid = number[][]

export const mount2048: MountFn = (root, ctx) => {
  let g: Grid = Array.from({ length: 4 }, () => [0, 0, 0, 0])
  let merged = false
  let firstMerge = false
  let lastDir = ''
  let sameCount = 0
  const fired: Record<string, boolean> = {}
  const once = (key: string) => {
    if (!fired[key]) {
      fired[key] = true
      ctx.trigger(key)
    }
  }

  const cls = (v: number) => (v ? 'gt v' + v : 'gt')
  const maxTile = () => Math.max(...g.flat())
  function movesLeft(): boolean {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        if (!g[i][j]) return true
        if (j < 3 && g[i][j] === g[i][j + 1]) return true
        if (i < 3 && g[i][j] === g[i + 1][j]) return true
      }
    return false
  }

  root.innerHTML = `
    <div class="wnarr">滑动合并相同数字。合起来 = <b>add up</b>。(方向键或点箭头)</div>
    <div class="g2" data-grid></div>
    <div class="pad">
      <button class="sp"></button><button data-d="U">↑</button><button class="sp"></button>
      <button data-d="L">←</button><button data-d="D">↓</button><button data-d="R">→</button>
    </div>`
  const gridEl = root.querySelector<HTMLElement>('[data-grid]')!

  function render() {
    gridEl.innerHTML = g.flat().map((v) => `<div class="${cls(v)}">${v || ''}</div>`).join('')
  }
  function spawn() {
    const empty: Array<[number, number]> = []
    g.forEach((r, i) => r.forEach((v, j) => { if (!v) empty.push([i, j]) }))
    if (!empty.length) return
    const [i, j] = empty[Math.floor(Math.random() * empty.length)]
    g[i][j] = Math.random() < 0.9 ? 2 : 4
  }
  function line(a: number[]): number[] {
    const x = a.filter((v) => v)
    for (let i = 0; i < x.length - 1; i++) {
      if (x[i] === x[i + 1]) { x[i] *= 2; x.splice(i + 1, 1); merged = true }
    }
    while (x.length < 4) x.push(0)
    return x
  }
  function move(d: string) {
    merged = false
    const filledBefore = g.flat().filter(Boolean).length
    const before = JSON.stringify(g)
    if (d === 'L') g = g.map(line)
    if (d === 'R') g = g.map((r) => line(r.slice().reverse()).reverse())
    if (d === 'U') for (let j = 0; j < 4; j++) { const c = line([g[0][j], g[1][j], g[2][j], g[3][j]]); for (let i = 0; i < 4; i++) g[i][j] = c[i] }
    if (d === 'D') for (let j = 0; j < 4; j++) { const c = line([g[3][j], g[2][j], g[1][j], g[0][j]]); for (let i = 0; i < 4; i++) g[3 - i][j] = c[i] }
    if (JSON.stringify(g) === before) return
    spawn()
    render()

    // 首次合并 → add up
    if (merged && !firstMerge) {
      firstMerge = true
      root.insertAdjacentHTML('beforeend', '<div class="wnarr" style="margin-top:8px">两块并作一块,数字加了起来。</div>')
      once('add-up')
    }
    // 同方向连按 → again and again
    sameCount = d === lastDir ? sameCount + 1 : 1
    lastDir = d
    if (sameCount >= 4) once('again-and-again')
    // 快堆满又消出空位 → a narrow escape
    if (merged && filledBefore >= 15) once('a-narrow-escape')
    // 合出 128 → build up
    if (maxTile() >= 128) once('build-up')
    // 堵死无路 → pile up
    if (!movesLeft()) once('pile-up')
  }

  root.querySelectorAll<HTMLButtonElement>('.pad button[data-d]').forEach((b) => {
    b.onclick = () => move(b.dataset.d!)
  })
  const onKey = (e: KeyboardEvent) => {
    const m = ({ ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D' } as Record<string, string>)[e.key]
    if (m) { e.preventDefault(); move(m) }
  }
  window.addEventListener('keydown', onKey)

  spawn(); spawn(); render()

  return () => window.removeEventListener('keydown', onKey)
}
