import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import { archive, experience, hero, modules, profile, projects, statement, stats } from '../../data/content'
import { gsap, ScrollTrigger, useGSAP, initSmoothScroll, destroySmoothScroll, getLenis, scrollToTarget, prefersReducedMotion } from '../../lib/motion'
import Magnetic from '../../shared/Magnetic'
import ProjectMedia from '../../shared/ProjectMedia'
import { hasWebGL } from '../../shared/stage'
import { currentMode, useColorMode } from '../../theme/mode'
import Cursor from './Cursor'
import { createHall, type HallApi } from './scene'

const N = projects.length
const pad = (n: number) => String(n).padStart(2, '0')
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

const NAV = [
  { label: 'Works', to: 'works' },
  { label: 'About', to: '#gl-about' },
  { label: 'Skills', to: '#gl-skills' },
  { label: 'Experience', to: '#gl-exp' },
  { label: 'Contact', to: '#gl-contact' },
]

/** Tech the content names, with its real mark (the icons Noir fetched into public/noir/icons). */
const SKILLS: { name: string; icon: string; ink?: boolean }[] = [
  { name: 'React', icon: 'react' },
  { name: 'Next.js', icon: 'nextjs', ink: true },
  { name: 'TypeScript', icon: 'typescript' },
  { name: 'Flutter', icon: 'flutter' },
  { name: 'Dart', icon: 'dart' },
  { name: 'Kotlin', icon: 'kotlin' },
  { name: 'Electron', icon: 'electron' },
  { name: 'Node.js', icon: 'nodejs' },
  { name: 'MongoDB', icon: 'mongodb' },
  { name: 'Redux', icon: 'redux' },
  { name: 'AWS Bedrock', icon: 'aws' },
  { name: 'LangChain', icon: 'langchain', ink: true },
  { name: 'MCP', icon: 'mcp', ink: true },
  { name: 'Gemini', icon: 'gemini' },
  { name: 'Three.js', icon: 'threejs', ink: true },
  { name: 'Python', icon: 'python' },
  { name: 'PyTorch', icon: 'pytorch' },
  { name: 'Hugging Face', icon: 'hugging-face' },
  { name: 'Prisma', icon: 'prisma', ink: true },
]

const INTRO_KEY = 'jy-gallery-intro'

function introWanted() {
  if (prefersReducedMotion()) return false
  try {
    return !window.sessionStorage.getItem(INTRO_KEY)
  } catch {
    return false
  }
}

/** The 3D hall needs WebGL, motion and a screen wide enough to stand back from the wall. */
const HALL_MQ = '(min-width: 900px) and (min-height: 560px)'
function hallWanted() {
  return !prefersReducedMotion() && window.matchMedia(HALL_MQ).matches && hasWebGL()
}

