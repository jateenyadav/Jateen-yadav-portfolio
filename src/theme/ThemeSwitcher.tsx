import { useEffect, useId, useRef, useState } from 'react'
import { THEMES, themeById } from './registry'
import type { SurpriseInfo } from './surprise'
import ThemeIcon from './ThemeIcon'
import { toggleMode, useColorMode } from './mode'

type Origin = { x: number; y: number }
type Props = {
  current: string
  /** The surprise look currently on, if any. */
  surprise: SurpriseInfo | null
  onSelect: (id: string, origin: Origin) => void
  onSurprise: (origin: Origin) => void
  /** Called when the menu opens (used to prefetch the next surprise). */
  onOpen?: () => void
}

/** Floating theme picker, shared by every theme. Themes restyle it through --tsw-* variables. */
export default function ThemeSwitcher({ current, surprise, onSelect, onSurprise, onOpen }: Props) {
  const [open, setOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const lookButton = useRef<HTMLButtonElement>(null)
  const modeButton = useRef<HTMLButtonElement>(null)
  const mode = useColorMode()
  const menuId = useId()

  // Shrink to an icon while the visitor scrolls down (it floats over content), grow back on the way up.
  useEffect(() => {
    let last = window.scrollY
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const y = window.scrollY
        if (Math.abs(y - last) > 6) setCompact(y > 240 && y > last)
        last = y
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    root.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  const centre = (el: HTMLElement | null): Origin => {
    const r = el?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 }
  }
  const pick = (id: string) => {
    setOpen(false)
    onSelect(id, centre(button.current))
  }
  const newLook = () => {
    setOpen(false)
    onSurprise(centre(lookButton.current))
  }
  const currentName = surprise ? surprise.name : themeById(current).name

  return (
    <div ref={root} className="tsw" data-open={open || undefined} data-compact={(compact && !open) || undefined}>
      {open && (
        <div className="tsw__panel" id={menuId} role="menu" aria-label="Choose a theme" data-lenis-prevent>
          <p className="tsw__title">Theme</p>
          {THEMES.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="menuitemradio"
              aria-checked={t.id === current && !surprise}
              className="tsw__opt"
              onClick={() => pick(t.id)}
            >
              <span className="tsw__no" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="tsw__swatch" aria-hidden="true" style={{ ['--s1' as string]: t.swatch[0] }}>
                <ThemeIcon id={t.id} bg={t.swatch[0]} ink={t.swatch[1]} accent={t.swatch[2]} />
              </span>
              <span className="tsw__text">
                <span className="tsw__name">{t.name}</span>
                <span className="tsw__tag">{t.tagline}</span>
              </span>
              <span className="tsw__check" aria-hidden="true">
                {t.id === current && !surprise ? '✓' : ''}
              </span>
            </button>
          ))}
          {surprise && (
            <p className="tsw__now">
              Now wearing <strong>{surprise.name}</strong> · look No. {surprise.count}. Pick a theme above to go back.
            </p>
          )}
        </div>
      )}
      <div className="tsw__row">
        {current === 'assembly' && (
          <button
            ref={lookButton}
            type="button"
            className="tsw__btn tsw__btn--look"
            aria-label="New look: give the page a brand-new random style"
            title="New colours, fonts & motion. Never the same twice"
            onPointerEnter={onOpen}
            onFocus={onOpen}
            onClick={newLook}
          >
            <span className="tsw__spark" aria-hidden="true">
              ✨
            </span>
            <span className="tsw__label">New look</span>
          </button>
        )}
        <button
          ref={modeButton}
          type="button"
          className="tsw__btn tsw__btn--mode"
          aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={mode === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={() => toggleMode(centre(modeButton.current))}
        >
          <svg className="tsw__mode" viewBox="0 0 24 24" aria-hidden="true" data-mode={mode}>
            <mask id="tsw-moon">
              <rect width="24" height="24" fill="#fff" />
              <circle className="tsw__mode-bite" cx="24" cy="2" r="8" fill="#000" />
            </mask>
            <circle className="tsw__mode-core" cx="12" cy="12" r="5" mask="url(#tsw-moon)" fill="currentColor" />
            <g className="tsw__mode-rays" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 1.5v2.2M12 20.3v2.2M1.5 12h2.2M20.3 12h2.2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" />
            </g>
          </svg>
        </button>
        <button
          ref={button}
          type="button"
          className="tsw__btn"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={`Theme: ${currentName}. Change theme`}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="tsw__icon" aria-hidden="true" />
          <span className="tsw__label">Theme</span>
          <span className="tsw__current">{currentName}</span>
        </button>
      </div>
      <span className="tsw__sr" aria-live="polite">
        {surprise ? `New look: ${surprise.name}` : ''}
      </span>
    </div>
  )
}
