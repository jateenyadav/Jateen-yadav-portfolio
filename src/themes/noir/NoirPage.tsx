import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { archive, experience, hero, modules, profile, projects, statement, stats } from '../../data/content'
import {
  gsap,
  ScrollTrigger,
  useGSAP,
  initSmoothScroll,
  destroySmoothScroll,
  getLenis,
  scrollToTarget,
  prefersReducedMotion,
} from '../../lib/motion'
import Magnetic from '../../shared/Magnetic'
import ProjectMedia from '../../shared/ProjectMedia'
import Cursor from './Cursor'
import ImageTrail from './ImageTrail'
import Portrait from './Portrait'

const NAV = [
  { label: 'Work', to: '#nr-work' },
  { label: 'About', to: '#nr-about' },
  { label: 'Skills', to: '#nr-build' },
  { label: 'Experience', to: '#nr-exp' },
  { label: 'Contact', to: '#nr-contact' },
]

/** Tech the content names, with its real mark (fetched into public/noir/icons by the taste kit's icons.mjs). */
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

const TRAIL = projects.flatMap((p) => (p.image ? [p.image] : []))
const INTRO_KEY = 'jy-noir-intro'
const pad = (n: number) => String(n).padStart(2, '0')

function introWanted() {
  if (prefersReducedMotion()) return false
  try {
    return !window.sessionStorage.getItem(INTRO_KEY)
  } catch {
    return false
  }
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
    <span className="nr-roll">
      <span className="nr-roll__a">{children}</span>
      <span className="nr-roll__b" aria-hidden="true">
        {children}
      </span>
    </span>
  )
}