/** Live local time in Gurugram, ticking each second. */
function useClock() {
  const fmt = useRef(new Intl.DateTimeFormat('en-GB', { timeZone: profile.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }))
  const [now, setNow] = useState(() => fmt.current.format(new Date()))
  useEffect(() => {
    const id = window.setInterval(() => setNow(fmt.current.format(new Date())), 1000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

/** Text that rolls up to a copy of itself on hover. */
function Roll({ children }: { children: string }) {
  return (
    <span className="gl-roll">
      <span className="gl-roll__a">{children}</span>
      <span className="gl-roll__b" aria-hidden="true">
        {children}
      </span>
    </span>
  )
}

function Btn({ href, children, ghost, onClick, ext, cursor }: { href?: string; children: string; ghost?: boolean; onClick?: () => void; ext?: boolean; cursor?: string }) {
  const cls = `gl-btn${ghost ? ' gl-btn--ghost' : ''}`
  const inner = (
    <>
      <span className="gl-btn__fill" aria-hidden="true" />
      <span className="gl-btn__txt">
        <Roll>{children}</Roll>
      </span>
    </>
  )
  return (
    <Magnetic strength={0.25}>
      {href ? (
        <a className={cls} href={href} target={ext ? '_blank' : undefined} rel={ext ? 'noreferrer' : undefined} data-cursor={cursor}>
          {inner}
        </a>
      ) : (
        <button type="button" className={cls} onClick={onClick} data-cursor={cursor}>
          {inner}
        </button>
      )}
    </Magnetic>
  )
}

/* ------------------------------------------------------------------ preloader */

function Preloader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)

  useGSAP(
    () => {
      const el = root.current
      if (!el) return
      getLenis()?.stop()
      document.documentElement.classList.add('gl-locked')
      const wait = (src: string) =>
        new Promise<void>((res) => {
          const im = new Image()
          im.onload = im.onerror = () => res()
          im.src = src
        })
      const assets = [profile.portrait, ...projects.flatMap((p) => (p.image ? [p.image] : []))]
      let loaded = 0
      const each = assets.map((a) => wait(a).then(() => void loaded++))
      const fonts = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve()
      const ready = Promise.race([Promise.all([...each, fonts]), new Promise((r) => window.setTimeout(r, 3500))])

      const light = { x: -18, y: 30, r: 9, g: 0 }
      const paint = () => {
        el.style.setProperty('--x', `${light.x}%`)
        el.style.setProperty('--y', `${light.y}%`)
        el.style.setProperty('--r', `${light.r}vmax`)
        el.style.setProperty('--g', String(light.g))
      }
      paint()
      const count = { v: 0 }
      const show = () => {
        if (num.current) num.current.textContent = pad(Math.min(99, Math.round(count.v)))
      }

      const tl = gsap.timeline()
      tl.to(light, { x: 50, y: 46, r: 17, duration: 1.7, ease: 'power3.inOut', onUpdate: paint }, 0.15)
        .from('.gl-pre__line > span', { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.08 }, 0.55)
        .from('.gl-pre__name', { opacity: 0, y: 30, filter: 'blur(10px)', duration: 1.4, ease: 'expo.out' }, 0.7)
        .from('.gl-pre__foot > *', { opacity: 0, y: 12, duration: 0.8, ease: 'expo.out', stagger: 0.06 }, 0.4)
        .to(count, { v: 80, duration: 1.8, ease: 'power2.inOut', onUpdate: show }, 0.2)
        .add(() => {
          tl.pause()
          ready.then(() => tl.resume())
        })
        .to(count, { v: 100, duration: 0.4, ease: 'power2.out', onUpdate: () => num.current && (num.current.textContent = pad(Math.round(count.v))) })
        // lights on: the spot opens to fill the room, the type steps back
        .to('.gl-pre__copy, .gl-pre__foot', { opacity: 0, duration: 0.5, ease: 'power2.in' }, '+=0.2')
        .to(light, { r: 160, g: 1, duration: 1.1, ease: 'expo.in', onUpdate: paint }, '<0.1')
        .add(() => onReveal(), '-=0.15')
        .to(el, { opacity: 0, duration: 0.9, ease: 'power2.out' })
        .add(() => {
          document.documentElement.classList.remove('gl-locked')
          getLenis()?.start()
          try {
            window.sessionStorage.setItem(INTRO_KEY, '1')
          } catch {
            // the intro just plays again next time
          }
          onDone()
        })
      return () => {
        document.documentElement.classList.remove('gl-locked')
        getLenis()?.start()
      }
    },
    { scope: root },
  )

  return (
    <div className="gl-pre" ref={root} aria-hidden="true">
      <div className="gl-pre__beam" />
      <div className="gl-pre__copy">
        <p className="gl-pre__line">
          <span>An exhibition of selected works</span>
        </p>
        <p className="gl-pre__name">
          Jateen <em>Yadav</em>
        </p>
        <p className="gl-pre__line">
          <span>Web · Mobile · Desktop · AI</span>
        </p>
      </div>
      <div className="gl-pre__foot">
        <span>Hanging the works</span>
        <span className="gl-pre__num" ref={num}>
          00
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ nav */

function Nav({ clock, go }: { clock: string; go: (to: string) => void }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  const pick = (to: string) => {
    setOpen(false)
    go(to)
  }

  useEffect(() => {
    const lenis = getLenis()
    if (open) lenis?.stop()
    else lenis?.start()
    document.documentElement.classList.toggle('gl-menu-open', open)
    if (!open) return
    const el = menu.current
    if (el && !prefersReducedMotion()) {
      gsap.fromTo(el, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'expo.inOut' })
      gsap.from(el.querySelectorAll('.gl-menu__link > span'), { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.25 })
    }
    el?.querySelector<HTMLButtonElement>('button')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])

  return (
    <>
      <header className="gl-nav" data-enter>
        <button type="button" className="gl-nav__me" onClick={() => pick('top')} aria-label="Jateen Yadav, back to the entrance">
          <span className="gl-nav__mark" aria-hidden="true">
            J<i>Y</i>
          </span>
          <span className="gl-nav__nm">Jateen Yadav</span>
        </button>
        <nav className="gl-nav__links" aria-label="Sections">
          {NAV.map((n) => (
            <button key={n.to} type="button" onClick={() => pick(n.to)}>
              <Roll>{n.label}</Roll>
            </button>
          ))}
        </nav>
        <div className="gl-nav__end">
          <span className="gl-nav__clock">
            Gurugram <b>{clock.slice(0, 5)}</b>
          </span>
          <a className="gl-nav__cv" href={profile.resume} target="_blank" rel="noreferrer">
            <Roll>Résumé</Roll>
          </a>
          <button ref={toggle} type="button" className="gl-nav__menu" aria-expanded={open} aria-controls="gl-menu" onClick={() => setOpen((o) => !o)}>
            <span>{open ? 'Close' : 'Menu'}</span>
            <i aria-hidden="true" />
          </button>
        </div>
      </header>
      {open && (
        <div className="gl-menu" id="gl-menu" ref={menu} role="dialog" aria-modal="true" aria-label="Menu">
          <ol>
            {NAV.map((n, i) => (
              <li key={n.to}>
                <button type="button" className="gl-menu__link" onClick={() => pick(n.to)}>
                  <span>
                    <small>{pad(i + 1)}</small>
                    {n.label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="gl-menu__foot">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <span>Gurugram {clock.slice(0, 5)} IST</span>
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ title wall (the hero) */

function TitleWall({ onWalk, wallRef, framed }: { onWalk: () => void; wallRef?: MutableRefObject<HTMLDivElement | null>; framed?: boolean }) {
  return (
    <div className="gl-wall" ref={wallRef}>
      <div className="gl-wall__text">
        <p className="gl-wall__kick gl-mask">
          <span data-rise>Selected works, 2023 — now</span>
        </p>
        <h1 className="gl-wall__h1" id="gl-h1">
          <span className="gl-mask">
            <span data-rise>Jateen</span>
          </span>{' '}
          <span className="gl-mask">
            <em data-rise>Yadav</em>
          </span>
        </h1>
        <p className="gl-wall__roles gl-mask">
          <span data-rise>{profile.roles.join(' · ')} engineer</span>
        </p>
        <p className="gl-wall__line">
          <span data-fade>{hero.line}</span>
        </p>
        <div className="gl-wall__cta" data-fade>
          <Btn onClick={onWalk} cursor="">
            Walk through the works
          </Btn>
          <Btn ghost href={`mailto:${profile.email}`}>
            Email me
          </Btn>
        </div>
        <p className="gl-wall__meta" data-fade>
          <span>{profile.location}</span>
          <span className="gl-live">{profile.status}</span>
        </p>
      </div>
      {framed && (
        <figure className="gl-wall__print" data-fade>
          <img src={profile.portrait} alt={`Portrait of ${profile.name}`} width={720} height={720} />
        </figure>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ the 3D hall */

function Hall({ api, onOpen, onFail, onWalk }: { api: MutableRefObject<HallApi | null>; onOpen: (i: number) => void; onFail: () => void; onWalk: () => void }) {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const wall = useRef<HTMLDivElement | null>(null)
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const room = useRef<HTMLSpanElement>(null)
  const roomTitle = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const hint = useRef<HTMLParagraphElement>(null)
  const openRef = useRef(onOpen)
  openRef.current = onOpen
  const failRef = useRef(onFail)
  failRef.current = onFail
  const mode = useColorMode()

  useEffect(() => {
    const st = stage.current
    const cv = canvas.current
    const sec = section.current
    if (!st || !cv || !sec) return
    let lastRoom = -9
    let lastBelow: boolean | null = null
    const h = createHall({
      canvas: cv,
      host: st,
      works: projects.map((p) => ({ title: p.title, image: p.image, video: p.video })),
      portrait: profile.portrait,
      lite: window.matchMedia('(pointer: coarse)').matches,
      getVelocity: () => getLenis()?.velocity ?? 0,
      onHover: (i) => {
        st.dataset.cursor = i === null ? 'Drag' : 'View'
        st.dataset.cursorTitle = i === null ? '' : projects[i].title
        st.dataset.hover = i === null ? '' : String(i)
        labels.current.forEach((l, k) => l?.classList.toggle('is-hot', k === i))
        window.dispatchEvent(new Event('gl-cursor'))
      },
      onSelect: (i) => openRef.current(i),
      onFrame: (f) => {
        const w = wall.current
        if (w) {
          const a = (1 - smooth(0.04, 0.42, f.p + 1)) * (1 - f.focus)
          w.style.opacity = a.toFixed(3)
          w.style.transform = `translate3d(${(-(f.p + 1) * 16).toFixed(2)}vw,0,0)`
          w.style.visibility = a < 0.01 ? 'hidden' : 'visible'
        }
        f.labels.forEach((L, i) => {
          const el = labels.current[i]
          if (!el) return
          el.style.transform = `translate3d(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px,0)`
          el.style.opacity = L.alpha.toFixed(3)
          el.classList.toggle('is-off', L.alpha < 0.1)
          if (lastBelow !== L.below && i === N - 1) lastBelow = L.below
          el.dataset.below = L.below ? 'true' : 'false'
        })
        const r = Math.round(clamp(f.p, -1, N - 1))
        if (r !== lastRoom) {
          lastRoom = r
          if (room.current) room.current.textContent = r < 0 ? 'Entrance' : `Room ${pad(r + 1)}`
          if (roomTitle.current) roomTitle.current.textContent = r < 0 ? 'Title wall' : projects[r].title
        }
        if (bar.current) bar.current.style.transform = `scaleX(${clamp((f.p + 1) / N, 0, 1).toFixed(4)})`
        if (hint.current) hint.current.style.opacity = String(1 - smooth(-0.95, -0.6, f.p))
      },
    })
    if (!h) {
      failRef.current()
      return
    }
    api.current = h
    h.setMode(currentMode())
    st.dataset.cursor = 'Drag'
    const trig = ScrollTrigger.create({
      trigger: sec,
      start: 'top top',
      end: () => `+=${N * window.innerHeight}`,
      invalidateOnRefresh: true,
      onUpdate: (self) => h.setWalk(-1 + self.progress * N),
      onRefresh: (self) => h.setWalk(-1 + self.progress * N),
    })
    h.setWalk(-1 + trig.progress * N)
    return () => {
      trig.kill()
      h.dispose()
      api.current = null
    }
  }, [api])

  // light / dark: the room changes its colours in place (no remount, the walk and intro keep going)
  useLayoutEffect(() => {
    api.current?.setMode(mode)
  }, [api, mode])

  const toWork = (i: number) => {
    const sec = section.current
    if (!sec) return
    const top = sec.getBoundingClientRect().top + window.scrollY
    scrollToTarget(top + (i + 1) * window.innerHeight)
  }

  return (
    <section className="gl-hall" id="gl-works" ref={section} aria-labelledby="gl-h1" style={{ ['--n' as string]: N }}>
      <div className="gl-stage" ref={stage}>
        <div className="gl-stage__inner">
          <canvas className="gl-stage__gl" ref={canvas} aria-hidden="true" />
          <TitleWall onWalk={onWalk} wallRef={wall} />
          <h2 className="gl-sr">The works</h2>
          {projects.map((p, i) => (
            <div
              key={p.id}
              className="gl-label is-off"
              ref={(el) => {
                labels.current[i] = el
              }}
            >
              <div className="gl-label__card">
                <p className="gl-label__no">
                  No. {p.index} <span>of {pad(N)}</span>
                </p>
                <h3 className="gl-label__t">{p.title}</h3>
                <p className="gl-label__kind">{p.kind}</p>
                <p className="gl-label__med">
                  <span>Medium</span> {p.stack.join(', ')}
                </p>
                <p className="gl-label__st">
                  <span className="gl-live">{p.status}</span>
                </p>
                <button
                  type="button"
                  className="gl-label__btn"
                  onClick={() => onOpen(i)}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(':focus-visible')) toWork(i)
                  }}
                >
                  <Roll>View the work</Roll>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          ))}
          <div className="gl-hud" aria-hidden="true">
            <p className="gl-hud__room">
              <span ref={room}>Entrance</span>
              <b ref={roomTitle}>Title wall</b>
            </p>
            <span className="gl-hud__bar">
              <span ref={bar} />
            </span>
            <p className="gl-hud__hint" ref={hint}>
              Scroll to walk · Drag to look around
            </p>
          </div>
          <div className="gl-stage__shade" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ the designed HTML gallery (phones, reduced motion, no WebGL) */

function Rooms({ onOpen, onWalk }: { onOpen: (i: number) => void; onWalk: () => void }) {
  return (
    <>
      <section className="gl-entry" id="gl-top" aria-labelledby="gl-h1">
        <TitleWall onWalk={onWalk} framed />
      </section>
      <section className="gl-rooms" id="gl-works" aria-labelledby="gl-rooms-h">
        <div className="gl-wrap">
          <header className="gl-rooms__head">
            <h2 className="gl-kick" id="gl-rooms-h">
              <span>01</span> The works
            </h2>
            <p className="gl-rooms__note">Five rooms, one work in each. Every screen is the real app running.</p>
          </header>
          <ol className="gl-rooms__list">
            {projects.map((p, i) => (
              <li key={p.id} className="gl-room">
                <p className="gl-room__no">Room {pad(i + 1)}</p>
                <div className="gl-room__wall">
                  <span className="gl-room__spot" aria-hidden="true" />
                  <button type="button" className="gl-room__frame" onClick={() => onOpen(i)} data-cursor="View" aria-label={`${p.title}, view the work`}>
                    <span className="gl-room__zoom">
                      <ProjectMedia p={p} alt="" />
                    </span>
                    <span className="gl-room__dark" aria-hidden="true" />
                  </button>
                </div>
                <div className="gl-room__card">
                  <h3 className="gl-label__t">{p.title}</h3>
                  <p className="gl-label__kind">{p.kind}</p>
                  <p className="gl-room__sum">{p.summary}</p>
                  <p className="gl-label__med">
                    <span>Medium</span> {p.stack.join(', ')}
                  </p>
                  <p className="gl-label__st">
                    <span className="gl-live">{p.status}</span>
                  </p>
                  <div className="gl-room__links">
                    <button type="button" className="gl-link" onClick={() => onOpen(i)}>
                      <Roll>Details</Roll> <span aria-hidden="true">→</span>
                    </button>
                    {p.links.map((l) => (
                      <a key={l.href} className="gl-link" href={l.href} target="_blank" rel="noreferrer">
                        <Roll>{l.label}</Roll> <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ the detail panel */

function Detail({ index, onStep, onClosed, media, panelRef }: { index: number; onStep: (i: number) => void; onClosed: () => void; media: boolean; panelRef: MutableRefObject<(() => void) | null> }) {
  const root = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const p = projects[index]
  const leaving = useRef(false)
  const first = useRef(true)
  // the page re-renders every second (the clock): keep the open effect from re-running
  const closedRef = useRef(onClosed)
  closedRef.current = onClosed

  const close = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    const el = root.current
    const done = () => closedRef.current()
    if (!el || prefersReducedMotion()) return done()
    gsap
      .timeline({ onComplete: done })
      .to(el.querySelectorAll('[data-in]'), { yPercent: -30, opacity: 0, duration: 0.3, ease: 'power2.in', stagger: 0.015 })
      .to(el.querySelector('.gl-detail__panel'), { clipPath: 'inset(0% 0% 0% 100%)', duration: 0.6, ease: 'expo.in' }, 0.05)
      .to(el.querySelector('.gl-detail__veil'), { opacity: 0, duration: 0.5 }, 0.2)
  }, [])
  panelRef.current = close

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const back = document.activeElement as HTMLElement | null
    getLenis()?.stop()
    document.documentElement.classList.add('gl-detail-open')
    closeBtn.current?.focus({ preventScroll: true })
    let tl: gsap.core.Timeline | null = null
    if (!prefersReducedMotion()) {
      tl = gsap.timeline()
      tl.fromTo(el.querySelector('.gl-detail__veil'), { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0)
        .fromTo(el.querySelector('.gl-detail__curtain'), { scaleX: 0, transformOrigin: '100% 50%' }, { scaleX: 1, duration: 0.6, ease: 'expo.inOut' }, 0)
        .set(el.querySelector('.gl-detail__panel'), { clipPath: 'inset(0% 0% 0% 0%)' })
        .to(el.querySelector('.gl-detail__curtain'), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.7, ease: 'expo.inOut' })
        .from(el.querySelectorAll('[data-in]'), { yPercent: 60, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.04 }, '-=0.45')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'Tab') {
        const f = Array.from(el.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter((n) => n.offsetParent !== null)
        if (!f.length) return
        const a = f[0]
        const z = f[f.length - 1]
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault()
          z.focus()
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault()
          a.focus()
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      tl?.revert()
      window.removeEventListener('keydown', key)
      document.documentElement.classList.remove('gl-detail-open')
      getLenis()?.start()
      back?.focus?.({ preventScroll: true })
    }
  }, [close])

  // stepping to another work: the text changes place
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = root.current
    if (!el || prefersReducedMotion()) return
    gsap.fromTo(el.querySelectorAll('[data-in]'), { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out', stagger: 0.03 })
  }, [index])

  const prev = (index - 1 + N) % N
  const next = (index + 1) % N

  return (
    <div className="gl-detail" ref={root} role="dialog" aria-modal="true" aria-labelledby="gl-detail-t">
      <button type="button" className="gl-detail__veil" onClick={close} tabIndex={-1} aria-hidden="true" data-cursor="Close" />
      <div className="gl-detail__panel" style={prefersReducedMotion() ? undefined : { clipPath: 'inset(0% 0% 0% 100%)' }}>
        <div className="gl-detail__top">
          <p className="gl-detail__no" data-in>
            Room {pad(index + 1)} <span>of {pad(N)}</span>
          </p>
          <button type="button" className="gl-detail__close" ref={closeBtn} onClick={close}>
            <Roll>Close</Roll>
            <i aria-hidden="true" />
          </button>
        </div>
        <div className="gl-detail__body" data-lenis-prevent>
          {media && (
            <div className="gl-detail__media" data-in>
              <ProjectMedia p={p} key={p.id} />
            </div>
          )}
          <h2 className="gl-detail__t" id="gl-detail-t" data-in>
            {p.title}
          </h2>
          <p className="gl-detail__kind" data-in>
            {p.kind} <span className="gl-live">{p.status}</span>
          </p>
          <p className="gl-detail__sum" data-in>
            {p.summary}
          </p>
          <ul className="gl-detail__pts">
            {p.points.map((pt) => (
              <li key={pt} data-in>
                {pt}
              </li>
            ))}
          </ul>
          <div className="gl-detail__stack" data-in>
            <p>Medium</p>
            <ul>
              {p.stack.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="gl-detail__links" data-in>
            {p.links.map((l, k) => (
              <Btn key={l.href} href={l.href} ext ghost={k > 0}>
                {l.label === 'Live' ? 'Open the live app' : 'Read the code'}
              </Btn>
            ))}
          </div>
        </div>
        <div className="gl-detail__steps">
          <button type="button" className="gl-link" onClick={() => onStep(prev)}>
            <span aria-hidden="true">←</span> <Roll>{projects[prev].title}</Roll>
          </button>
          <button type="button" className="gl-link" onClick={() => onStep(next)}>
            <Roll>{projects[next].title}</Roll> <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <div className="gl-detail__curtain" aria-hidden="true" />
    </div>
  )
}

/* ------------------------------------------------------------------ about statement */

const EMPH = ['hard middle', 'one source of truth.']

function Statement() {
  const words = statement.split(' ')
  const marks = new Set<number>()
  EMPH.forEach((ph) => {
    const pw = ph.split(' ')
    for (let i = 0; i <= words.length - pw.length; i++) {
      if (pw.every((w, k) => words[i + k] === w)) pw.forEach((_, k) => marks.add(i + k))
    }
  })
  return (
    <p className="gl-statement">
      <span className="gl-sr">{statement}</span>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className={`gl-w${marks.has(i) ? ' gl-w--em' : ''}`} aria-hidden="true">
            {w}
          </span>{' '}
        </Fragment>
      ))}
    </p>
  )
}

/* ------------------------------------------------------------------ page */

export default function GalleryPage() {
  const root = useRef<HTMLDivElement>(null)
  const hallApi = useRef<HallApi | null>(null)
  const closeDetail = useRef<(() => void) | null>(null)
  const heroTl = useRef<gsap.core.Timeline | null>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const mail = useRef<HTMLAnchorElement>(null)
  const [intro, setIntro] = useState(introWanted)
  const [hall, setHall] = useState(hallWanted)
  const [open, setOpen] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const clock = useClock()

  useEffect(() => {
    initSmoothScroll()
    const refresh = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    const mq = window.matchMedia(HALL_MQ)
    const onMq = () => setHall(hallWanted())
    mq.addEventListener('change', onMq)
    return () => {
      window.removeEventListener('load', refresh)
      mq.removeEventListener('change', onMq)
      destroySmoothScroll()
    }
  }, [])

  // the email fills the width of its line, whatever the font's measure
  useLayoutEffect(() => {
    const el = mail.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = '100px'
      const lines = Array.from(el.querySelectorAll<HTMLElement>('.gl-mail__l'))
      const w = Math.max(...lines.map((l) => l.scrollWidth), 1)
      const box = el.parentElement
      if (!box) return
      const cs = getComputedStyle(box)
      const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      el.style.fontSize = `${Math.min(200, Math.floor((100 * avail) / w) - 1)}px`
    }
    fit()
    document.fonts?.ready.then(() => {
      fit()
      ScrollTrigger.refresh()
    })
    const ro = new ResizeObserver(fit)
    if (el.parentElement) ro.observe(el.parentElement)
    return () => ro.disconnect()
  }, [])

  useGSAP(
    () => {
      const reduce = prefersReducedMotion()

      /* hero: the title wall enters once (after the preloader when it plays), the camera dollies in */
      if (!reduce) {
        const tl = gsap.timeline({ paused: true })
        tl.from('.gl-wall [data-rise]', { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.07 }, 0.35)
          .from('.gl-wall [data-fade]', { opacity: 0, y: 24, duration: 1.2, ease: 'expo.out', stagger: 0.08 }, 0.7)
          .from('.gl-nav', { yPercent: -100, opacity: 0, duration: 1, ease: 'expo.out' }, 0.5)
        heroTl.current = tl
        if (!introWanted()) {
          tl.play(0)
          hallApi.current?.intro(2400)
        }
      }

      /* the about sheet slides over the hall; the hall steps back and dims under it */
      if (!reduce && hall) {
        const cover = { trigger: '.gl-about', start: 'top bottom', end: 'top top', scrub: true }
        gsap.to('.gl-stage__inner', { scale: 0.92, yPercent: -6, ease: 'none', scrollTrigger: cover })
        gsap.fromTo('.gl-stage__shade', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: cover })
      }

      /* about: the statement lights up word by word */
      if (!reduce) {
        // tweens --lit (0 dim .. 1 lit); the colours themselves come from CSS so they follow light / dark live
        gsap.fromTo(
          '.gl-statement .gl-w',
          { '--lit': 0 },
          { '--lit': 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '.gl-statement', start: 'top 80%', end: 'bottom 45%', scrub: 0.6 } },
        )
      }

      /* phones / static: each room's light comes on as it reaches the middle of the screen */
      if (!reduce && !hall) {
        gsap.utils.toArray<HTMLElement>('.gl-room').forEach((r) => {
          const st = { trigger: r, start: 'top 92%', end: 'top 35%', scrub: true }
          gsap.fromTo(r.querySelector('.gl-room__dark'), { opacity: 0.62 }, { opacity: 0, ease: 'none', scrollTrigger: st })
          gsap.fromTo(r.querySelector('.gl-room__spot'), { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: st })
        })
      }

      /* the catalogue marks the entry you're reading */
      gsap.utils.toArray<HTMLElement>('.gl-entry-c').forEach((el) => {
        ScrollTrigger.create({ trigger: el, start: 'top 62%', end: 'bottom 62%', toggleClass: { targets: el, className: 'is-on' } })
      })

      /* past the title wall the bar gets a plaster ground; over the dark contact room it turns light */
      ScrollTrigger.create({ trigger: hall ? '.gl-about' : '.gl-rooms', start: 'top 76px', endTrigger: '.gl-contact', end: 'bottom top', toggleClass: { targets: '.gl-nav', className: 'gl-nav--solid' } })
      ScrollTrigger.create({
        trigger: '.gl-contact',
        start: 'top 40px',
        end: 'bottom top',
        toggleClass: { targets: '.gl-nav', className: 'gl-nav--dark' },
      })
      ScrollTrigger.create({
        trigger: '.gl-contact',
        start: 'top 50%',
        end: 'bottom top',
        onToggle: (self) => document.documentElement.classList.toggle('gl-cursor-night', self.isActive),
      })
      return () => document.documentElement.classList.remove('gl-cursor-night')
    },
    { scope: root, dependencies: [hall], revertOnUpdate: true },
  )

  /* skills strip: drifts; the scroll direction turns it */
  useEffect(() => {
    const el = marquee.current
    if (!el || prefersReducedMotion()) return
    const row = el.querySelector<HTMLElement>('.gl-marquee__row')
    if (!row) return
    let x = 0
    let w = 0
    let dir = -1
    let boost = 1
    let inView = false
    const measure = () => (w = (row.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0)
    measure()
    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting))
    io.observe(el)
    const st = { kill: () => io.disconnect() }
    const tick = (_t: number, dt: number) => {
      if (pausedRef.current || !w || !inView) return
      const v = getLenis()?.velocity ?? 0
      if (v > 0.5) dir = -1
      else if (v < -0.5) dir = 1
      boost += (1 + Math.min(Math.abs(v), 60) * 0.03 - boost) * 0.08
      x = gsap.utils.wrap(-w, 0, x + dir * 45 * boost * (Math.min(dt, 50) / 1000))
      row.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`
    }
    gsap.ticker.add(tick)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => {
      gsap.ticker.remove(tick)
      st.kill()
      ro.disconnect()
    }
  }, [])

  const reveal = () => {
    heroTl.current?.play(0)
    hallApi.current?.intro(2600)
  }

  const hallTop = () => {
    const el = document.getElementById('gl-works')
    return el ? el.getBoundingClientRect().top + window.scrollY : 0
  }

  const go = (to: string) => {
    if (to === 'top') return scrollToTarget(0)
    if (to === 'works') return hall ? scrollToTarget(hallTop() + window.innerHeight) : scrollToTarget('#gl-works', -60)
    scrollToTarget(to, 0)
  }

  const panelShare = () => {
    const w = window.innerWidth
    return Math.min(620, Math.max(440, w * 0.42)) / w
  }

  const openWork = (i: number) => {
    setOpen(i)
    if (hall) hallApi.current?.focus(i, panelShare())
  }
  const stepWork = (i: number) => {
    setOpen(i)
    if (hall) hallApi.current?.focus(i, panelShare())
  }
  const onClosed = () => {
    const i = open
    setOpen(null)
    if (hall && i !== null) {
      // come back to the walk at the work you were looking at
      const lenis = getLenis()
      lenis?.start()
      const y = hallTop() + (i + 1) * window.innerHeight
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
      else window.scrollTo(0, y)
      hallApi.current?.focus(null)
    }
  }

  const [user, domain] = profile.email.split('@')

  return (
    <div className={`gl${hall ? ' gl--hall' : ' gl--static'}`} ref={root}>
      {intro && <Preloader onReveal={reveal} onDone={() => setIntro(false)} />}
      <Cursor />
      <a className="gl-skip" href="#gl-about">
        Skip to content
      </a>
      <Nav clock={clock} go={go} />

      <main>
        {hall ? (
          <Hall api={hallApi} onOpen={openWork} onFail={() => setHall(false)} onWalk={() => go('works')} />
        ) : (
          <Rooms onOpen={openWork} onWalk={() => go('works')} />
        )}

        {/* ---------------------------------------------------------- about */}
        <section className="gl-about gl-sec" id="gl-about" aria-labelledby="gl-about-h">
          <div className="gl-wrap">
            <h2 className="gl-kick" id="gl-about-h">
              <span>02</span> About
            </h2>
            <Statement />
            <ul className="gl-stats">
              {stats.map((s) => (
                <li key={s.label}>
                  <b>
                    {s.value}
                    <small>{s.unit}</small>
                  </b>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------------------------------------------------------- smaller works */}
        <section className="gl-more gl-sec" aria-labelledby="gl-more-h">
          <div className="gl-wrap gl-more__grid">
            <header>
              <p className="gl-kick">
                <span>03</span> Also in the collection
              </p>
              <h2 className="gl-h2" id="gl-more-h">
                Smaller works, <em>open source.</em>
              </h2>
            </header>
            <ul className="gl-more__list">
              {archive.map((a, i) => (
                <li key={a.href}>
                  <a href={a.href} target="_blank" rel="noreferrer">
                    <span className="gl-more__i">{pad(i + 1)}</span>
                    <b>{a.title}</b>
                    <span className="gl-more__n">{a.note}</span>
                    <span className="gl-more__go" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------------------------------------------------------- skills */}
        <section className="gl-skills gl-sec" id="gl-skills" aria-labelledby="gl-skills-h">
          <div className="gl-wrap gl-skills__grid">
            <header className="gl-skills__head">
              <p className="gl-kick">
                <span>04</span> Skills
              </p>
              <h2 className="gl-h2" id="gl-skills-h">
                Web, mobile, desktop, <em>AI and 3D.</em>
              </h2>
              <ol className="gl-mods">
                {modules.map((m, i) => (
                  <li key={m.code}>
                    <span className="gl-mods__i">{pad(i + 1)}</span>
                    <b>{m.title}</b>
                    <span className="gl-mods__t">{m.tagline}</span>
                    <span className="gl-mods__s">{m.stack}</span>
                  </li>
                ))}
              </ol>
            </header>
            <ul className="gl-plaques" aria-label="Tools I use">
              {SKILLS.map((s, i) => (
                <li key={s.name} className="gl-plaque">
                  <span className="gl-plaque__i">{pad(i + 1)}</span>
                  <img src={`/noir/icons/${s.icon}.svg`} alt="" width={36} height={36} loading="lazy" data-ink={s.ink ? '' : undefined} />
                  <span className="gl-plaque__n">{s.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="gl-marquee" ref={marquee} aria-hidden="true">
            <div className="gl-marquee__row">
              {[0, 1, 2].map((k) => (
                <ul key={k} className="gl-marquee__set">
                  {modules.map((m) => (
                    <li key={m.code}>
                      <em>{m.title}</em> {m.tagline}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
          <div className="gl-wrap gl-skills__foot">
            <button
              type="button"
              className="gl-link"
              aria-pressed={paused}
              onClick={() => {
                pausedRef.current = !paused
                setPaused(!paused)
              }}
            >
              <Roll>{paused ? 'Play the strip' : 'Pause the strip'}</Roll>
            </button>
          </div>
        </section>

        {/* ---------------------------------------------------------- experience: the catalogue */}
        <section className="gl-cat gl-sec" id="gl-exp" aria-labelledby="gl-exp-h">
          <div className="gl-wrap gl-cat__grid">
            <header className="gl-cat__head">
              <p className="gl-kick">
                <span>05</span> Experience
              </p>
              <h2 className="gl-h2" id="gl-exp-h">
                The <em>catalogue</em>
              </h2>
              <p className="gl-cat__note">Where I’ve worked and studied, newest first.</p>
            </header>
            <ol className="gl-cat__list">
              {experience.map((e, i) => (
                <li key={e.when} className="gl-entry-c" data-state={e.state}>
                  <span className="gl-entry-c__no">Cat. {pad(i + 1)}</span>
                  <p className="gl-entry-c__when">
                    {e.when.replace('→', '—').replace('NOW', 'now')}
                    <span>{e.state === 'RUNNING' ? 'Now' : e.state === 'BOOT' ? 'Study' : e.state === 'PROMOTED' ? 'Hired full time' : 'Done'}</span>
                  </p>
                  <h3 className="gl-entry-c__role">{e.role}</h3>
                  <p className="gl-entry-c__co">{e.company}</p>
                  <ul className="gl-entry-c__pts">
                    {e.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------------------------------------------------------- contact */}
        <footer className="gl-contact" id="gl-contact" aria-labelledby="gl-contact-h">
          <div className="gl-wrap">
            <p className="gl-kick">
              <span>06</span> Contact
            </p>
            <h2 className="gl-contact__h" id="gl-contact-h">
              Hiring, or building something? <em>Write to me.</em>
            </h2>
            <div className="gl-mail-box">
              <a className="gl-mail" href={`mailto:${profile.email}`} ref={mail} data-cursor="Write" aria-label={`Email ${profile.email}`}>
                <span className="gl-mail__l">{user}</span>
                <span className="gl-mail__l">@{domain}</span>
              </a>
            </div>
            <div className="gl-contact__row">
              <div className="gl-cta-row">
                <Btn href={`mailto:${profile.email}`}>Email me</Btn>
                <Btn href={profile.resume} ext ghost>
                  Download résumé
                </Btn>
                {profile.socials.map((s) => (
                  <Btn key={s.href} href={s.href} ghost ext>
                    {s.label}
                  </Btn>
                ))}
              </div>
              <p className="gl-contact__clock">
                <span>Local time in Gurugram</span>
                <b>{clock}</b>
                <span>IST, UTC+5:30</span>
              </p>
            </div>
          </div>
          <div className="gl-wrap gl-contact__base">
            <span>
              © {new Date().getFullYear()} {profile.name}
            </span>
            <span>Product names and logos are trademarks of their owners.</span>
            <button type="button" className="gl-link" onClick={() => scrollToTarget(0)}>
              <Roll>Back to the entrance</Roll> <span aria-hidden="true">↑</span>
            </button>
          </div>
        </footer>
      </main>

      {open !== null && <Detail index={open} onStep={stepWork} onClosed={onClosed} media={!hall} panelRef={closeDetail} />}
    </div>
  )
}

