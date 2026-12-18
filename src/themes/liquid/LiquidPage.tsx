import { useEffect, useRef, useState } from 'react'
import { archive, experience, hero, modules, profile, projects, statement, stats } from '../../data/content'
import { gsap, ScrollTrigger, useGSAP, initSmoothScroll, destroySmoothScroll, getLenis, scrollToTarget, prefersReducedMotion, isFinePointer } from '../../lib/motion'
import { hasWebGL } from '../../shared/stage'
import ProjectMedia from '../../shared/ProjectMedia'
import Magnetic from '../../shared/Magnetic'
import { useColorMode } from '../../theme/mode'
import type { LiquidScene, Mood, TextZone } from './scene'
import type { HoverFx } from './hoverfx'

const NAV = [
  { label: 'About', to: '#lq-about' },
  { label: 'Work', to: '#lq-work' },
  { label: 'Experience', to: '#lq-exp' },
  { label: 'Contact', to: '#lq-contact' },
]

/** electric orange: the one colour on the chrome */
const ACCENT: [number, number, number] = [1.0, 0.36, 0.06]
// brightest the metal may get behind text, in screen values: small text needs more calm than display type
const ZONE_SMALL = 0.25
const ZONE_BIG = 0.45
const MAX_ZONES = 16 // matches MAX_ZONES in scene.ts

const pad = (n: number) => String(n).padStart(2, '0')

/** Every tool named in the content, once. */
const STACK = Array.from(
  new Set([...projects.flatMap((p) => p.stack), ...modules.flatMap((m) => m.stack.split(' · ').map((s) => s.trim()))].filter((s) => !/shared core/i.test(s))),
)

function Letters({ word }: { word: string }) {
  return (
    <span className="lq-word" aria-hidden="true">
      {Array.from(word).map((ch, i) => (
        <span className="lq-ch" key={i}>
          <span>{ch}</span>
        </span>
      ))}
    </span>
  )
}

function Cursor() {
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState('')
  const [on, setOn] = useState(false)

  useEffect(() => {
    if (!isFinePointer() || prefersReducedMotion()) return
    setOn(true)
    const r = ring.current!
    const d = dot.current!
    const rx = gsap.quickTo(r, 'x', { duration: 0.5, ease: 'power3.out' })
    const ry = gsap.quickTo(r, 'y', { duration: 0.5, ease: 'power3.out' })
    const dx = gsap.quickTo(d, 'x', { duration: 0.1, ease: 'power2.out' })
    const dy = gsap.quickTo(d, 'y', { duration: 0.1, ease: 'power2.out' })
    let mode = ''
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      rx(e.clientX)
      ry(e.clientY)
      dx(e.clientX)
      dy(e.clientY)
      const t = (e.target as Element | null)?.closest?.('[data-cursor], a, button')
      const next = t ? (t.getAttribute('data-cursor') ?? 'link') : ''
      if (next !== mode) {
        mode = next
        r.dataset.mode = mode
        setLabel(mode && mode !== 'link' ? mode : '')
      }
    }
    const leave = () => r.classList.add('is-gone')
    const enter = () => r.classList.remove('is-gone')
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    document.documentElement.addEventListener('pointerenter', enter)
    document.documentElement.classList.add('lq-cursor-on')
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.documentElement.removeEventListener('pointerenter', enter)
      document.documentElement.classList.remove('lq-cursor-on')
    }
  }, [])

  return (
    <div className="lq-cursor" aria-hidden="true" hidden={!on}>
      <div className="lq-cursor__ring" ref={ring}>
        <span>{label}</span>
      </div>
      <div className="lq-cursor__dot" ref={dot} />
    </div>
  )
}

