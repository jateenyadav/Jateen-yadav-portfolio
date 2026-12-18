import { useEffect, useRef, useState, type ReactNode } from 'react'
import { experience, hero, modules, profile, statement, stats } from '../../data/content'
import {
  gsap,
  ScrollTrigger,
  SplitText,
  useGSAP,
  initSmoothScroll,
  destroySmoothScroll,
  getLenis,
  scrollToTarget,
  prefersReducedMotion,
} from '../../lib/motion'
import Magnetic from '../../shared/Magnetic'
import Cursor from './Cursor'
import HeroName from './HeroName'
import Preloader, { introWanted } from './Preloader'
import WorkIndex from './WorkIndex'
import Hello from './Hello'
import { scrollVelocity, startVelocity } from './velocity'

const NAV = [
  { label: 'Work', to: '#kn-work' },
  { label: 'About', to: '#kn-about' },
  { label: 'Skills', to: '#kn-skills' },
  { label: 'Experience', to: '#kn-exp' },
  { label: 'Contact', to: '#kn-contact' },
]

/** Tech the content names, with its real mark (shared with Noir: public/noir/icons). */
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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')

/** "2023-09 → NOW" → { year: 2023, span: "Sep 2023 – Now" } */
function period(when: string) {
  const [a, b] = when.split('→').map((s) => s.trim())
  const fmt = (s: string) => {
    if (/now/i.test(s)) return 'Now'
    const [y, m] = s.split('-')
    return m ? `${MONTHS[Number(m) - 1]} ${y}` : y
  }
  return { year: Number(a.slice(0, 4)), span: `${fmt(a)} – ${fmt(b)}` }
}

const stateLabel = (s: string) => (s === 'RUNNING' ? 'Now' : s === 'BOOT' ? 'Study' : s === 'PROMOTED' ? 'Hired full time' : 'Done')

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
    <span className="kn-roll">
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  )
}

function Btn({ href, children, line, onClick, ext }: { href?: string; children: ReactNode; line?: boolean; onClick?: () => void; ext?: boolean }) {
  const cls = `kn-btn${line ? ' kn-btn--line' : ''}`
  const inner = (
    <>
      <span className="kn-btn__fill" aria-hidden="true" />
      <span className="kn-btn__txt">{children}</span>
    </>
  )
  return (
    <Magnetic strength={0.3}>
      {href ? (
        <a className={cls} href={href} target={ext ? '_blank' : undefined} rel={ext ? 'noreferrer' : undefined}>
          {inner}
        </a>
      ) : (
        <button type="button" className={cls} onClick={onClick}>
          {inner}
        </button>
      )}
    </Magnetic>
  )
}

function Label({ n, children }: { n: string; children: string }) {
  return (
    <p className="kn-label">
      <i aria-hidden="true" />
      <span>{n}</span>
      {children}
    </p>
  )
}

