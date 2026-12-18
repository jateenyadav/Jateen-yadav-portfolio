import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { archive, projects, type Project } from '../../data/content'
import { gsap, getLenis, isFinePointer, prefersReducedMotion } from '../../lib/motion'
import ProjectMedia from '../../shared/ProjectMedia'

const pad = (n: number) => String(n).padStart(2, '0')
const STRIPS = 12

/* ------------------------------------------------------------------ curtain */

/** Two layers of twelve strips (red, then ink) that rise over the screen and leave through the top. */
function useCurtain() {
  const ref = useRef<HTMLDivElement>(null)
  const sweep = useCallback((phase: 'cover' | 'open') => {
    const el = ref.current
    if (!el) return Promise.resolve()
    const red = el.querySelectorAll('.kn-curtain__red i')
    const ink = el.querySelectorAll('.kn-curtain__ink i')
    return new Promise<void>((done) => {
      const tl = gsap.timeline({ onComplete: done })
      if (phase === 'cover') {
        gsap.set(el, { visibility: 'visible' })
        tl.fromTo(red, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.55, ease: 'expo.inOut', stagger: { each: 0.03, from: 'start' } })
          .fromTo(ink, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.55, ease: 'expo.inOut', stagger: { each: 0.03, from: 'start' } }, 0.12)
      } else {
        tl.to(ink, { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6, ease: 'expo.inOut', stagger: { each: 0.03, from: 'end' } })
          .to(red, { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6, ease: 'expo.inOut', stagger: { each: 0.03, from: 'end' } }, 0.1)
          .set(el, { visibility: 'hidden' })
      }
    })
  }, [])
  const node = (
    <div className="kn-curtain" ref={ref} aria-hidden="true">
      <div className="kn-curtain__red">
        {Array.from({ length: STRIPS }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <div className="kn-curtain__ink">
        {Array.from({ length: STRIPS }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    </div>
  )
  return { node, sweep }
}

/* ------------------------------------------------------------------ the floating frame */

/** A frame that trails the cursor over the list and shows the hovered project's clip. */
function useFloatingFrame(enabled: boolean) {
  const frame = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const state = useRef({ on: false, active: -1 })

  useEffect(() => {
    const f = frame.current
    if (!enabled || !f) return
    const xTo = gsap.quickTo(f, 'x', { duration: 0.75, ease: 'power3.out' })
    const yTo = gsap.quickTo(f, 'y', { duration: 0.75, ease: 'power3.out' })
    let first = true
    // the frame trails the cursor but never covers the hovered title: its left edge stays
    // past the end of the title text, and its right edge inside the page margin
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const title = (e.target as Element | null)?.closest?.('.kn-row')?.querySelector('.kn-row__t')
      const w = f.offsetWidth
      const edge = Math.min(56, Math.max(16, window.innerWidth * 0.036)) // the page margin, --g
      let x = e.clientX + 40
      let y = e.clientY
      if (title) {
        const r = title.getBoundingClientRect()
        x = Math.min(Math.max(x, r.right + 32), window.innerWidth - w - edge)
        // a long title leaves no room beside it: lift the frame above the row instead
        if (x < r.right + 16) y = r.top - f.offsetHeight / 2 - 12
      } else {
        x = Math.min(x, window.innerWidth - w - edge)
      }
      if (first || !state.current.on) {
        first = false
        gsap.set(f, { x, y })
      }
      xTo(x)
      yTo(y)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [enabled])

  const show = useCallback(
    (on: boolean) => {
      const f = frame.current
      if (!enabled || !f || state.current.on === on) return
      state.current.on = on
      gsap.to(f, {
        clipPath: on ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)',
        duration: on ? 0.7 : 0.45,
        ease: on ? 'expo.out' : 'expo.in',
        overwrite: 'auto',
      })
      gsap.to(f.querySelector('.kn-frame__scale'), { scale: on ? 1 : 1.25, duration: on ? 1 : 0.45, ease: 'expo.out', overwrite: 'auto' })
      if (!on) {
        f.querySelectorAll('video').forEach((v) => v.pause())
      } else if (state.current.active >= 0) {
        f.querySelectorAll('video')[state.current.active]?.play().catch(() => {})
      }
    },
    [enabled],
  )

  const pick = useCallback(
    (i: number) => {
      const f = frame.current
      const t = track.current
      if (!enabled || !f || !t || state.current.active === i) return
      const prev = state.current.active
      state.current.active = i
      gsap.to(t, { yPercent: (-100 * i) / projects.length, duration: prev < 0 ? 0 : 0.85, ease: 'expo.out', overwrite: 'auto' })
      f.querySelectorAll('video').forEach((v, k) => {
        if (k === i) v.play().catch(() => {})
        else v.pause()
      })
    },
    [enabled],
  )

  const node = enabled ? (
    <div className="kn-frame" ref={frame} aria-hidden="true">
      <span className="kn-frame__view">View</span>
      <div className="kn-frame__scale">
        <div className="kn-frame__track" ref={track} style={{ height: `${projects.length * 100}%` }}>
          {projects.map((p) => (
            <div className="kn-frame__item" key={p.id} style={{ height: `${100 / projects.length}%` }}>
              {p.video ? (
                <video src={p.video} poster={p.image} muted loop playsInline preload="none" disablePictureInPicture tabIndex={-1} />
              ) : (
                <img src={p.image} alt="" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  ) : null
  return { node, show, pick }
}

/* ------------------------------------------------------------------ overlay */

function Overlay({ p, i, onClose, onNext }: { p: Project; i: number; onClose: () => void; onNext: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    el.scrollTop = 0
    close.current?.focus({ preventScroll: true })
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.kn-ov__t .kn-ch', { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.03, delay: 0.35 })
      gsap.from('.kn-ov__media', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'expo.inOut', delay: 0.4 })
      gsap.from('.kn-ov__media > *', { scale: 1.25, duration: 1.6, ease: 'expo.out', delay: 0.45 })
      gsap.from('.kn-ov__bar > *', { yPercent: 120, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.05, delay: 0.3 })
    }, el)
    return () => ctx.revert()
  }, [p.id])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab') return
      const el = root.current
      if (!el) return
      const items = Array.from(el.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  const next = projects[(i + 1) % projects.length]
  return (
    <div className="kn-ov" ref={root} role="dialog" aria-modal="true" aria-labelledby="kn-ov-t" data-lenis-prevent>
      <div className="kn-ov__bar">
        <span className="kn-ov__count">
          <b>{p.index}</b> / {pad(projects.length)}
        </span>
        <span className="kn-ov__kind kn-hide-sm">{p.kind}</span>
        <button type="button" className="kn-ov__next" onClick={onNext}>
          <span className="kn-roll">
            <span>Next: {next.title}</span>
            <span aria-hidden="true">Next: {next.title}</span>
          </span>
        </button>
        <button type="button" className="kn-ov__close" ref={close} onClick={onClose} aria-label={`Close ${p.title}`}>
          <span>Close</span>
          <i aria-hidden="true" />
        </button>
      </div>
      <h2 className="kn-ov__t" id="kn-ov-t" aria-label={p.title}>
        {p.title.split(' ').map((word, w, all) => (
          <span key={w}>
            <span className="kn-mask" aria-hidden="true">
              {Array.from(word).map((c, k) => (
                <span className="kn-ch" key={k}>
                  {c}
                </span>
              ))}
            </span>
            {w < all.length - 1 && ' '}
          </span>
        ))}
      </h2>
      <div className="kn-ov__media">
        <ProjectMedia p={p} />
      </div>
      <div className="kn-ov__body">
        <div className="kn-ov__main">
          <p className="kn-ov__sum">{p.summary}</p>
          <ol className="kn-ov__pts">
            {p.points.map((pt, k) => (
              <li key={pt}>
                <span>{pad(k + 1)}</span>
                {pt}
              </li>
            ))}
          </ol>
        </div>
        <aside className="kn-ov__side">
          <dl>
            <div>
              <dt>Kind</dt>
              <dd>{p.kind}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{p.status}</dd>
            </div>
            <div>
              <dt>Stack</dt>
              <dd>{p.stack.join(', ')}</dd>
            </div>
          </dl>
          <div className="kn-ov__links">
            {p.links.map((l, k) => (
              <a key={l.href} className={`kn-btn${k ? ' kn-btn--line' : ''}`} href={l.href} target="_blank" rel="noreferrer">
                <span className="kn-btn__fill" aria-hidden="true" />
                <span className="kn-btn__txt">
                  {l.label === 'Live' ? 'Open the live app' : 'Read the code'} <span aria-hidden="true">↗</span>
                </span>
              </a>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ index */

export default function WorkIndex() {
  const [fine] = useState(() => isFinePointer())
  const [reduce] = useState(() => prefersReducedMotion())
  const [open, setOpen] = useState<number | null>(null)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [hot, setHot] = useState<number | null>(null)
  const busy = useRef(false)
  const opener = useRef<HTMLElement | null>(null)
  const curtain = useCurtain()
  const frame = useFloatingFrame(fine && !reduce)

  // page scroll stops while the project is open
  useEffect(() => {
    if (open === null) return
    const lenis = getLenis()
    lenis?.stop()
    document.documentElement.classList.add('kn-locked')
    return () => {
      document.documentElement.classList.remove('kn-locked')
      lenis?.start()
    }
  }, [open])

  const swap = useCallback(
    async (next: number | null) => {
      if (busy.current) return
      busy.current = true
      frame.show(false)
      try {
        if (reduce) {
          setOpen(next)
        } else {
          await curtain.sweep('cover')
          flushSync(() => setOpen(next))
          await curtain.sweep('open')
        }
      } finally {
        busy.current = false
      }
      if (next === null) opener.current?.focus({ preventScroll: true })
    },
    [curtain, frame, reduce],
  )

  const onRow = (i: number, el: HTMLElement) => {
    if (fine) {
      opener.current = el
      swap(i)
    } else {
      setExpanded((e) => (e === i ? null : i))
    }
  }

  // inline panels on touch open with a height tween
  useLayoutEffect(() => {
    if (expanded === null || reduce) return
    const panel = document.getElementById(`kn-panel-${projects[expanded].id}`)
    if (!panel) return
    gsap.fromTo(panel, { height: 0 }, { height: 'auto', duration: 0.8, ease: 'expo.out' })
    gsap.from(panel.querySelectorAll('.kn-panel__in > *'), { y: 24, opacity: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05, delay: 0.1 })
  }, [expanded, reduce])

  return (
    <>
      <ol
        className={`kn-rows${hot !== null ? ' is-hot' : ''}`}
        onPointerLeave={() => {
          setHot(null)
          frame.show(false)
        }}
      >
        {projects.map((p, i) => {
          const isOpen = expanded === i
          return (
            <li key={p.id} className={`kn-row${hot === i ? ' is-on' : ''}${isOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="kn-row__btn"
                data-cursor={fine ? 'dot' : undefined}
                aria-haspopup={fine ? 'dialog' : undefined}
                aria-expanded={fine ? undefined : isOpen}
                aria-controls={fine ? undefined : `kn-panel-${p.id}`}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse') return
                  setHot(i)
                  frame.pick(i)
                  frame.show(true)
                }}
                onFocus={() => setHot(i)}
                onBlur={() => setHot(null)}
                onClick={(e) => onRow(i, e.currentTarget)}
              >
                <span className="kn-row__i">{p.index}</span>
                <span className="kn-row__t">{p.title}</span>
                <span className="kn-row__k">{p.kind}</span>
                <span className="kn-row__s">{p.stamp}</span>
                <span className="kn-row__go" aria-hidden="true">
                  <i />
                  <i />
                </span>
                <span className="kn-row__line" aria-hidden="true" />
              </button>
              {!fine && isOpen && (
                <div className="kn-panel" id={`kn-panel-${p.id}`}>
                  <div className="kn-panel__in">
                    <div className="kn-panel__media">
                      <ProjectMedia p={p} />
                    </div>
                    <p className="kn-panel__sum">{p.summary}</p>
                    <p className="kn-panel__meta">
                      {p.status} · {p.stack.join(', ')}
                    </p>
                    <div className="kn-panel__links">
                      {p.links.map((l, k) => (
                        <a key={l.href} className={`kn-btn${k ? ' kn-btn--line' : ''}`} href={l.href} target="_blank" rel="noreferrer">
                          <span className="kn-btn__fill" aria-hidden="true" />
                          <span className="kn-btn__txt">
                            {l.label === 'Live' ? 'Open the live app' : 'Read the code'} <span aria-hidden="true">↗</span>
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <div className="kn-more">
        <h3 className="kn-label">
          <i aria-hidden="true" /> Smaller builds
        </h3>
        <ul className="kn-more__list">
          {archive.map((a, i) => (
            <li key={a.href}>
              <a href={a.href} target="_blank" rel="noreferrer">
                <span className="kn-more__i">{pad(i + 1)}</span>
                <b>{a.title}</b>
                <span className="kn-more__n">{a.note}</span>
                <span className="kn-more__go" aria-hidden="true">
                  ↗
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      {frame.node}
      {curtain.node}
      {open !== null && <Overlay p={projects[open]} i={open} onClose={() => swap(null)} onNext={() => swap((open + 1) % projects.length)} />}
    </>
  )
}
