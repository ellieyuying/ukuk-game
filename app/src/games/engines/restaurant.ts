// 🍜 美食餐厅（叠叠乐）— random food cards are dealt one at a time; you stack them
// into 4 slots (one food type per slot). When a slot reaches the customer's
// required count, hand it out. If a new card fits nowhere and nothing can be
// served → you run out of room. Embodies pile up / fill up / hand out / run out.
import type { MountFn } from '../types'

const FOODS: [string, string][] = [
  ['🍜', '拉面'],
  ['🍕', '披萨'],
  ['🍔', '汉堡'],
  ['🍣', '寿司'],
  ['🍦', '冰淇淋'],
  ['🥟', '饺子'],
]
const SLOTS = 4
const GOAL = 5
const rnd = () => FOODS[Math.floor(Math.random() * FOODS.length)]

interface Slot {
  food: string | null
  count: number
}

export const mountRestaurant: MountFn = (root, ctx) => {
  let slots: Slot[] = []
  let current: [string, string]
  let order: { food: [string, string]; need: number }
  let served = 0
  let done = false
  const fired: Record<string, boolean> = {}
  const once = (k: string) => {
    if (!fired[k]) {
      fired[k] = true
      ctx.trigger(k)
    }
  }

  const foodOf = (f: [string, string]) => f[0]
  const newOrder = () => ({ food: rnd(), need: 2 + Math.floor(Math.random() * 2) }) // 2–3
  const servableIdx = () => slots.findIndex((s) => s.food === foodOf(order.food) && s.count >= order.need)
  const placeable = () => slots.some((s) => !s.food || s.food === foodOf(current))

  function checkStuck() {
    if (!placeable() && servableIdx() < 0) {
      done = true
      once('run-out') // 没格子可放,也没菜可上——满了
      render()
    }
  }

  function place(i: number) {
    if (done) return
    const s = slots[i]
    const cf = foodOf(current)
    if (s.food && s.food !== cf) {
      const el = root.querySelectorAll<HTMLElement>('.slot2')[i]
      el.classList.add('wrong')
      setTimeout(() => el.classList.remove('wrong'), 300)
      return
    }
    if (!s.food) {
      s.food = cf
      s.count = 1
    } else {
      s.count++
      if (s.count === 2) once('pile-up') // 同类一层层叠起来
    }
    if (slots.every((x) => x.food)) once('fill-up') // 四个格子都占上了
    current = rnd()
    render()
    checkStuck()
  }

  function serve(i: number) {
    if (done) return
    const s = slots[i]
    if (s.food !== foodOf(order.food) || s.count < order.need) return
    s.food = null
    s.count = 0
    served++
    once('hand-out') // 把这桌的菜端出去
    if (served >= 3) once('one-after-another') // 一桌接一桌地上
    if (served >= GOAL) {
      done = true
      render()
      return
    }
    order = newOrder()
    render()
  }

  function render() {
    const canServe = servableIdx()
    root.innerHTML = `
      <div class="wnarr">随机发牌,点格子把美食叠进去(一格只放同类)。堆够顾客要的数量就 hand 出去!</div>
      <div class="obub">顾客要:<b>${order.need} × ${foodOf(order.food)} ${order.food[1]}</b></div>
      <div class="cur-card">这张牌:<b>${foodOf(current)}</b>　<span class="cur-hint">点下面一个格子放入</span></div>
      <div class="slots2">
        ${slots
          .map((s, i) => {
            const servable = s.food === foodOf(order.food) && s.count >= order.need
            return `<div class="slot2${servable ? ' ok' : ''}" data-place="${i}">
              <div class="slot-food">${s.food ? s.food.repeat(Math.min(s.count, 4)) : '＋'}</div>
              <div class="slot-n">${s.food ? '×' + s.count : '空'}</div>
              ${servable ? `<button class="slot-serve" data-serve="${i}">上菜 ✓</button>` : ''}
            </div>`
          })
          .join('')}
      </div>
      <div class="sstat">${done ? (served >= GOAL ? `🎉 满意通关!共上 ${served} 桌` : `💥 格子堆满了,共上 ${served} 桌`) : `已上菜 ${served} / ${GOAL}`}</div>
      ${done ? '<button class="gb b2" data-again>↺ 再开一局</button>' : ''}`

    root.querySelectorAll<HTMLElement>('[data-place]').forEach((el) => {
      el.onclick = () => place(+el.dataset.place!)
    })
    root.querySelectorAll<HTMLElement>('[data-serve]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation()
        serve(+el.dataset.serve!)
      }
    })
    const again = root.querySelector<HTMLButtonElement>('[data-again]')
    if (again) again.onclick = setup
    void canServe
  }

  function setup() {
    slots = Array.from({ length: SLOTS }, () => ({ food: null, count: 0 }))
    order = newOrder()
    current = rnd()
    served = 0
    done = false
    render()
  }

  setup()
}