/** The twelve-column grid, drawn as hairlines. */
function GridLines({ className = '' }: { className?: string }) {
  return (
    <div className={`kn-gridlines ${className}`} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ nav */

function Nav({ clock }: { clock: string }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  const go = (to: string) => {
    setOpen(false)
    scrollToTarget(to, 0)
  }

  const bar = useRef<HTMLElement>(null)
  // past the hero the bar turns solid, so headings never run through the links
  useEffect(() => {
    const on = () => bar.current?.classList.toggle('is-solid', window.scrollY > window.innerHeight * 0.85)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    const lenis = getLenis()
    if (open) lenis?.stop()
    else lenis?.start()
    document.documentElement.classList.toggle('kn-menu-open', open)
    if (!open) return
    const el = menu.current
    if (el && !prefersReducedMotion()) {
      gsap.fromTo(el.querySelectorAll('.kn-menu__strip'), { scaleY: 0 }, { scaleY: 1, duration: 0.7, ease: 'expo.inOut', stagger: 0.04 })
      gsap.from(el.querySelectorAll('.kn-menu__link > span'), { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.35 })
      gsap.from(el.querySelectorAll('.kn-menu__foot > *'), { opacity: 0, y: 16, duration: 0.7, ease: 'expo.out', delay: 0.6 })
    }
    el?.querySelector<HTMLButtonElement>('.kn-menu__link')?.focus()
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
      <header className="kn-nav" ref={bar}>
        <button type="button" className="kn-nav__me" onClick={() => go('#kn-top')} aria-label="Jateen Yadav, back to top">
          <Roll>Jateen Yadav</Roll>
        </button>
        <nav className="kn-nav__links" aria-label="Sections">
          {NAV.map((n, i) => (
            <button key={n.to} type="button" onClick={() => go(n.to)}>
              <sup>{pad(i + 1)}</sup>
              <Roll>{n.label}</Roll>
            </button>
          ))}
        </nav>
        <div className="kn-nav__end">
          <span className="kn-nav__clock">
            Gurugram <b>{clock}</b>
          </span>
          <a className="kn-nav__cv" href={profile.resume} target="_blank" rel="noreferrer">
            <Roll>Résumé</Roll>
          </a>
          <button ref={toggle} type="button" className="kn-nav__menu" aria-expanded={open} aria-controls="kn-menu" onClick={() => setOpen((o) => !o)}>
            <span>{open ? 'Close' : 'Menu'}</span>
          </button>
        </div>
      </header>
      {open && (
        <div className="kn-menu" id="kn-menu" ref={menu} role="dialog" aria-modal="true" aria-label="Menu">
          <div className="kn-menu__strips" aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => (
              <i className="kn-menu__strip" key={i} />
            ))}
          </div>
          <ol>
            {NAV.map((n, i) => (
              <li key={n.to}>
                <button type="button" className="kn-menu__link" onClick={() => go(n.to)}>
                  <span>
                    <sup>{pad(i + 1)}</sup>
                    {n.label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="kn-menu__foot">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <a href={profile.resume} target="_blank" rel="noreferrer">
              Résumé (PDF)
            </a>
            <span>Gurugram {clock.slice(0, 5)} IST</span>
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ skills: badge + marquee */

function Badge({ paused }: { paused: { current: boolean } }) {
  const ring = useRef<SVGGElement>(null)
  const star = useRef<SVGGElement>(null)
  const text = `${modules.map((m) => m.title).join(' · ')} · `
  useEffect(() => {
    if (prefersReducedMotion()) return
    let a = 0
    let dir = 1
    const tick = (_t: number, dt: number) => {
      if (paused.current) return
      const v = scrollVelocity()
      if (v > 30) dir = 1
      else if (v < -30) dir = -1
      a += dir * (14 + Math.min(36, Math.abs(v) / 60)) * (Math.min(dt, 50) / 1000)
      ring.current?.setAttribute('transform', `rotate(${a.toFixed(2)} 200 200)`)
      star.current?.setAttribute('transform', `rotate(${(-a * 1.6).toFixed(2)} 200 200)`)
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [paused])
  return (
    <svg className="kn-badge" viewBox="0 0 400 400" aria-hidden="true">
      <defs>
        <path id="kn-badge-path" d="M200,200 m-160,0 a160,160 0 1,1 320,0 a160,160 0 1,1 -320,0" />
      </defs>
      <circle cx="200" cy="200" r="198" className="kn-badge__disc" />
      <g ref={ring}>
        <text className="kn-badge__text">
          <textPath href="#kn-badge-path" textLength="1000" lengthAdjust="spacingAndGlyphs">
            {text.toUpperCase()}
          </textPath>
        </text>
      </g>
      <g ref={star}>
        {Array.from({ length: 6 }, (_, i) => (
          <rect key={i} x="194" y="128" width="12" height="144" className="kn-badge__star" transform={`rotate(${i * 30} 200 200)`} />
        ))}
      </g>
    </svg>
  )
}

function Marquee({ paused }: { paused: { current: boolean } }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.kn-mq__row'))
    const state = rows.map((r, i) => ({ el: r, x: 0, dir: i % 2 ? 1 : -1, w: 0 }))
    const measure = () => state.forEach((s) => (s.w = (s.el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0))
    measure()
    let skew = 0
    let boost = 1
    let sign = 1
    let inView = false
    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting))
    io.observe(el)
    const tick = (_t: number, dt: number) => {
      if (!inView) return
      const v = scrollVelocity()
      if (v > 30) sign = 1
      else if (v < -30) sign = -1
      skew += (gsap.utils.clamp(-16, 16, v / -110) - skew) * 0.12
      boost += (1 + Math.min(1.5, Math.abs(v) / 900) - boost) * 0.08
      state.forEach((s, i) => {
        if (!s.w) return
        if (!paused.current) {
          s.x += s.dir * sign * 60 * boost * (Math.min(dt, 50) / 1000)
          s.x = gsap.utils.wrap(-s.w, 0, s.x)
        }
        const k = paused.current ? 0 : skew * (i % 2 ? -1 : 1)
        s.el.style.transform = `translate3d(${s.x.toFixed(2)}px,0,0) skewX(${k.toFixed(2)}deg)`
      })
    }
    gsap.ticker.add(tick)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => {
      gsap.ticker.remove(tick)
      io.disconnect()
      ro.disconnect()
    }
  }, [paused])
  return (
    <div className="kn-mq" ref={root} aria-hidden="true">
      {[0, 1].map((r) => (
        <div className="kn-mq__row" key={r}>
          {[0, 1, 2].map((k) => (
            <ul key={k} className="kn-mq__set">
              {(r === 0 ? SKILLS : [...SKILLS].reverse()).map((s) => (
                <li key={s.name}>
                  <img src={`/noir/icons/${s.icon}.svg`} alt="" width={48} height={48} loading="lazy" data-ink={s.ink ? '' : undefined} />
                  <span>{s.name}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ page */

export default function KineticPage() {
  const root = useRef<HTMLDivElement>(null)
  const heroTl = useRef<gsap.core.Timeline | null>(null)
  const [reduce] = useState(prefersReducedMotion)
  const [intro, setIntro] = useState(() => introWanted(reduce))
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const clock = useClock()

  useEffect(() => {
    initSmoothScroll()
    const stop = startVelocity()
    const refresh = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    return () => {
      window.removeEventListener('load', refresh)
      stop()
      destroySmoothScroll()
    }
  }, [])

  useGSAP(
    () => {
      if (reduce) return

      /* hero entrance, once: grid draws, the name rises letter by letter, the bands slide in */
      const tl = gsap.timeline({ paused: true })
      tl.from('.kn-page-grid i', { scaleY: 0, duration: 1.3, ease: 'expo.inOut', stagger: { each: 0.05, from: 'start' } }, 0)
        .from('.kn-name .kn-l', { yPercent: 105, duration: 1.2, ease: 'expo.out', stagger: { each: 0.045, from: 'start' } }, 0.1)
        .from('.kn-hero__photo', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'expo.inOut' }, 0.3)
        .from('.kn-hero__photo img', { scale: 1.4, duration: 1.8, ease: 'expo.out' }, 0.4)
        .from('.kn-hero [data-rise]', { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.04 }, 0.45)
        .from('.kn-hero__cta .magnetic', { y: 30, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 }, 0.7)
        .from('.kn-nav', { yPercent: -100, opacity: 0, duration: 0.9, ease: 'expo.out' }, 0.5)
      heroTl.current = tl
      if (!introWanted(false)) tl.play(0)

      /* section headings: the words rise out of their masks, once */
      gsap.utils.toArray<HTMLElement>('.kn-h2').forEach((h) => {
        SplitText.create(h, {
          type: 'lines',
          mask: 'lines',
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, { yPercent: 105, duration: 1.1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: h, start: 'top 85%', once: true } }),
        })
      })

      /* about: the statement's lines slide in from alternating sides, scrubbed by the scroll */
      SplitText.create('.kn-statement', {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) =>
          gsap.fromTo(
            self.lines,
            // each line is wiped in from its own side and drifts a short way, so whatever is showing stays readable
            {
              xPercent: (i: number) => (i % 2 ? 14 : -14),
              clipPath: (i: number) => (i % 2 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)'),
            },
            { xPercent: 0, clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '.kn-statement', start: 'top 92%', end: 'top 58%', scrub: 0.6 } },
          ),
      })

      /* stats and experience: numbers count up, a red line sweeps across */
      gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
        const end = Number(el.dataset.count)
        const from = Number(el.dataset.from ?? 0)
        const o = { v: from }
        el.textContent = String(from)
        gsap.to(o, {
          v: end,
          duration: end > 100 ? 1.6 : 1.2,
          ease: 'expo.out',
          onUpdate: () => (el.textContent = String(Math.round(o.v))),
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        })
      })
      gsap.utils.toArray<HTMLElement>('.kn-sweep').forEach((el) => {
        gsap
          .timeline({ scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
          .fromTo(el, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.9, ease: 'expo.inOut' })
          .to(el, { scaleX: 0, transformOrigin: '100% 50%', duration: 0.9, ease: 'expo.inOut' }, '+=0.15')
      })

      /* contact: the big word rises in */
      gsap.from('.kn-hello__l', {
        yPercent: 100,
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 1.2,
        ease: 'expo.out',
        stagger: 0.06,
        scrollTrigger: { trigger: '.kn-hello', start: 'top 85%', once: true },
      })
    },
    { scope: root },
  )

  const reveal = () => heroTl.current?.play(0)
  const go = (to: string) => scrollToTarget(to, 0)

  return (
    <div className="kn" ref={root}>
      {intro && <Preloader onReveal={reveal} onDone={() => setIntro(false)} />}
      <Cursor />
      <GridLines className="kn-page-grid" />
      <a className="kn-skip" href="#kn-work">
        Skip to content
      </a>
      <Nav clock={clock} />

      <main>
        {/* ---------------------------------------------------------- hero */}
        <section className="kn-hero" id="kn-top" data-enter aria-labelledby="kn-h1">
          <div className="kn-hero__meta kn-grid">
            <span className="kn-mask kn-c1">
              <span data-rise>{profile.roles.join(' / ')}</span>
            </span>
            <span className="kn-mask kn-c2">
              <span data-rise>{profile.location}</span>
            </span>
            <span className="kn-mask kn-c3">
              <span data-rise className="kn-live">
                {profile.status}
              </span>
            </span>
            <span className="kn-mask kn-c4">
              <span data-rise>Portfolio © {new Date().getFullYear()}</span>
            </span>
          </div>

          <HeroName lines={[profile.firstName.toUpperCase(), profile.lastName.toUpperCase()]} label={profile.name} id="kn-h1" />

          <div className="kn-hero__band kn-grid">
            <p className="kn-hero__line">
              <span className="kn-mask">
                <span data-rise>{hero.line}</span>
              </span>
            </p>
            <figure className="kn-hero__photo">
              <img src={profile.portrait} alt={`Portrait of ${profile.name}`} width={640} height={640} decoding="async" />
            </figure>
            <div className="kn-hero__cta">
              <Btn href={`mailto:${profile.email}`}>Email me</Btn>
              <Btn line onClick={() => go('#kn-work')}>
                See the work
              </Btn>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- work */}
        <section className="kn-work kn-sec" id="kn-work" aria-labelledby="kn-work-h">
          <div className="kn-wrap">
            <div className="kn-head kn-grid">
              <Label n="01">Work</Label>
              <h2 className="kn-h2" id="kn-work-h">
                Five projects. Every one is live.
              </h2>
              <p className="kn-head__note">
                <span className="kn-only-fine">Hover a row to watch it run. Click to open the project.</span>
                <span className="kn-only-touch">Tap a row to see the demo, the details and the links.</span>
              </p>
            </div>
            <WorkIndex />
          </div>
        </section>

        {/* ---------------------------------------------------------- about */}
        <section className="kn-about kn-sec" id="kn-about" aria-labelledby="kn-about-h">
          <div className="kn-wrap">
            <div className="kn-head kn-grid">
              <Label n="02">About</Label>
              <h2 className="kn-sr" id="kn-about-h">
                About
              </h2>
            </div>
            <p className="kn-statement">{statement}</p>
            <ul className="kn-stats kn-grid">
              {stats.map((s) => (
                <li key={s.label}>
                  <span className="kn-sweep" aria-hidden="true" />
                  <b>
                    <span data-count={s.value}>{s.value}</span>
                    <small>{s.unit}</small>
                  </b>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------------------------------------------------------- skills */}
        <section className="kn-skills kn-sec" id="kn-skills" aria-labelledby="kn-skills-h">
          <div className="kn-wrap">
            <div className="kn-head kn-grid">
              <Label n="03">Skills</Label>
              <h2 className="kn-h2" id="kn-skills-h">
                Web, mobile, desktop, AI and 3D.
              </h2>
              <div className="kn-skills__badge">
                <Badge paused={pausedRef} />
              </div>
              <button
                type="button"
                className="kn-pause"
                aria-pressed={paused}
                onClick={() => {
                  pausedRef.current = !paused
                  setPaused(!paused)
                }}
              >
                <i aria-hidden="true" data-on={paused ? '' : undefined} />
                {paused ? 'Play the motion' : 'Pause the motion'}
              </button>
            </div>
          </div>
          <ul className="kn-sr">
            {SKILLS.map((s) => (
              <li key={s.name}>{s.name}</li>
            ))}
          </ul>
          <Marquee paused={pausedRef} />
          <div className="kn-wrap">
            <ol className="kn-mods">
              {modules.map((m, i) => (
                <li key={m.code} className="kn-mod kn-grid">
                  <span className="kn-mod__i">{pad(i + 1)}</span>
                  <h3 className="kn-mod__t">{m.title}</h3>
                  <p className="kn-mod__tag">{m.tagline}</p>
                  <p className="kn-mod__stack">{m.stack}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------------------------------------------------------- experience */}
        <section className="kn-exp kn-sec" id="kn-exp" aria-labelledby="kn-exp-h">
          <div className="kn-wrap">
            <div className="kn-head kn-grid">
              <Label n="04">Experience</Label>
              <h2 className="kn-h2" id="kn-exp-h">
                Where I’ve worked and studied.
              </h2>
            </div>
            <ol className="kn-jobs">
              {experience.map((e) => {
                const p = period(e.when)
                return (
                  <li key={e.when} className="kn-job kn-grid" data-state={e.state}>
                    <span className="kn-sweep" aria-hidden="true" />
                    <p className="kn-job__y" aria-hidden="true">
                      <span data-count={p.year} data-from={p.year - 40}>
                        {p.year}
                      </span>
                    </p>
                    <div className="kn-job__head">
                      <p className="kn-job__when">
                        {p.span}
                        <span data-state={e.state}>{stateLabel(e.state)}</span>
                      </p>
                      <h3 className="kn-job__role">{e.role}</h3>
                      <p className="kn-job__co">{e.company}</p>
                    </div>
                    <ul className="kn-job__pts">
                      {e.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* ---------------------------------------------------------- contact */}
        <section className="kn-contact" id="kn-contact" aria-labelledby="kn-contact-h">
          <GridLines className="kn-contact__grid" />
          <div className="kn-wrap kn-contact__in">
            <div className="kn-head kn-grid">
              <Label n="05">Contact</Label>
              <p className="kn-contact__ask">Got a role or a product in mind? Write to me.</p>
            </div>
            <Hello word="Hello" id="kn-contact-h" />
            <a className="kn-mail" href={`mailto:${profile.email}`} data-cursor="Write">
              <span>{profile.email}</span>
            </a>
            <div className="kn-contact__row kn-grid">
              <div className="kn-contact__btns">
                <Btn href={profile.resume} ext>
                  Download résumé
                </Btn>
                {profile.socials.map((s) => (
                  <Btn key={s.href} href={s.href} line ext>
                    {s.label}
                  </Btn>
                ))}
              </div>
              <p className="kn-clock">
                <span>Local time, Gurugram</span>
                <b>{clock}</b>
                <span>IST · UTC+5:30</span>
              </p>
            </div>
          </div>
          <footer className="kn-wrap kn-foot">
            <span>
              © {new Date().getFullYear()} {profile.name}
            </span>
            <span className="kn-hide-sm">Set in Archivo and Martian Mono.</span>
            <button type="button" className="kn-link" onClick={() => scrollToTarget(0)}>
              <Roll>Back to top</Roll> <span aria-hidden="true">↑</span>
            </button>
          </footer>
        </section>
      </main>
    </div>
  )
}
