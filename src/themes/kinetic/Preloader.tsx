import { useRef } from 'react'
import { gsap, useGSAP, getLenis } from '../../lib/motion'
import { profile } from '../../data/content'

const KEY = 'jy-kinetic-intro'
const STRIPS = 12

export function introWanted(reduce: boolean) {
  if (reduce) return false
  try {
    return !window.sessionStorage.getItem(KEY)
  } catch {
    return false
  }
}

/**
 * Ink screen, paper type. The grid draws itself, the letters of the name jump into their cells
 * in hard steps while a counter runs to 100, then the twelve columns split open (odd ones up,
 * even ones down) onto the page underneath.
 */
export default function Preloader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const rows = [profile.firstName.toUpperCase(), profile.lastName.toUpperCase()]

  useGSAP(
    () => {
      const el = root.current
      if (!el) return
      getLenis()?.stop()
      document.documentElement.classList.add('kn-locked')
      const fonts = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve()
      const portrait = new Promise<void>((res) => {
        const im = new Image()
        im.onload = im.onerror = () => res()
        im.src = profile.portrait
        window.setTimeout(res, 2500)
      })
      const ready = Promise.all([fonts, portrait])
      // StrictMode mounts twice: a reverted timeline must never be resumed by the promise above
      let alive = true

      const count = { v: 0 }
      const show = () => {
        if (num.current) num.current.textContent = String(Math.round(count.v)).padStart(3, '0')
        el.style.setProperty('--p', String(count.v / 100))
      }
      const cell = () => el.querySelector<HTMLElement>('.kn-pre__cell')?.getBoundingClientRect() ?? { width: 100, height: 100 }
      const letters = gsap.utils.shuffle(gsap.utils.toArray<HTMLElement>('.kn-pre__l'))

      const tl = gsap.timeline()
      tl.from('.kn-pre__grid i', { scaleY: 0, duration: 0.9, ease: 'expo.inOut', stagger: { each: 0.035, from: 'start' } }, 0)
        .from('.kn-pre__meta > *', { yPercent: 110, duration: 0.7, ease: 'expo.out', stagger: 0.05 }, 0.25)
        .from(
          letters,
          {
            // each letter lands from a neighbouring cell, moving in whole-cell jumps
            x: () => cell().width * gsap.utils.random([-2, -1, 1, 2]),
            y: () => cell().height * gsap.utils.random([-1, 1, 2]),
            opacity: 0,
            duration: 0.42,
            ease: 'steps(3)',
            stagger: 0.11,
          },
          0.35,
        )
        .to(count, { v: 88, duration: 1.6, ease: 'power2.inOut', onUpdate: show }, 0.2)
        .add(() => {
          tl.pause()
          ready.then(() => { if (alive) tl.resume() })
        })
        .to(count, { v: 100, duration: 0.4, ease: 'power2.out', onUpdate: show })
        .to('.kn-pre__l', { clipPath: 'inset(0% 0% 100% 0%)', yPercent: -18, duration: 0.55, ease: 'expo.in', stagger: { each: 0.025, from: 'random' } }, '+=0.12')
        .to('.kn-pre__meta > *, .kn-pre__count', { yPercent: -110, duration: 0.5, ease: 'expo.in', stagger: 0.03 }, '<')
        .to('.kn-pre__grid', { opacity: 0, duration: 0.3 }, '-=0.15')
        .addLabel('split', '-=0.15')
        // the page's entrance starts just before the columns part, so the name is already rising as they open
        .add(() => onReveal(), 'split-=0.3')
        .to('.kn-pre__strip', { yPercent: (i: number) => (i % 2 ? 101 : -101), duration: 1.05, ease: 'expo.inOut', stagger: { each: 0.035, from: 'center' } }, 'split')
        .add(() => {
          document.documentElement.classList.remove('kn-locked')
          getLenis()?.start()
          try {
            window.sessionStorage.setItem(KEY, '1')
          } catch {
            // the intro will simply play again next visit
          }
          onDone()
        })
      return () => {
        alive = false
        tl.kill()
        document.documentElement.classList.remove('kn-locked')
        getLenis()?.start()
      }
    },
    { scope: root },
  )

  return (
    <div className="kn-pre" ref={root} aria-hidden="true">
      <div className="kn-pre__strips">
        {Array.from({ length: STRIPS }, (_, i) => (
          <i className="kn-pre__strip" key={i} />
        ))}
      </div>
      <div className="kn-pre__grid kn-gridlines">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <div className="kn-pre__meta">
        <span>{profile.name}</span>
        <span>Portfolio {new Date().getFullYear()}</span>
        <span>{profile.location}</span>
      </div>
      <div className="kn-pre__name">
        {rows.map((word, r) => (
          <div className="kn-pre__row" key={r}>
            {Array.from({ length: 6 }, (_, k) => (
              <span className="kn-pre__cell" key={k}>
                {word[k] && <span className="kn-pre__l">{word[k]}</span>}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="kn-pre__foot">
        <span className="kn-pre__bar">
          <i />
        </span>
        <span className="kn-pre__mask">
          <span className="kn-pre__count" ref={num}>
            000
          </span>
        </span>
      </div>
    </div>
  )
}
