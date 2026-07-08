import { useEffect, useRef, useState } from 'react'
import './App.css'
import { loadKb, type Kb } from './game/kb'
import { Portal } from './components/Portal'
import { GameHost } from './components/GameHost'
import { PopupWindow } from './components/PopupWindow'
import { EasterEgg } from './components/EasterEgg'
import { NarrativeGame } from './narrative/NarrativeGame'
import type { NarrativeConfig } from './narrative/engine'
import { prizeConfig } from './games/configs/prize'
import { bottleConfig } from './games/configs/bottle'
import { serviceConfig } from './games/configs/service'
import { almanacConfig } from './games/configs/almanac'
import { getGame } from './games/registry'

interface Win {
  id: number
  kind: string // 'prize' | 'bottle' | 'service' | 'almanac' | 'egg:login' | ...
}

// live LLM windows (narrative-frame driven)
const WINDOWS: Record<string, { title: string; config: NarrativeConfig; loading: string; dodge?: boolean }> = {
  prize: { title: '🎉 恭喜中奖', config: prizeConfig, loading: '正在核对你的手气……', dodge: true },
  bottle: { title: '🍾 漂流瓶', config: bottleConfig, loading: '正在从词海里打捞……' },
  service: { title: '💬 在线客服 · 小U', config: serviceConfig, loading: '小U 正在赶来……' },
  almanac: { title: '🔮 今日运势', config: almanacConfig, loading: '正在摇签……' },
}

// instant no-LLM easter eggs on decorative chrome
const EGG_TITLE: Record<string, string> = {
  login: '👤 用户登录',
  register: '📝 注册会员',
  fav: '⭐ 收藏本站',
  search: '🔍 搜索结果',
  guess: '♥ 猜你喜欢',
  visitor: '👣 访客统计',
}

// the floating dock buttons (bottom-right)
const DOCK = [
  { kind: 'bottle', icon: '🍾', label: '漂流瓶' },
  { kind: 'service', icon: '💬', label: '客服' },
  { kind: 'almanac', icon: '🔮', label: '黄历' },
]

// Vision B — hybrid portal. Hand-coded games + LLM narrative games/windows, all
// pinning vocab facts to the EVP KB by id.
export default function App() {
  const [kb, setKb] = useState<Kb | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'portal' | string>('portal')
  const [played, setPlayed] = useState<string[]>([])
  const [wins, setWins] = useState<Win[]>([])
  const [hue, setHue] = useState(0)
  const nextId = useRef(1)
  const ambient = useRef(false)

  useEffect(() => {
    loadKb().then(setKb).catch((e) => setError(String(e)))
  }, [])

  function openWindow(kind: string) {
    setWins((w) => (w.some((x) => x.kind === kind) ? w : [...w, { id: nextId.current++, kind }]))
  }
  function closeWindow(id: number) {
    setWins((w) => w.filter((x) => x.id !== id))
  }

  // ambient: a prize popup drifts in shortly after you arrive (classic old web)
  useEffect(() => {
    if (!kb || ambient.current) return
    ambient.current = true
    const t = setTimeout(() => openWindow('prize'), 4500)
    return () => clearTimeout(t)
  }, [kb])

  function onChrome(action: string) {
    if (action === 'skin') {
      setHue((h) => (h + 45) % 360)
      return
    }
    if (action === 'prize') {
      openWindow('prize')
      return
    }
    openWindow('egg:' + action)
  }

  function open(id: string) {
    setPlayed((p) => (p.includes(id) ? p : [...p, id]))
    setView(id)
  }

  if (error) return <div className="error boot-error">加载失败: {error}</div>
  if (!kb) return <div className="booting">加载 KB…</div>

  const game = view === 'portal' ? null : getGame(view)

  return (
    <>
      <div className="page" style={hue ? { filter: `hue-rotate(${hue}deg)` } : undefined}>
        {game ? (
          <GameHost game={game} kb={kb} onBack={() => setView('portal')} />
        ) : (
          <Portal onSelect={open} played={played} onChrome={onChrome} />
        )}
      </div>

      {view === 'portal' && (
        <div className="dock">
          {DOCK.map((d) => (
            <button key={d.kind} className="dock-btn" onClick={() => openWindow(d.kind)} title={d.label}>
              <span className="dock-ic">{d.icon}</span>
              <span className="dock-lb">{d.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="winlayer">
        {wins.map((w, i) => {
          const win = WINDOWS[w.kind]
          if (win) {
            return (
              <PopupWindow key={w.id} title={win.title} dodgeClose={win.dodge} offset={i * 26} onClose={() => closeWindow(w.id)}>
                <NarrativeGame kb={kb} config={win.config} loadingText={win.loading} />
              </PopupWindow>
            )
          }
          const egg = w.kind.slice(4)
          return (
            <PopupWindow key={w.id} title={EGG_TITLE[egg] ?? '✨'} offset={i * 26} onClose={() => closeWindow(w.id)}>
              <EasterEgg kb={kb} kind={egg} />
            </PopupWindow>
          )
        })}
      </div>
    </>
  )
}
