import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap, isFinePointer, prefersReducedMotion } from '../../lib/motion'
import { scrollVelocity } from './velocity'

/** Rest: heavy and wide. Under the cursor: light and condensed. Width only ever shrinks, so the line never overflows. */
const REST = { wght: 820, wdth: 125 }
const NEAR = { wght: 180, wdth: 62 }

type Props = { lines: string[]; label: string; id: string }

/**
 * The name set edge to edge, one fitted line per word. Each line is a flex row with its letters
 * pushed to both edges, so when letters near the cursor condense the gaps open up between them
 * and the first and last letters stay pinned to the grid. Scroll speed stretches the lines
 * (down) or squashes them (up), then they settle.
 */
export default function HeroName({ lines, label, id }: Props) {
  const root = useRef<HTMLHeadingElement>(null)

  // fit each line to the full width at its rest settings
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.kn-name__line'))
    const fit = () => {
      rows.forEach((line) => {
        const row = line.querySelector<HTMLElement>('.kn-name__row')
        if (!row) return
        line.style.fontSize = '100px'
        const letters = Array.from(row.children) as HTMLElement[]
        const sum = letters.reduce((a, l) => a + l.getBoundingClientRect().width, 0)
        const avail = row.clientWidth
        if (sum && avail) line.style.fontSize = `${Math.floor((100 * avail * 0.995) / sum * 10) / 10}px`
      })
    }
    fit()
    document.fonts?.ready.then(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const fine = isFinePointer()
    const lineEls = Array.from(el.querySelectorAll<HTMLElement>('.kn-name__line'))
    const letters = Array.from(el.querySelectorAll<HTMLElement>('.kn-l')).map((node) => ({ node, f: 0, last: -1 }))
    const mouse = { x: -9999, y: -9999, on: false }
    let inView = true
    let stretch = 1
    let skew = 0
    // the rest width comes from the stylesheet (wide on desktop, narrower on phones)
    let restW = REST.wdth
    const readRest = () => {
      const v = parseFloat(getComputedStyle(el).getPropertyValue('--wd'))
      restW = Number.isFinite(v) ? v : REST.wdth
    }
    readRest()
    window.addEventListener('resize', readRest)

    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting))
    io.observe(el)

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.on = true
    }
    const leave = () => (mouse.on = false)
    if (fine) {
      window.addEventListener('pointermove', move, { passive: true })
      document.documentElement.addEventListener('pointerleave', leave)
    }

    const tick = () => {
      if (!inView) return
      // velocity: stretch on the way down, squash on the way up
      const v = scrollVelocity()
      const goal = 1 + gsap.utils.clamp(-0.28, 0.42, v / 4200)
      stretch += (goal - stretch) * 0.16
      skew += (gsap.utils.clamp(-9, 9, v / -420) - skew) * 0.14
      lineEls.forEach((line, i) => {
        const s = i % 2 ? stretch : 1 + (stretch - 1) * 0.7
        line.style.transform = Math.abs(s - 1) < 0.002 && Math.abs(skew) < 0.02 ? '' : `scaleY(${s.toFixed(4)}) skewX(${(i % 2 ? -skew : skew).toFixed(3)}deg)`
      })

      if (!fine) return
      // proximity: read every rect first, then write, so the browser lays out once per frame
      const R = Math.max(180, window.innerWidth * 0.17)
      const rects = letters.map((l) => l.node.getBoundingClientRect())
      letters.forEach((l, i) => {
        let target = 0
        if (mouse.on) {
          const r = rects[i]
          const d = Math.hypot(mouse.x - (r.left + r.width / 2), mouse.y - (r.top + r.height / 2))
          const k = Math.max(0, 1 - d / R)
          target = k * k * (3 - 2 * k)
        }
        l.f += (target - l.f) * 0.12
        if (Math.abs(l.f) < 0.001) l.f = 0
        const q = Math.round(l.f * 400) / 400
        if (q === l.last) return
        l.last = q
        const wght = REST.wght + (NEAR.wght - REST.wght) * q
        const wdth = restW + (Math.min(NEAR.wdth, restW) - restW) * q
        l.node.style.fontVariationSettings = q === 0 ? '' : `"wght" ${wght.toFixed(1)}, "wdth" ${wdth.toFixed(2)}`
        l.node.classList.toggle('is-hot', q > 0.55)
      })
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      io.disconnect()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('resize', readRest)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  return (
    <h1 className="kn-name" id={id} aria-label={label} ref={root}>
      {lines.map((word, i) => (
        <span className="kn-name__line" key={i} data-line={i}>
          <span className="kn-name__mask">
            <span className="kn-name__row" aria-hidden="true">
              {Array.from(word).map((c, k) => (
                <span className="kn-l" key={k}>
                  {c}
                </span>
              ))}
            </span>
          </span>
        </span>
      ))}
    </h1>
  )
}
