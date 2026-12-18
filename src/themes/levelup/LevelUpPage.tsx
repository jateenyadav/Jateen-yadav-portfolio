import { useEffect, useRef, useState } from 'react'
import { archive, experience, hero, modules, profile, projects, spec, stats, statement, ticker } from '../../data/content'
import ProjectMedia from '../../shared/ProjectMedia'
import { celebrate, motionAllowed, showLevelUp, stopFx } from './fx'

/** Each section is a level. Reaching one for the first time (scrolling down) shows the LEVEL UP banner. */
const LEVELS = [
  { id: 'top', nav: 'Start', name: 'Player 1' },
  { id: 'about', nav: 'Stats', name: 'Character sheet' },
  { id: 'skills', nav: 'Skills', name: 'Skill tree' },
  { id: 'work', nav: 'Quests', name: 'Quests' },
  { id: 'log', nav: 'Save file', name: 'Save file' },
  { id: 'contact', nav: 'Continue', name: 'Continue?' },
]
const NAV_OFFSET = 76

/* ---------- pixel art: rows of characters, one colour per letter ---------- */
const INK: Record<string, string> = {
  p: '#ff2e88',
  w: '#ffffff',
  c: '#5ef0ff',
  y: '#ffe14d',
  g: '#7dff6b',
}

/** Jateen's real photo turned into pixel art (scripts/levelup-avatar.py). */
const AVATAR = '/media/levelup-avatar.png'

const ICONS: Record<string, string[]> = {
  'MOD-01': ['cccccccccc', 'c........c', 'c.ww.....c', 'c.wwww...c', 'c.ww.....c', 'c........c', 'cccccccccc', '....cc....', '..cccccc..'],
  'MOD-02': ['..pppppp..', '..p....p..', '..p.ww.p..', '..p....p..', '..p.ww.p..', '..p....p..', '..p....p..', '..ppwwpp..', '..pppppp..'],
  'MOD-03': ['yyyyyyyyyy', 'yyyyyyyyyy', 'y........y', 'y.ww.ww..y', 'y........y', 'y.wwwww..y', 'y........y', 'y........y', 'yyyyyyyyyy'],
  'MOD-04': ['gggggggg..', 'g......g..', 'g.w.w.wg..', 'g......g..', 'gggggggg..', '..gg....w.', '.g.....www', '........w.', '..........'],
  'MOD-05': ['....cc....', '..cc..cc..', 'cc......cc', 'c.cc..cc.c', 'c...cc...c', 'c....c...c', 'cc...c..cc', '..cc.c.cc.', '....cc....'],
}

function Pixels({ rows, className, label }: { rows: string[]; className?: string; label?: string }) {
  const rects: React.ReactNode[] = []
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let w = 1
      while (row[x + w] === ch) w++
      if (INK[ch]) rects.push(<rect key={`${x}-${y}`} className={`px-${ch}`} x={x} y={y} width={w} height={1} fill={INK[ch]} />)
      x += w
    }
  })
  return (
    <svg
      className={className}
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects}
    </svg>
  )
}

/* ---------- small hooks ---------- */

/** Adds `in` to every [data-reveal] the first time it is on screen. */
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const els = root.current?.querySelectorAll<HTMLElement>('[data-reveal]')
    if (!els) return
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          e.target.classList.add('in')
          io.unobserve(e.target)
        }),
      { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [root])
}

/** Counts from 0 to `to` (ease-out, ~1.2 s) the first time it is on screen. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [n, setN] = useState(() => (motionAllowed() ? 0 : to))
  useEffect(() => {
    if (!motionAllowed()) return
    const el = ref.current
    if (!el) return
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1200)
        setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [to])
  return <span ref={ref}>{n}</span>
}

/** Scroll progress (stepped, like a pixel bar) + which levels have been reached. */
function useProgress() {
  const [state, setState] = useState({ xp: 0, level: 1 })
  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const xp = max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 20) * 5) : 0
      let level = 1
      LEVELS.forEach((l, i) => {
        const el = document.getElementById(l.id)
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.45) level = i + 1
      })
      if (max > 0 && window.scrollY >= max - 4) level = LEVELS.length
      setState((s) => (s.xp === xp && s.level === level ? s : { xp, level }))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    read()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return state
}

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

function scrollTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const top = id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - NAV_OFFSET
  window.scrollTo({ top, behavior: motionAllowed() ? 'smooth' : 'auto' })
}