export default function LiquidPage() {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const mail = useRef<HTMLAnchorElement>(null)
  const sceneRef = useRef<LiquidScene | null>(null)
  const mood = useRef<Mood>({ zoom: 1.15, dim: 0.92, sphere: 0, flow: 0.9, swirl: 0, ribbon: 0, bump: 0.6 })
  const fxCanvas = useRef<HTMLCanvasElement>(null)
  const fx = useRef<HoverFx | null>(null)
  const [webgl, setWebgl] = useState<boolean | null>(null)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  // light mode turns the chrome into liquid silver; the scene follows it live
  const mode = useColorMode()
  const lightRef = useRef(mode === 'light')
  useEffect(() => {
    lightRef.current = mode === 'light'
    sceneRef.current?.setLight(mode === 'light')
  }, [mode])

  // smooth scroll
  useEffect(() => {
    initSmoothScroll()
    const refresh = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    return () => {
      window.removeEventListener('load', refresh)
      destroySmoothScroll()
    }
  }, [])

  // the chrome
  useEffect(() => {
    let alive = true
    if (!canvas.current || !hasWebGL()) {
      setWebgl(false)
      return
    }
    const reduce = prefersReducedMotion()
    const onScroll = () => sceneRef.current?.invalidate()
    const curtains = Array.from(root.current?.querySelectorAll<HTMLElement>('.lq-curtain') ?? [])
    // every block of text that sits on the metal: small text gets a lower ceiling than display type
    const zoneEls = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-zone], [data-panel]') ?? []).map((el) => ({
      el,
      cap: el.dataset.zone === 'big' ? ZONE_BIG : ZONE_SMALL,
    }))
    const zoneBuf: TextZone[] = []
    import('./scene')
      .then(({ createLiquidScene }) => {
        if (!alive || !canvas.current) return
        const s = createLiquidScene(canvas.current, {
          mood: mood.current,
          accent: ACCENT,
          light: lightRef.current,
          scroll: () => window.scrollY,
          sphereAt: () => {
            const el = mail.current
            if (!el) return null
            const r = el.getBoundingClientRect()
            const small = window.innerWidth < 700
            const rad = small ? Math.min(window.innerWidth * 0.46, window.innerHeight * 0.3) : Math.min(window.innerWidth * 0.26, window.innerHeight * 0.34)
            return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: rad }
          },
          curtain: () => {
            const vh = window.innerHeight
            for (const el of curtains) {
              const r = el.getBoundingClientRect()
              if (r.bottom > 0 && r.top < vh) return { top: r.top, bottom: r.bottom }
            }
            return null
          },
          zones: () => {
            const vw = window.innerWidth
            const vh = window.innerHeight
            zoneBuf.length = 0
            for (const z of zoneEls) {
              const r = z.el.getBoundingClientRect()
              if (r.width < 1 || r.bottom < -100 || r.top > vh + 100 || r.right < -100 || r.left > vw + 100) continue
              zoneBuf.push({ x0: r.left - 10, y0: r.top - 8, x1: r.right + 10, y1: r.bottom + 8, cap: z.cap })
              if (zoneBuf.length === MAX_ZONES) break
            }
            return zoneBuf
          },
        })
        sceneRef.current = s
        setWebgl(Boolean(s))
        if (s && reduce) window.addEventListener('scroll', onScroll, { passive: true })
      })
      .catch(() => alive && setWebgl(false))
    return () => {
      alive = false
      window.removeEventListener('scroll', onScroll)
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  // project demos turn liquid under the hand (fine pointers, motion on, WebGL on)
  useEffect(() => {
    if (!webgl || !fxCanvas.current || !isFinePointer() || prefersReducedMotion()) return
    let alive = true
    import('./hoverfx').then(({ createHoverFx }) => {
      if (alive && fxCanvas.current) fx.current = createHoverFx(fxCanvas.current)
    })
    return () => {
      alive = false
      fx.current?.dispose()
      fx.current = null
    }
  }, [webgl])

  // the name: letters thin out near the cursor, as if the heat reached them
  useEffect(() => {
    const host = root.current
    if (!host || !isFinePointer() || prefersReducedMotion()) return
    const chars = Array.from(host.querySelectorAll<HTMLElement>('.lq-name .lq-ch'))
    const inner = chars.map((c) => c.firstElementChild as HTMLElement)
    let boxes: DOMRect[] = []
    const measure = () => {
      // fix each letter's box at full weight so thinning never shifts the line
      chars.forEach((c) => (c.style.width = ''))
      inner.forEach((s) => (s.style.fontVariationSettings = ''))
      chars.forEach((c) => (c.style.width = `${c.getBoundingClientRect().width}px`))
      boxes = chars.map((c) => c.getBoundingClientRect())
    }
    const weights = chars.map(() => 900)
    const target = chars.map(() => 900)
    let raf = 0
    let mx = -9999
    let my = -9999
    const tick = () => {
      raf = 0
      let busy = false
      const sy = window.scrollY
      boxes.forEach((b, i) => {
        const cx = b.left + b.width / 2
        const cy = b.top + b.height / 2 - (sy - measuredAt)
        const d = Math.hypot(mx - cx, my - cy)
        const reach = Math.max(180, b.height * 1.2)
        const k = Math.max(0, 1 - d / reach)
        target[i] = 900 - 780 * k * k * (3 - 2 * k)
        weights[i] += (target[i] - weights[i]) * 0.18
        if (Math.abs(target[i] - weights[i]) > 0.5) busy = true
        inner[i].style.fontVariationSettings = `'wght' ${weights[i].toFixed(0)}`
      })
      if (busy) raf = requestAnimationFrame(tick)
    }
    let measuredAt = 0
    const remeasure = () => {
      measure()
      measuredAt = window.scrollY
    }
    const move = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const t = window.setTimeout(remeasure, 50)
    document.fonts?.ready.then(remeasure)
    window.addEventListener('resize', remeasure)
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.clearTimeout(t)
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', remeasure)
      window.removeEventListener('pointermove', move)
    }
  }, [])

  useGSAP(
    () => {
      const reduce = prefersReducedMotion()
      const m = mood.current
      const scrub = reduce ? true : 0.8
      const inv = () => sceneRef.current?.invalidate()

      // the metal changes with each chapter
      const moodAt = (sel: string, to: Partial<Mood>, start = 'top bottom', end = 'top 20%') => {
        const el = root.current?.querySelector(sel)
        if (!el) return
        gsap.to(m, { ...to, ease: 'none', immediateRender: false, onUpdate: inv, scrollTrigger: { trigger: el, start, end, scrub } })
      }
      // hero: big calm folds · about: slower, dimmer · work: the metal turns into a whirlpool ·
      // tools: combed into satin bands · experience: settles · contact: pulls into a ball
      moodAt('#lq-about', { zoom: 1.0, dim: 0.78, flow: 0.7, bump: 0.9 })
      moodAt('#lq-work', { zoom: 1.7, dim: 0.5, flow: 0.6, swirl: 1, bump: 1 }, 'top bottom', 'top top')
      moodAt('#lq-stack', { zoom: 1.15, dim: 0.95, flow: 1.1, swirl: 0, ribbon: 1 }, 'top bottom', 'top 30%')
      moodAt('#lq-exp', { zoom: 1.6, dim: 0.62, flow: 0.7, ribbon: 0, bump: 0.85 })
      moodAt('#lq-contact', { zoom: 1.4, dim: 1, flow: 0.9, bump: 1 }, 'top bottom', 'top top')
      const fin = root.current?.querySelector('#lq-contact')
      if (fin) {
        gsap.to(m, {
          sphere: 1,
          ease: 'none',
          immediateRender: false,
          onUpdate: inv,
          scrollTrigger: { trigger: fin, start: 'top 40%', end: 'top -55%', scrub },
        })
      }

      // once the page moves, the nav becomes a frosted bar so nothing scrolls under it unreadably
      const nav = root.current?.querySelector('.lq-nav')
      if (nav) {
        ScrollTrigger.create({
          trigger: '#lq-top',
          start: 'top+=24 top',
          onEnter: () => nav.classList.add('is-solid'),
          onLeaveBack: () => nav.classList.remove('is-solid'),
        })
      }

      if (reduce) return

      // the work heading steps aside before the first card slides over it
      const firstCard = root.current?.querySelector('.lq-card')
      if (firstCard) {
        gsap.to('.lq-work__head', {
          opacity: 0,
          y: -48,
          ease: 'none',
          scrollTrigger: { trigger: firstCard, start: 'top 62%', end: 'top 22%', scrub: true },
        })
      }

      // curtains: the word rides up through the molten band
      gsap.utils.toArray<HTMLElement>('.lq-curtain').forEach((c) => {
        gsap.fromTo(
          c.querySelectorAll('.lq-curtain__w > span'),
          { yPercent: 60, scale: 0.86 },
          { yPercent: -60, scale: 1.06, ease: 'none', stagger: 0.04, scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } },
        )
      })

      // statement: words light up as they are read
      gsap.fromTo(
        '.lq-statement .lq-w',
        { opacity: 0.16 },
        { opacity: 1, stagger: 0.08, ease: 'none', scrollTrigger: { trigger: '.lq-statement', start: 'top 82%', end: 'bottom 45%', scrub: 0.5 } },
      )

      // hero enters once
      const tl = gsap.timeline({ delay: 0.15 })
      tl.from('.lq-name .lq-ch > span', { yPercent: 115, duration: 1.5, ease: 'expo.out', stagger: 0.045 })
        .from('.lq-hero [data-in]', { y: 24, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.07 }, 0.6)
        .from('.lq-nav > *', { y: -16, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06 }, 0.5)

      // glass panels open as they arrive (once)
      gsap.utils.toArray<HTMLElement>('[data-panel]').forEach((el) => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(9% 3% 0% 3% round 28px)' },
          { clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true }, clearProps: 'clipPath' },
        )
      })

      // counters
      gsap.utils.toArray<HTMLElement>('.lq-stat b[data-n]').forEach((el) => {
        const n = Number(el.dataset.n)
        const o = { v: 0 }
        gsap.to(o, {
          v: n,
          duration: 1.6,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
          onUpdate: () => (el.firstChild!.textContent = String(Math.round(o.v))),
        })
      })

      // project deck: the card underneath sinks and darkens as the next one slides over it
      const cards = gsap.utils.toArray<HTMLElement>('.lq-card')
      cards.forEach((card, i) => {
        const next = cards[i + 1]
        if (!next) return
        const mm = gsap.matchMedia()
        mm.add('(min-width: 900px) and (min-height: 700px)', () => {
          gsap.to(card.querySelector('.lq-card__in'), {
            scale: 0.93,
            ease: 'none',
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 12%', scrub: true },
          })
          gsap.to(card.querySelector('.lq-card__shade'), {
            opacity: 0.75,
            ease: 'none',
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 12%', scrub: true },
          })
          // covered clips stop playing
          ScrollTrigger.create({
            trigger: next,
            start: 'top 14%',
            onEnter: () => card.querySelector('video')?.pause(),
            onLeaveBack: () => card.querySelector('video')?.play().catch(() => {}),
          })
        })
      })

      // stack marquee: a calm fixed pixel speed that picks up a little with the scroll
      const tracks = gsap.utils.toArray<HTMLElement>('.lq-marquee__track')
      const lanes = tracks.map((el, i) => ({ el, x: 0, dir: i % 2 ? 1 : -1, w: 0 }))
      const measure = () => lanes.forEach((l) => (l.w = (l.el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0))
      measure()
      const ro = new ResizeObserver(measure)
      tracks.forEach((t) => ro.observe(t))
      document.fonts?.ready.then(measure)
      let boost = 1
      let skew = 0
      const setSkew = gsap.quickSetter('.lq-marquee', 'skewX', 'deg')
      const onTick = (_t: number, dt: number) => {
        const sv = getLenis()?.velocity ?? 0
        const v = Math.abs(sv)
        boost += (1 + Math.min(v, 60) * 0.025 - boost) * 0.08
        if (!pausedRef.current) {
          const step = 70 * boost * (Math.min(dt, 50) / 1000)
          lanes.forEach((l) => {
            if (!l.w) return
            l.x = gsap.utils.wrap(-l.w, 0, l.x + l.dir * step)
            l.el.style.transform = `translate3d(${l.x.toFixed(1)}px,0,0)`
          })
        }
        // the type leans into the scroll, then springs back upright
        const k = Math.max(-10, Math.min(10, -sv * 0.25))
        skew += (k - skew) * 0.12
        if (Math.abs(skew) > 0.02 || Math.abs(k) > 0.02) setSkew(skew)
      }
      gsap.ticker.add(onTick)
      return () => {
        gsap.ticker.remove(onTick)
        ro.disconnect()
      }
    },
    { scope: root },
  )

  const go = (to: string) => scrollToTarget(to, to === '#lq-contact' ? window.innerHeight * 0.6 : -10)

  const toggleMarquee = () => {
    setPaused((p) => {
      pausedRef.current = !p
      return !p
    })
  }

  const words = statement.split(' ')

  return (
    <div className="lq" ref={root} data-webgl={webgl === false ? 'off' : webgl ? 'on' : undefined}>
      <canvas ref={canvas} className="lq-canvas" aria-hidden="true" />
      <canvas ref={fxCanvas} className="lq-fx" aria-hidden="true" />
      <div className="lq-still" aria-hidden="true" />
      <div className="lq-grain" aria-hidden="true" />
      <Cursor />

      <header className="lq-nav">
        <button type="button" className="lq-nav__me" data-zone="small" onClick={() => scrollToTarget(0)}>
          Jateen Yadav
        </button>
        <nav aria-label="Sections" data-zone="small">
          {NAV.map((n) => (
            <button key={n.to} type="button" onClick={() => go(n.to)}>
              {n.label}
            </button>
          ))}
        </nav>
        <a className="lq-nav__cv" data-zone="small" href={profile.resume} target="_blank" rel="noreferrer">
          Résumé <span aria-hidden="true">↗</span>
        </a>
      </header>

      <main>
        {/* hero */}
        <section className="lq-hero" id="lq-top">
          <p className="lq-hero__meta" data-in data-zone="small">
            <span>{profile.roles.join(' / ')}</span>
            <span>{profile.location}</span>
          </p>
          <h1 className="lq-name" data-zone="big" aria-label={profile.name}>
            <Letters word={profile.firstName} />
            <Letters word={profile.lastName} />
          </h1>
          <div className="lq-hero__foot">
            <p className="lq-hero__line" data-in data-zone="small">
              {hero.line}
            </p>
            <div className="lq-hero__cta" data-in data-zone="small">
              <p className="lq-live">
                <i aria-hidden="true" />
                {profile.status}
              </p>
              <div className="lq-btns">
                <Magnetic>
                  <a className="lq-btn" href={`mailto:${profile.email}`}>
                    Email me
                  </a>
                </Magnetic>
                <Magnetic>
                  <button type="button" className="lq-btn lq-btn--ghost" onClick={() => go('#lq-work')}>
                    See the work
                  </button>
                </Magnetic>
              </div>
            </div>
          </div>
          <p className="lq-hint" data-in data-zone="small" aria-hidden="true">
            {webgl === false ? 'Scroll' : 'Move through the metal · scroll'}
          </p>
        </section>

        {/* about */}
        <section className="lq-sec" id="lq-about" aria-labelledby="lq-about-h">
          <div className="lq-panel lq-about" data-panel>
            <p className="lq-kick">
              <span>01</span> About
            </p>
            <h2 className="lq-visually-hidden" id="lq-about-h">
              About
            </h2>
            <p className="lq-statement">
              {words.map((w, i) => (
                <span className="lq-w" key={i}>
                  {w}{' '}
                </span>
              ))}
            </p>
            <ul className="lq-stats">
              {stats.map((s) => (
                <li key={s.label} className="lq-stat">
                  <b data-n={s.value}>
                    <span>{s.value}</span>
                    <small>{s.unit}</small>
                  </b>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* skills */}
        <section className="lq-sec" id="lq-skills" aria-labelledby="lq-skills-h">
          <div className="lq-panel" data-panel>
            <p className="lq-kick">
              <span>02</span> Skills
            </p>
            <h2 className="lq-h2" id="lq-skills-h">
              What I build
            </h2>
            <ol className="lq-mods">
              {modules.map((m, i) => (
                <li key={m.code} className="lq-mod" tabIndex={0}>
                  <span className="lq-mod__n">{pad(i + 1)}</span>
                  <h3>{m.title}</h3>
                  <p className="lq-mod__tag">{m.tagline}</p>
                  <p className="lq-mod__stack">{m.stack}</p>
                  <pre className="lq-mod__log">{m.log.join('\n')}</pre>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="lq-curtain" aria-hidden="true">
          <p className="lq-curtain__w">
            <span>Selected</span>
            <span>work</span>
          </p>
        </div>

        {/* work */}
        <section className="lq-work" id="lq-work" aria-labelledby="lq-work-h">
          <div className="lq-work__head">
            <p className="lq-kick" data-zone="small">
              <span>03</span> Selected work
            </p>
            <h2 className="lq-h2 lq-h2--xl" id="lq-work-h" data-zone="big">
              Five things I shipped
            </h2>
          </div>
          <ol className="lq-deck">
            {projects.map((p, k) => (
              <li className="lq-card" key={p.id} style={{ ['--i' as string]: k }}>
                <article className="lq-card__in" aria-labelledby={`lq-p-${p.id}`}>
                  <a
                    className="lq-card__media"
                    href={p.links[0].href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${p.title}: open the live site`}
                    data-cursor="Open"
                    onPointerEnter={(e) => e.pointerType === 'mouse' && fx.current?.enter(e.currentTarget, e.clientX, e.clientY)}
                    onPointerLeave={(e) => fx.current?.leave(e.currentTarget)}
                  >
                    <ProjectMedia p={p} alt="" />
                  </a>
                  <div className="lq-card__body" data-zone="small">
                    <p className="lq-card__top">
                      <span>
                        {p.index} / {pad(projects.length)}
                      </span>
                      <span className="lq-live">
                        <i aria-hidden="true" />
                        {p.status}
                      </span>
                    </p>
                    <h3 className="lq-card__t" id={`lq-p-${p.id}`}>
                      {p.title}
                    </h3>
                    <p className="lq-card__kind">{p.kind}</p>
                    <p className="lq-card__sum">{p.summary}</p>
                    <ul className="lq-card__pts">
                      {p.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                    <ul className="lq-chips" aria-label="Stack">
                      {p.stack.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <div className="lq-btns">
                      {p.links.map((l, i) => (
                        <Magnetic key={l.href} strength={0.25}>
                          <a className={`lq-btn${i ? ' lq-btn--ghost' : ''}`} href={l.href} target="_blank" rel="noreferrer">
                            {l.label === 'Live' ? 'Open the live site' : 'Read the code'} <span aria-hidden="true">↗</span>
                          </a>
                        </Magnetic>
                      ))}
                    </div>
                  </div>
                  <div className="lq-card__shade" aria-hidden="true" />
                </article>
              </li>
            ))}
          </ol>
        </section>

        {/* stack marquee */}
        <section className="lq-stack" id="lq-stack" aria-labelledby="lq-stack-h">
          <div className="lq-stack__head" data-zone="small">
            <h2 className="lq-kick" id="lq-stack-h">
              <span>04</span> Tools I use every week
            </h2>
            <button type="button" className="lq-pause" onClick={toggleMarquee} aria-pressed={paused}>
              {paused ? 'Play' : 'Pause'}
            </button>
          </div>
          <div className="lq-marquee" aria-hidden="true">
            {[0, 1].map((row) => (
              <div className="lq-marquee__row" key={row} data-zone="big">
                <div className="lq-marquee__track">
                  {[0, 1].map((copy) => (
                    <span key={copy} className="lq-marquee__set">
                      {(row ? [...STACK].reverse() : STACK).map((s, i) => (
                        <span key={s} className={i % 2 ? 'is-out' : ''}>
                          {s}
                          <i />
                        </span>
                      ))}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="lq-visually-hidden">{STACK.join(', ')}</p>

          <div className="lq-panel lq-more" data-panel>
            <h3 className="lq-kick">
              <span>05</span> More builds
            </h3>
            <ul className="lq-arch">
              {archive.map((a) => (
                <li key={a.href}>
                  <a href={a.href} target="_blank" rel="noreferrer">
                    <b>{a.title}</b>
                    <span>{a.note}</span>
                    <i aria-hidden="true">↗</i>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* experience */}
        <section className="lq-sec" id="lq-exp" aria-labelledby="lq-exp-h">
          <div className="lq-panel" data-panel>
            <p className="lq-kick">
              <span>06</span> Experience
            </p>
            <h2 className="lq-h2" id="lq-exp-h">
              Where I’ve worked
            </h2>
            <ol className="lq-exp">
              {experience.map((e) => (
                <li key={e.when} data-state={e.state}>
                  <p className="lq-exp__when">
                    {e.when.replace('→', '–')}
                    {e.state === 'RUNNING' && <b>Now</b>}
                  </p>
                  <div>
                    <h3>{e.role}</h3>
                    <p className="lq-exp__co">{e.company}</p>
                  </div>
                  <ul>
                    {e.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="lq-curtain" aria-hidden="true">
          <p className="lq-curtain__w">
            <span>Say</span>
            <span>hello</span>
          </p>
        </div>

        {/* contact: the chrome pulls into a sphere around the email */}
        <section className="lq-contact" id="lq-contact" aria-labelledby="lq-contact-h">
          <div className="lq-contact__stick">
            <p className="lq-kick lq-contact__kick" data-zone="small">
              <span>07</span> Contact · {profile.status}
            </p>
            <h2 className="lq-visually-hidden" id="lq-contact-h">
              Say hello
            </h2>
            <div className="lq-orb">
              <div className="lq-orb__still" aria-hidden="true" />
              <Magnetic strength={0.3}>
                <a ref={mail} className="lq-mail" href={`mailto:${profile.email}`} data-cursor="Write">
                  {profile.email}
                </a>
              </Magnetic>
            </div>
            <ul className="lq-contact__links" data-zone="small">
              <li>
                <a href={profile.resume} target="_blank" rel="noreferrer">
                  Résumé (PDF) <span aria-hidden="true">↗</span>
                </a>
              </li>
              {profile.socials.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noreferrer">
                    {s.label} <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
            <footer className="lq-foot" data-zone="small">
              <span>
                © {new Date().getFullYear()} {profile.name}
              </span>
              <span>{profile.location} · IST</span>
              <span>The metal is drawn live in your browser</span>
            </footer>
          </div>
        </section>
      </main>
    </div>
  )
}
