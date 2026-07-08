import { useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react'

/**
 * A nostalgic floating popup window: retro title bar, draggable by the bar, and a
 * close button that (optionally) dodges the cursor like an old-web ad.
 */
export function PopupWindow({
  title,
  onClose,
  dodgeClose = false,
  offset = 0,
  children,
}: {
  title: ReactNode
  onClose: () => void
  dodgeClose?: boolean
  offset?: number
  children: ReactNode
}) {
  const [pos, setPos] = useState(() => ({
    x: Math.max(8, Math.round(window.innerWidth / 2 - 190) + offset),
    y: 70 + offset,
  }))
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  const [dodge, setDodge] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const dodges = useRef(0)

  function onBarDown(e: ReactPointerEvent) {
    // don't start a drag when pressing the close button (else the click is eaten)
    if ((e.target as HTMLElement).closest('.popwin-x')) return
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function onBarMove(e: ReactPointerEvent) {
    if (!drag.current) return
    setPos({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy })
  }
  function onBarUp() {
    drag.current = null
  }

  function onCloseHover() {
    // a light gag: dodge twice, then return home so it's easy to close
    if (!dodgeClose || dodges.current >= 2) {
      setDodge({ x: 0, y: 0 })
      return
    }
    dodges.current++
    setDodge({ x: (Math.random() - 0.5) * 70, y: (Math.random() - 0.5) * 18 })
  }

  return (
    <div className="popwin" style={{ left: pos.x, top: pos.y }}>
      <div className="popwin-bar" onPointerDown={onBarDown} onPointerMove={onBarMove} onPointerUp={onBarUp}>
        <span className="popwin-title">{title}</span>
        <button
          className="popwin-x"
          style={{ transform: `translate(${dodge.x}px, ${dodge.y}px)` }}
          onMouseEnter={onCloseHover}
          onClick={onClose}
          aria-label="close"
        >
          ×
        </button>
      </div>
      <div className="popwin-body">{children}</div>
    </div>
  )
}