const STATE_BADGE: Record<string, { text: string; tone: string }> = {
  RUNNING: { text: 'Now playing', tone: 'green' },
  PROMOTED: { text: 'Level up', tone: 'yellow' },
  DONE: { text: 'Cleared', tone: 'cyan' },
  BOOT: { text: 'Start', tone: 'pink' },
}

export default function LevelUpPage() {
  const root = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState(false)
  const [countdown, setCountdown] = useState(9)
  const { xp, level } = useProgress()
  const best = useRef(1)
  useReveal(root)

  // LEVEL UP! when a level is reached for the first time
  useEffect(() => {
    if (level <= best.current) return
    best.current = level
    showLevelUp(`LEVEL UP! LVL ${level} · ${LEVELS[level - 1].name.toUpperCase()}`)
  }, [level])

  useEffect(() => stopFx, [])

  // CONTINUE? 9…0, then again
  useEffect(() => {
    if (!motionAllowed()) return
    const id = window.setInterval(() => setCountdown((c) => (c === 0 ? 9 : c - 1)), 1000)
    return () => window.clearInterval(id)
  }, [])

  // ↑↑↓↓←→←→BA
  useEffect(() => {
    let at = 0
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      at = k === KONAMI[at] ? at + 1 : k === KONAMI[0] ? 1 : 0
      if (at < KONAMI.length) return
      at = 0
      showLevelUp('CHEAT CODE ON · 30 LIVES', 5200)
      celebrate(null, '+30 LIVES', { x: window.innerWidth / 2, y: window.innerHeight / 2 })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // close the phone menu on Escape
  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setMenu(false)
    scrollTo(id)
  }

  const current = LEVELS[level - 1]
  const firstYear = experience[experience.length - 1]

  return (
    <div className="lu" ref={root}>
      <div className="lu-stars" aria-hidden="true" />

      {/* ---------- HUD ---------- */}
      <header className="lu-hud">
        <a className="lu-hud__brand" href="#top" onClick={go('top')} aria-label="Jateen Yadav, back to start">
          <img className="lu-hud__face" src={AVATAR} alt="" width="72" height="72" />
          <span className="lu-hud__lvl">
            <b>LVL {level}</b>
            <span className="lu-xp" aria-label={`Page explored: ${xp}%`}>
              <i style={{ width: `${xp}%` }} />
            </span>
          </span>
        </a>
        <nav className="lu-hud__nav" aria-label="Sections">
          {LEVELS.slice(1).map((l) => (
            <a key={l.id} href={`#${l.id}`} onClick={go(l.id)} aria-current={current.id === l.id ? 'true' : undefined}>
              {l.nav}
            </a>
          ))}
        </nav>
        <div className="lu-hud__actions">
          <a className="lu-btn lu-btn--cyan lu-btn--sm" href={profile.resume} target="_blank" rel="noreferrer">
            Resume
          </a>
          <a className="lu-btn lu-btn--sm" href={`mailto:${profile.email}`}>
            Hire me
          </a>
        </div>
        <button
          type="button"
          className="lu-btn lu-btn--cyan lu-btn--sm lu-hud__menu"
          aria-expanded={menu}
          aria-controls="lu-menu"
          onClick={() => setMenu((m) => !m)}
        >
          {menu ? 'Close' : 'Menu'}
        </button>
      </header>
      {menu && (
        <div className="lu-menu" id="lu-menu">
          <p className="lu-menu__title">&gt; Select level</p>
          {LEVELS.map((l, i) => (
            <a key={l.id} href={`#${l.id}`} onClick={go(l.id)} aria-current={current.id === l.id ? 'true' : undefined}>
              <span>{String(i + 1).padStart(2, '0')}</span> {l.nav}
            </a>
          ))}
          <div className="lu-menu__actions">
            <a className="lu-btn lu-btn--cyan" href={profile.resume} target="_blank" rel="noreferrer">
              Resume
            </a>
            <a className="lu-btn" href={`mailto:${profile.email}`}>
              Hire me
            </a>
          </div>
        </div>
      )}

      <main>
        {/* ---------- 1. Player 1 ---------- */}
        <section className="lu-hero" id="top">
          <div className="lu-hero__copy">
            <p className="lu-eyebrow">Player 1 ready?</p>
            <h1 className="lu-hero__name">
              {hero.title[0]}
              <br />
              {hero.title[1]}
            </h1>
            <p className="lu-hero__line">{hero.line}</p>
            <p className="lu-hero__class">
              Class: <b>{profile.roles.join(' · ')}</b>
            </p>
            <div className="lu-hero__cta">
              <button
                type="button"
                className="lu-btn"
                onClick={(e) => {
                  celebrate(e.currentTarget, '+50 XP')
                  scrollTo('work')
                }}
              >
                Press start
              </button>
              <a className="lu-btn lu-btn--cyan" href={profile.resume} target="_blank" rel="noreferrer">
                Get resume
              </a>
            </div>
            <p className="lu-hero__status">
              <i aria-hidden="true" /> {profile.status}
            </p>
          </div>

          <div className="lu-card lu-player" data-reveal>
            <div className="lu-player__stage">
              <img className="lu-player__sprite" src={AVATAR} alt={`Pixel-art portrait of ${profile.name}`} width="72" height="72" />
            </div>
            <p className="lu-player__name">{profile.name}</p>
            <p className="lu-player__meta">
              {profile.location} · {stats[0].value} {stats[0].unit} in production
            </p>
            <div className="lu-player__hp">
              <span>HP</span>
              <span className="lu-bar lu-bar--pink">
                <i style={{ width: '100%' }} />
              </span>
            </div>
            <div className="lu-player__hp">
              <span>XP</span>
              <span className="lu-bar lu-bar--live">
                <i style={{ width: `${Math.max(5, xp)}%` }} />
              </span>
            </div>
            <p className="lu-player__tip">Tip: everything here is clickable.</p>
          </div>
        </section>

        {/* high-score ticker */}
        <div className="lu-ticker" aria-label="Highlights">
          <div className="lu-ticker__track">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 ? true : undefined}>
                {ticker.map((t) => (
                  <li key={t}>
                    <span aria-hidden="true">★</span> {t}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        {/* ---------- 2. Character sheet ---------- */}
        <section className="lu-section" id="about">
          <header className="lu-head" data-reveal>
            <span className="lu-head__lvl">Lvl 2</span>
            <h2>Character sheet</h2>
          </header>

          <div className="lu-about">
            <div className="lu-dialog" data-reveal>
              <p className="lu-dialog__who">{profile.firstName}:</p>
              <p className="lu-dialog__text">“{statement}”</p>
              <span className="lu-dialog__more" aria-hidden="true">
                ▼
              </span>
            </div>

            <dl className="lu-card lu-sheet" data-reveal>
              {spec.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <ul className="lu-stats">
            {stats.map((s) => (
              <li className="lu-card lu-stat" key={s.label} data-reveal>
                <p className="lu-stat__num">
                  <CountUp to={s.value} />
                  <small>{s.unit}</small>
                </p>
                <p className="lu-stat__label">{s.label}</p>
                <span className="lu-bar">
                  <i style={{ width: `${Math.round((s.value / s.max) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- 3. Skill tree ---------- */}
        <section className="lu-section" id="skills">
          <header className="lu-head" data-reveal>
            <span className="lu-head__lvl">Lvl 3</span>
            <h2>Skill tree</h2>
            <p>Five skills, one architecture. Tap one to equip it.</p>
          </header>
          <ul className="lu-skills">
            {modules.map((m, i) => (
              <li key={m.code} data-reveal style={{ '--d': `${i * 80}ms` } as React.CSSProperties}>
                <button type="button" className="lu-card lu-skill" onClick={(e) => celebrate(e.currentTarget, `${m.title.toUpperCase()} +50 XP`)}>
                  <span className="lu-skill__top">
                    <Pixels rows={ICONS[m.code]} className="lu-skill__icon" />
                    <span className="lu-skill__code">{m.code}</span>
                  </span>
                  <span className="lu-skill__title">{m.title}</span>
                  <span className="lu-skill__tag">{m.tagline}</span>
                  <span className="lu-skill__stack">{m.stack}</span>
                  <span className="lu-skill__log" aria-hidden="true">
                    {m.log.map((l) => (
                      <span key={l}>{l}</span>
                    ))}
                  </span>
                  <span className="lu-skill__equip">Equip ▶</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- 4. Quests ---------- */}
        <section className="lu-section" id="work">
          <header className="lu-head" data-reveal>
            <span className="lu-head__lvl">Lvl 4</span>
            <h2>Quests</h2>
            <p>Main quests I built end to end. Real demos, real links.</p>
          </header>

          <ol className="lu-quests">
            {projects.map((p) => (
              <li key={p.id} className="lu-quest" data-reveal>
                <div className="lu-quest__screen">
                  <ProjectMedia p={p} className="lu-quest__media" alt="" />
                  <span className="lu-quest__badge">{p.stamp === 'Live' ? 'Quest complete' : p.stamp}</span>
                </div>
                <div className="lu-card lu-quest__body">
                  <p className="lu-quest__no">Quest {p.index}</p>
                  <h3>{p.title}</h3>
                  <p className="lu-quest__kind">{p.kind}</p>
                  <p className="lu-quest__summary">{p.summary}</p>
                  <ul className="lu-quest__points">
                    {p.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                  <ul className="lu-chips" aria-label="Built with">
                    {p.stack.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <p className="lu-quest__status">
                    <span aria-hidden="true">■</span> {p.status}
                  </p>
                  <div className="lu-quest__links">
                    {p.links.map((l, i) => (
                      <a
                        key={l.href}
                        className={i === 0 ? 'lu-btn lu-btn--sm' : 'lu-btn lu-btn--cyan lu-btn--sm'}
                        href={l.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${p.title}: ${l.label}`}
                      >
                        {l.label === 'Live' ? 'Play live' : l.label === 'Code' ? 'View code' : l.label}
                      </a>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="lu-side" data-reveal>
            <h3 className="lu-side__title">Side quests</h3>
            <ul>
              {archive.map((a) => (
                <li key={a.title}>
                  <a className="lu-card lu-side__item" href={a.href} target="_blank" rel="noreferrer">
                    <b>{a.title}</b>
                    <span>{a.note}</span>
                    <i aria-hidden="true">▶</i>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- 5. Save file ---------- */}
        <section className="lu-section" id="log">
          <header className="lu-head" data-reveal>
            <span className="lu-head__lvl">Lvl 5</span>
            <h2>Save file</h2>
            <p>
              Every stage so far, from {firstYear.when.slice(0, 4)} to now.
            </p>
          </header>
          <ol className="lu-log">
            {experience.map((x, i) => {
              const badge = STATE_BADGE[x.state] ?? { text: x.state, tone: 'cyan' }
              return (
                <li key={x.when} className="lu-log__item" data-reveal>
                  <span className="lu-log__node" aria-hidden="true" />
                  <div className="lu-card lu-log__card">
                    <p className="lu-log__top">
                      <span className="lu-log__stage">Stage {experience.length - i}</span>
                      <span className={`lu-tag lu-tag--${badge.tone}`}>{badge.text}</span>
                    </p>
                    <h3>{x.role}</h3>
                    <p className="lu-log__co">
                      {x.company} · <time>{x.when}</time>
                    </p>
                    <ul>
                      {x.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* ---------- 6. Continue? ---------- */}
        <section className="lu-section lu-contact" id="contact">
          <div className="lu-contact__box" data-reveal>
            <p className="lu-eyebrow">Lvl 6</p>
            <h2>
              Continue?
              <span className="lu-contact__count" aria-hidden="true">
                {countdown}
              </span>
            </h2>
            <p className="lu-contact__line">Hiring for full stack, Flutter or AI work? Press start and say hi. I reply fast.</p>
            <a
              className="lu-btn lu-btn--big"
              href={`mailto:${profile.email}`}
              onClick={(e) => celebrate(e.currentTarget, '+1 CREDIT')}
            >
              Insert coin
            </a>
            <p className="lu-contact__mail">
              <a href={`mailto:${profile.email}`}>{profile.email}</a>
            </p>
            <ul className="lu-contact__socials">
              {profile.socials.map((s) => (
                <li key={s.href}>
                  <a className="lu-btn lu-btn--cyan lu-btn--sm" href={s.href} target="_blank" rel="noreferrer">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="lu-foot">
        <p className="lu-foot__big">Thanks for playing</p>
        <p>
          © {new Date().getFullYear()} {profile.name} · {profile.location}
        </p>
        <p className="lu-foot__cheat" aria-hidden="true">
          psst: ↑ ↑ ↓ ↓ ← → ← → B A
        </p>
      </footer>
    </div>
  )
}