function Btn({ href, children, ghost, onClick, ext }: { href?: string; children: ReactNode; ghost?: boolean; onClick?: () => void; ext?: boolean }) {
  const cls = `nr-btn${ghost ? ' nr-btn--ghost' : ''}`
  const inner = (
    <>
      <span className="nr-btn__fill" aria-hidden="true" />
      <span className="nr-btn__txt">{children}</span>
    </>
  )
  return (
    <Magnetic strength={0.28}>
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

/** Characters in their own spans so they can rise one by one; the heading keeps its real text for readers. */
function Chars({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className} aria-hidden="true">
      {text.split(' ').map((word, w, all) => (
        // letters of one word never break apart; the space between words stays a real break point
        <Fragment key={w}>
          <span className="nr-wd">
            {Array.from(word).map((c, i) => (
              <span className="nr-ch" key={i}>
                {c}
              </span>
            ))}
          </span>
          {w < all.length - 1 && ' '}
        </Fragment>
      ))}
    </span>
  )
}

/* ------------------------------------------------------------------ preloader */

function Intro({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)

  useGSAP(
    () => {
      const lenis = getLenis()
      lenis?.stop()
      document.documentElement.classList.add('nr-locked')
      const count = { v: 0 }
      const portrait = new Promise<void>((res) => {
        const im = new Image()
        im.onload = im.onerror = () => res()
        im.src = profile.portrait
        window.setTimeout(res, 2500)
      })
      const fonts = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve()
      const ready = Promise.all([portrait, fonts])

      const tl = gsap.timeline()
      tl.from('.nr-intro__name .nr-ch', { yPercent: 110, duration: 0.8, ease: 'expo.out', stagger: 0.03 }, 0.05)
        .from('.nr-intro__meta > *', { yPercent: 120, duration: 0.6, ease: 'expo.out', stagger: 0.05 }, 0.1)
        .to(count, {
          v: 86,
          duration: 1,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (num.current) num.current.textContent = pad(Math.round(count.v))
            root.current?.style.setProperty('--p', String(count.v / 100))
          },
        }, 0.15)
        .add(() => {
          tl.pause()
          ready.then(() => tl.resume())
        })
        .to(count, {
          v: 100,
          duration: 0.3,
          ease: 'power2.out',
          onUpdate: () => {
            if (num.current) num.current.textContent = pad(Math.round(count.v))
            root.current?.style.setProperty('--p', String(count.v / 100))
          },
        })
        .to('.nr-intro__name .nr-ch, .nr-intro__num, .nr-intro__meta > *', { yPercent: -110, duration: 0.45, ease: 'expo.in', stagger: 0.01 }, '+=0.05')
        .add(() => onReveal(), '-=0.05')
        .to(root.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.85, ease: 'expo.inOut' }, '-=0.25')
        .add(() => {
          document.documentElement.classList.remove('nr-locked')
          getLenis()?.start()
          try {
            window.sessionStorage.setItem(INTRO_KEY, '1')
          } catch {
            // the intro will just play again next time
          }
          onDone()
        })
      return () => {
        document.documentElement.classList.remove('nr-locked')
        getLenis()?.start()
      }
    },
    { scope: root },
  )

  return (
    <div className="nr-intro" ref={root} aria-hidden="true">
      <div className="nr-intro__meta nr-mask-row">
        <span>Portfolio — 2026</span>
        <span>{profile.location}</span>
      </div>
      <p className="nr-intro__name">
        <span className="nr-mask">
          <Chars text={profile.firstName} />
        </span>
        <span className="nr-mask nr-mask--it">
          <Chars text={profile.lastName} />
        </span>
      </p>
      <div className="nr-intro__foot">
        <span className="nr-mask">
          <span className="nr-intro__num" ref={num}>
            00
          </span>
        </span>
        <span className="nr-intro__bar">
          <i />
        </span>
      </div>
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

  useEffect(() => {
    const lenis = getLenis()
    if (open) lenis?.stop()
    else lenis?.start()
    document.documentElement.classList.toggle('nr-menu-open', open)
    if (!open) return
    const el = menu.current
    if (el && !prefersReducedMotion()) {
      gsap.fromTo(el, { clipPath: 'circle(0% at calc(100% - 40px) 36px)' }, { clipPath: 'circle(150% at calc(100% - 40px) 36px)', duration: 0.9, ease: 'expo.inOut' })
      gsap.from(el.querySelectorAll('.nr-menu__link > span'), { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.25 })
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
      <header className="nr-nav" data-enter>
        <button type="button" className="nr-nav__me" onClick={() => go('#nr-top')} aria-label="Jateen Yadav, back to top">
          <span className="nr-nav__mono">JY</span>
          <span className="nr-nav__nm">
            Jateen <em>Yadav</em>
          </span>
        </button>
        <nav className="nr-nav__links" aria-label="Sections">
          {NAV.map((n, i) => (
            <button key={n.to} type="button" onClick={() => go(n.to)}>
              <sup>{pad(i + 1)}</sup>
              <Roll>{n.label}</Roll>
            </button>
          ))}
        </nav>
        <div className="nr-nav__end">
          <span className="nr-nav__clock">
            Gurugram <b>{clock.slice(0, 5)}</b>
          </span>
          <a className="nr-nav__cv" href={profile.resume} target="_blank" rel="noreferrer">
            <Roll>Résumé</Roll>
          </a>
          <button ref={toggle} type="button" className="nr-nav__menu" aria-expanded={open} aria-controls="nr-menu" onClick={() => setOpen((o) => !o)}>
            <span>{open ? 'Close' : 'Menu'}</span>
            <i aria-hidden="true" />
          </button>
        </div>
      </header>
      {open && (
        <div className="nr-menu" id="nr-menu" ref={menu} role="dialog" aria-modal="true" aria-label="Menu">
          <ol>
            {NAV.map((n, i) => (
              <li key={n.to}>
                <button type="button" className="nr-menu__link" onClick={() => go(n.to)}>
                  <span>
                    <sup>{pad(i + 1)}</sup>
                    {n.label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="nr-menu__foot">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <span>
              Gurugram {clock.slice(0, 5)} IST
            </span>
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ statement words */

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
    <p className="nr-statement">
      <span className="nr-sr">{statement}</span>
      {words.map((w, i) => (
        <span key={i} className={`nr-w${marks.has(i) ? ' nr-w--em' : ''}`} aria-hidden="true">
          {w}{' '}
        </span>
      ))}
    </p>
  )
}

/* ------------------------------------------------------------------ page */

export default function NoirPage() {
  const root = useRef<HTMLDivElement>(null)
  const heroTl = useRef<gsap.core.Timeline | null>(null)
  const counter = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const footName = useRef<HTMLParagraphElement>(null)
  const [intro, setIntro] = useState(introWanted)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const clock = useClock()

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

  // the footer name fills the width whatever the font's measure is
  useLayoutEffect(() => {
    const el = footName.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = '100px'
      const w = el.scrollWidth
      const box = el.parentElement
      const cs = box ? getComputedStyle(box) : null
      const avail = box && cs ? box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : window.innerWidth
      if (w) el.style.fontSize = `${Math.floor((100 * avail) / w) - 0.5}px`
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

  // the name copy inside the print is laid out on the whole stage, so it lines up with the ivory name
  useLayoutEffect(() => {
    const stage = document.querySelector<HTMLElement>('.nr-hero__stage')
    const over = document.querySelector<HTMLElement>('.nr-hero__over')
    if (!stage || !over) return
    const size = () => {
      over.style.setProperty('--sw', `${stage.clientWidth}px`)
      over.style.setProperty('--sh', `${stage.clientHeight}px`)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [])

  useGSAP(
    () => {
      const reduce = prefersReducedMotion()

      /* nav: blends over the hero, then turns into a quiet frosted bar once the about sheet reaches it */
      ScrollTrigger.create({
        trigger: '.nr-about',
        start: 'top 72px',
        end: 'max',
        toggleClass: { targets: '.nr-nav', className: 'is-solid' },
      })

      /* hero entrance: once, on load (after the preloader when it plays) */
      if (!reduce) {
        const tl = gsap.timeline({ paused: true })
        const heroChars = gsap.utils.toArray<HTMLElement>('.nr-hero__name .nr-ch')
        const n = heroChars.length
        tl.from([...heroChars, ...gsap.utils.toArray<HTMLElement>('.nr-hero__over .nr-ch')], { yPercent: 70, opacity: 0, filter: 'blur(18px)', duration: 1.5, ease: 'expo.out', stagger: (i) => (i % n) * 0.055 }, 0)
          .from('.nr-print', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, 0.05)
          .from('.nr-print__img', { scale: 1.35, duration: 2, ease: 'expo.out' }, 0.25)
          .from('.nr-hero [data-rise]', { yPercent: 120, duration: 1, ease: 'expo.out', stagger: 0.05 }, 0.55)
          .from('.nr-hero__cta .magnetic', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.75)
          .from('.nr-nav', { yPercent: -100, opacity: 0, duration: 1, ease: 'expo.out' }, 0.6)
        heroTl.current = tl
        if (!introWanted()) tl.play(0)
      }

      /* curtain: the bone about-sheet slides up over the hero, which sinks back and dims under it */
      if (!reduce) {
        const cover = { trigger: '.nr-about', start: 'top bottom', end: 'top top', scrub: true }
        gsap.to('.nr-hero', { yPercent: 28, scale: 0.92, opacity: 0.25, ease: 'none', scrollTrigger: cover })
        gsap.fromTo('.nr-about', { '--r': 1 }, { '--r': 0, ease: 'none', scrollTrigger: cover })
      }

      /* about: the statement lights up word by word as it scrolls through */
      if (!reduce) {
        gsap.fromTo(
          '.nr-statement .nr-w',
          { opacity: 0.15 },
          { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '.nr-statement', start: 'top 78%', end: 'bottom 42%', scrub: 0.6 } },
        )
      }

      /* work: a pinned horizontal gallery on wide screens, a clip-reveal column on phones */
      const mm = gsap.matchMedia()
      // conditions run the callback when any one matches, so narrow screens need their own entry
      mm.add({ wide: '(min-width: 900px)', narrow: '(max-width: 899px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
        const { wide, reduce: still } = ctx.conditions as { wide: boolean; reduce: boolean }
        if (still) return
        const cards = gsap.utils.toArray<HTMLElement>('.nr-card')
        if (wide) {
          const track = document.querySelector<HTMLElement>('.nr-work__track')
          if (!track) return
          const dist = () => Math.max(0, track.scrollWidth - window.innerWidth)
          const move = gsap.to(track, {
            x: () => -dist(),
            ease: 'none',
            scrollTrigger: {
              trigger: '.nr-work__pin',
              pin: true,
              start: 'top top',
              end: () => `+=${dist()}`,
              scrub: 0.8,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                const i = Math.min(cards.length, Math.max(1, Math.round(self.progress * (cards.length - 1) + 1)))
                if (counter.current) counter.current.textContent = pad(i)
                if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`
              },
            },
          })
          cards.forEach((card, i) => {
            const media = card.querySelector('.nr-card__media')
            const inner = card.querySelector('.nr-card__media > *')
            const st = i === 0
              ? { trigger: '.nr-work', start: 'top 85%', end: 'top 10%', scrub: true }
              : { trigger: card, containerAnimation: move, start: 'left 100%', end: 'left 45%', scrub: true }
            gsap.fromTo(media, { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: st })
            gsap.fromTo(inner, { scale: 1.3, xPercent: -8 }, { scale: 1, xPercent: 0, ease: 'none', scrollTrigger: st })
            gsap.from(card.querySelectorAll('.nr-card__t .nr-ch'), {
              yPercent: 105,
              ease: 'none',
              stagger: 0.04,
              scrollTrigger: i === 0 ? { trigger: '.nr-work', start: 'top 60%', end: 'top 5%', scrub: true } : { trigger: card, containerAnimation: move, start: 'left 90%', end: 'left 40%', scrub: true },
            })
          })
        } else {
          // phones: the cards stick and stack; each one pushes the one beneath back into the dark
          cards.forEach((card, i) => {
            gsap.fromTo(
              card.querySelector('.nr-card__media'),
              { clipPath: 'inset(18% 8% 18% 8%)' },
              { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: card, start: 'top 95%', end: 'top 45%', scrub: true } },
            )
            const nextCard = cards[i + 1]
            if (nextCard) {
              gsap.to(card, {
                scale: 0.9,
                opacity: 0.35,
                ease: 'none',
                scrollTrigger: { trigger: nextCard, start: 'top bottom', end: 'top 72px', scrub: true },
              })
            }
          })
        }
      })

      /* experience: the line draws with the scroll and lights each stop it passes */
      if (!reduce) {
        gsap.fromTo('.nr-tl__fill', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.nr-tl', start: 'top 70%', end: 'bottom 70%', scrub: true } })
        gsap.utils.toArray<HTMLElement>('.nr-tl__item').forEach((el) => {
          ScrollTrigger.create({ trigger: el, start: 'top 70%', toggleClass: { targets: el, className: 'is-on' } })
        })
      }

      /* footer: the name rises letter by letter */
      if (!reduce) {
        gsap.from('.nr-foot__name .nr-ch', {
          yPercent: 105,
          duration: 1.2,
          ease: 'expo.out',
          stagger: 0.045,
          scrollTrigger: { trigger: '.nr-foot__name', start: 'top 95%', once: true },
        })
      }

      return () => mm.revert()
    },
    { scope: root },
  )

  /* skills marquee: a steady drift; scrolling only speeds it up and leans it */
  useEffect(() => {
    const el = marquee.current
    if (!el || prefersReducedMotion()) return
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.nr-marquee__row'))
    const state = rows.map((r, i) => ({ el: r, x: 0, dir: i % 2 ? 1 : -1, w: 0 }))
    /* one loop = distance from the first set to the second, so gaps and late fonts are counted */
    const measure = () =>
      state.forEach((s) => {
        const [a, b] = s.el.children as unknown as HTMLElement[]
        const w = a && b ? b.offsetLeft - a.offsetLeft : a?.offsetWidth ?? 0
        if (w > 0) {
          if (s.w) s.x = (s.x / s.w) * w
          s.w = w
        }
      })
    measure()
    let vel = 0
    let lastY = window.scrollY
    let skew = 0
    let boost = 1
    let inView = true
    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting), { rootMargin: '50% 0px' })
    io.observe(el)
    const tick = (_t: number, dt: number) => {
      const step = Math.min(dt, 50) / 1000
      const y = window.scrollY
      const v = step ? (y - lastY) / step : 0
      lastY = y
      vel += (v - vel) * 0.2
      if (!inView) return
      const lean = pausedRef.current ? 0 : gsap.utils.clamp(-8, 8, vel / -220)
      skew += (lean - skew) * 0.12
      boost += (1 + Math.min(1.5, Math.abs(vel) / 900) - boost) * 0.08
      state.forEach((s) => {
        if (!s.w) return
        if (!pausedRef.current) s.x = gsap.utils.wrap(-s.w, 0, s.x + s.dir * 55 * boost * step)
        s.el.style.transform = `translate3d(${s.x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`
      })
    }
    gsap.ticker.add(tick)
    const ro = new ResizeObserver(measure)
    state.forEach((s) => s.el.firstElementChild && ro.observe(s.el.firstElementChild))
    document.fonts?.ready.then(measure)
    return () => {
      gsap.ticker.remove(tick)
      io.disconnect()
      ro.disconnect()
    }
  }, [])

  const reveal = () => heroTl.current?.play(0)
  const go = (to: string) => scrollToTarget(to, 0)

  return (
    <div className="nr" ref={root}>
      {intro && <Intro onReveal={reveal} onDone={() => setIntro(false)} />}
      <Cursor />
      <div className="nr-grain" aria-hidden="true" />
      <a className="nr-skip" href="#nr-about">
        Skip to content
      </a>
      <Nav clock={clock} />

      <main>
        {/* ---------------------------------------------------------- hero */}
        <section className="nr-hero" id="nr-top" data-enter aria-labelledby="nr-h1">
          <div className="nr-hero__top">
            <span className="nr-mask">
              <span data-rise>{profile.roles.join(' · ')}</span>
            </span>
            <span className="nr-mask nr-hide-sm">
              <span data-rise>{profile.location}</span>
            </span>
            <span className="nr-mask">
              <span data-rise className="nr-live">
                {profile.status}
              </span>
            </span>
          </div>

          <div className="nr-hero__stage">
            <figure className="nr-print">
              <Portrait src={profile.portrait} alt={`Portrait of ${profile.name}`} />
              {/* the same name, set again inside the print so the letters read as solid ember where they cross it */}
              <div className="nr-hero__over" aria-hidden="true">
                <span className="nr-hero__l1">
                  <Chars text={profile.firstName} />
                </span>
                <span className="nr-hero__l2">
                  <Chars text={profile.lastName} />
                </span>
              </div>
            </figure>
            <h1 className="nr-hero__name" id="nr-h1" aria-label={profile.name}>
              <span className="nr-hero__l1">
                <Chars text={profile.firstName} />
              </span>
              <span className="nr-hero__l2">
                <Chars text={profile.lastName} />
              </span>
            </h1>
          </div>

          <div className="nr-hero__foot">
            <p className="nr-hero__line nr-mask">
              <span data-rise>{hero.line}</span>
            </p>
            <div className="nr-hero__cta">
              <span className="nr-cta-row">
                <Btn href={`mailto:${profile.email}`}>Email me</Btn>
                <Btn ghost onClick={() => go('#nr-work')}>
                  See the work
                </Btn>
              </span>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- about */}
        <section className="nr-about nr-sec" id="nr-about" aria-labelledby="nr-about-h">
          <div className="nr-wrap">
            <p className="nr-kick">
              <span>(01)</span> About
            </p>
            <h2 className="nr-sr" id="nr-about-h">
              About
            </h2>
            <Statement />
            <ul className="nr-stats">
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

        {/* ---------------------------------------------------------- work */}
        <section className="nr-work" id="nr-work" aria-labelledby="nr-work-h">
          <div className="nr-work__pin">
            <div className="nr-work__track">
              <header className="nr-work__intro">
                <p className="nr-kick">
                  <span>(02)</span> Selected work
                </p>
                <h2 className="nr-h2" id="nr-work-h">
                  Five things I <em>built</em> and shipped.
                </h2>
                <p className="nr-work__note">Every clip is the real app running. Hover a clip to open it.</p>
              </header>
              {projects.map((p) => (
                <article className="nr-card" key={p.id} aria-labelledby={`nr-p-${p.id}`}>
                  <a className="nr-card__media" href={p.links[0].href} target="_blank" rel="noreferrer" data-cursor="Open" aria-label={`${p.title}, open the live site`}>
                    <span className="nr-card__zoom">
                      <ProjectMedia p={p} alt="" />
                    </span>
                  </a>
                  <div className="nr-card__body">
                    <div className="nr-card__head">
                      <span className="nr-card__i">{p.index}</span>
                      <h3 className="nr-card__t" id={`nr-p-${p.id}`} aria-label={p.title}>
                        <Chars text={p.title} />
                      </h3>
                    </div>
                    <div className="nr-card__info">
                      <p className="nr-card__kind">
                        {p.kind} <span className="nr-live">{p.status}</span>
                      </p>
                      <p className="nr-card__sum">{p.summary}</p>
                      <p className="nr-card__stack">{p.stack.join(' / ')}</p>
                      <div className="nr-card__links">
                        {p.links.map((l) => (
                          <a key={l.href} className="nr-link" href={l.href} target="_blank" rel="noreferrer">
                            <Roll>{l.label}</Roll> <span aria-hidden="true">↗</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="nr-work__count" aria-hidden="true">
              <span className="nr-work__num">
                <span ref={counter}>01</span>
                <i>/{pad(projects.length)}</i>
              </span>
              <span className="nr-work__bar">
                <span ref={bar} />
              </span>
            </div>
          </div>
        </section>

        <section className="nr-more nr-sec" aria-labelledby="nr-more-h">
          <div className="nr-wrap">
            <div className="nr-more__head">
              <p className="nr-kick">
                <span>(02.1)</span> Smaller builds
              </p>
              <h2 className="nr-h2" id="nr-more-h">
                More from the <em>workbench</em>
              </h2>
            </div>
            <ul className="nr-more__list">
              {archive.map((a, i) => (
                <li key={a.href}>
                  <a href={a.href} target="_blank" rel="noreferrer">
                    <span className="nr-more__i">{pad(i + 1)}</span>
                    <b>{a.title}</b>
                    <span className="nr-more__n">{a.note}</span>
                    <span className="nr-more__go" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------------------------------------------------------- skills */}
        <section className="nr-build nr-sec" id="nr-build" aria-labelledby="nr-build-h">
          <div className="nr-wrap nr-build__head">
            <p className="nr-kick">
              <span>(03)</span> Skills
            </p>
            <h2 className="nr-h2" id="nr-build-h">
              One core, <em>five</em> kinds of work.
            </h2>
            <button type="button" className="nr-pause" aria-pressed={paused} onClick={() => {
              pausedRef.current = !paused
              setPaused(!paused)
            }}>
              {paused ? 'Play the strip' : 'Pause the strip'}
            </button>
          </div>
          <ul className="nr-sr">
            {SKILLS.map((s) => (
              <li key={s.name}>{s.name}</li>
            ))}
          </ul>
          <div className="nr-marquee" ref={marquee} aria-hidden="true">
            {[0, 1].map((r) => (
              <div className="nr-marquee__row" key={r}>
                {[0, 1, 2].map((k) => (
                  <ul key={k} className="nr-marquee__set">
                    {(r === 0 ? SKILLS : [...SKILLS].reverse()).map((s) => (
                      <li key={s.name}>
                        <img src={`/noir/icons/${s.icon}.svg`} alt="" width={40} height={40} loading="lazy" data-ink={s.ink ? '' : undefined} />
                        <span>{s.name}</span>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            ))}
          </div>
          <div className="nr-wrap">
            <ol className="nr-mods">
              {modules.map((m, i) => (
                <li key={m.code} className="nr-mod">
                  <span className="nr-mod__i">{pad(i + 1)}</span>
                  <h3 className="nr-mod__t">{m.title}</h3>
                  <div className="nr-mod__d">
                    <p className="nr-mod__tag">{m.tagline}</p>
                    <p className="nr-mod__stack">{m.stack}</p>
                  </div>
                  <pre className="nr-mod__log">{m.log.join('\n')}</pre>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------------------------------------------------------- experience */}
        <section className="nr-exp nr-sec" id="nr-exp" aria-labelledby="nr-exp-h">
          <div className="nr-wrap nr-exp__grid">
            <div className="nr-exp__head">
              <p className="nr-kick">
                <span>(04)</span> Experience
              </p>
              <h2 className="nr-h2" id="nr-exp-h">
                Where I’ve <em>worked</em>
              </h2>
            </div>
            <div className="nr-tl">
              <span className="nr-tl__line" aria-hidden="true">
                <span className="nr-tl__fill" />
              </span>
              <ol>
              {experience.map((e) => (
                <li key={e.when} className="nr-tl__item" data-state={e.state}>
                  <p className="nr-tl__when">
                    {e.when.replace('→', '—')}
                    <span>{e.state === 'RUNNING' ? 'Now' : e.state === 'BOOT' ? 'Study' : e.state === 'PROMOTED' ? 'Hired full time' : 'Done'}</span>
                  </p>
                  <h3 className="nr-tl__role">{e.role}</h3>
                  <p className="nr-tl__co">{e.company}</p>
                  <ul>
                    {e.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </li>
              ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- contact + footer */}
        <footer className="nr-foot" id="nr-contact" aria-labelledby="nr-contact-h">
          <div className="nr-foot__stage">
          <ImageTrail images={TRAIL} />
          <div className="nr-wrap">
            <p className="nr-kick">
              <span>(05)</span> Contact
            </p>
            <h2 className="nr-foot__h" id="nr-contact-h">
              Got a role or a product in mind? <em>Write to me.</em>
            </h2>
            <a className="nr-foot__mail" href={`mailto:${profile.email}`} data-cursor="Write">
              {profile.email}
            </a>
            <div className="nr-foot__row">
              <div className="nr-cta-row">
                <Btn href={profile.resume} ext>
                  Download résumé
                </Btn>
                {profile.socials.map((s) => (
                  <Btn key={s.href} href={s.href} ghost ext>
                    {s.label}
                  </Btn>
                ))}
              </div>
              <p className="nr-foot__clock">
                <span>Local time in Gurugram</span>
                <b>{clock}</b>
                <span>IST, UTC+5:30</span>
              </p>
            </div>
          </div>
          <div className="nr-foot__big">
            <p className="nr-foot__name" ref={footName} aria-hidden="true">
              <Chars text={profile.name} />
            </p>
          </div>
          </div>
          <div className="nr-wrap nr-foot__base">
            <span>© {new Date().getFullYear()} {profile.name}</span>
            <span>Product names and logos are trademarks of their owners.</span>
            <button type="button" className="nr-link" onClick={() => scrollToTarget(0)}>
              <Roll>Back to top</Roll> <span aria-hidden="true">↑</span>
            </button>
          </div>
        </footer>
      </main>
    </div>
  )
}
