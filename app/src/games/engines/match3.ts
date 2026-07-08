// 🍬 开心消消乐 — embodies "clear up" (to make tidy by removing things). Swap
// adjacent fruit; match three; clear the board bit by bit.
import type { MountFn } from '../types'

const R = 7
const C = 7
const K = ['🍎', '🍊', '🍇', '🍋', '🫐']
const rnd = () => K[Math.floor(Math.random() * K.length)]

export const mountMatch3: MountFn = (root, ctx) => {
  let g: (string | null)[][] = []
  let sel: [number, number] | null = null
  let cleared = 0
  let busy = false
  let done = false
  let chain = 0
  const goal = 24
  const fired: Record<string, boolean> = {}
  const once = (k: string) => {
    if (!fired[k]) {
      fired[k] = true
      ctx.trigger(k)
    }
  }

  const grid = () => root.querySelector<HTMLElement>('[data-mm]')!
  const statEl = () => root.querySelector<HTMLElement>('[data-mstat]')!

  function matches(): Set<string> {
    const s = new Set<string>()
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C - 2; c++) {
        const v = g[r][c]
        if (v && v === g[r][c + 1] && v === g[r][c + 2]) {
          s.add(r + ',' + c)
          s.add(r + ',' + (c + 1))
          s.add(r + ',' + (c + 2))
        }
      }
    for (let c = 0; c < C; c++)
      for (let r = 0; r < R - 2; r++) {
        const v = g[r][c]
        if (v && v === g[r + 1][c] && v === g[r + 2][c]) {
          s.add(r + ',' + c)
          s.add(r + 1 + ',' + c)
          s.add(r + 2 + ',' + c)
        }
      }
    return s
  }
  function gravity() {
    for (let c = 0; c < C; c++) {
      const col: (string | null)[] = []
      for (let r = R - 1; r >= 0; r--) if (g[r][c]) col.push(g[r][c])
      for (let r = R - 1; r >= 0; r--) g[r][c] = col[R - 1 - r] || null
    }
  }
  function refill() {
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!g[r][c]) g[r][c] = rnd()
  }
  function swap(a: number, b: number, c: number, d: number) {
    const t = g[a][b]
    g[a][b] = g[c][d]
    g[c][d] = t
  }
  function render() {
    grid().innerHTML = g
      .flatMap((row, r) => row.map((v, c) => `<div class="mc${sel && sel[0] === r && sel[1] === c ? ' sel' : ''}" data-r="${r}" data-c="${c}">${v || ''}</div>`))
      .join('')
    grid()
      .querySelectorAll<HTMLElement>('.mc')
      .forEach((el) => (el.onclick = () => tap(+el.dataset.r!, +el.dataset.c!)))
    statEl().textContent = `已消除 ${cleared} / ${goal}`
  }
  function resolve() {
    const m = matches()
    if (!m.size) {
      busy = false
      if (cleared >= goal && !done) {
        done = true
        statEl().textContent = `已消除 ${cleared} / ${goal} ✓　你一路把整版清干净了!`
        once('clear-up')
      }
      return
    }
    chain++
    if (chain >= 2) once('one-after-another') // 消除引发连锁下落
    if (m.size >= 4) once('all-at-once') // 一次消掉一大片
    cleared += m.size
    if (cleared >= goal / 2) once('bit-by-bit') // 一点点消到过半
    m.forEach((k) => {
      const [r, c] = k.split(',').map(Number)
      g[r][c] = null
    })
    render()
    setTimeout(() => {
      gravity()
      refill()
      render()
      setTimeout(resolve, 170)
    }, 170)
  }
  function tap(r: number, c: number) {
    if (busy || done) return
    if (!sel) {
      sel = [r, c]
      render()
      return
    }
    const [sr, sc] = sel
    if (sr === r && sc === c) {
      sel = null
      render()
      return
    }
    if (Math.abs(sr - r) + Math.abs(sc - c) !== 1) {
      sel = [r, c]
      render()
      return
    }
    swap(sr, sc, r, c)
    if (!matches().size) {
      swap(sr, sc, r, c)
      sel = null
      render()
      return
    }
    sel = null
    busy = true
    chain = 0 // start of a fresh cascade
    render()
    setTimeout(resolve, 150)
  }
  function setup() {
    g = []
    for (let r = 0; r < R; r++) {
      g.push([])
      for (let c = 0; c < C; c++) g[r].push(rnd())
    }
    for (let t = 0; t < 30; t++) {
      const m = matches()
      if (!m.size) break
      m.forEach((k) => {
        const [r, c] = k.split(',').map(Number)
        g[r][c] = rnd()
      })
    }
    sel = null
    cleared = 0
    busy = false
    done = false
    render()
  }

  root.innerHTML = `<div class="wnarr">点两颗相邻的水果交换,三连就消掉。一步步把整版 clear 干净。</div><div class="mm" data-mm></div><div class="mstat" data-mstat></div>`
  setup()
}
