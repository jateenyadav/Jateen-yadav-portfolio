import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap, isFinePointer, prefersReducedMotion } from '../../lib/motion'

/**
 * One huge word on springs. Each letter chases the same target with its own stiffness, so the
 * word stretches like a chain when it moves. With a mouse the word leans toward the cursor;
 * grab it to drag it anywhere, let go and it springs home. Touch and reduced motion: it stays put.
 */
export default function Hello({ word, id }: { word: string; id: string }) {
  const root = useRef<HTMLHeadingElement>(null)

  // fit the word edge to edge
  useLayoutEffect(() => {
    const el = root.current
    const row = el?.querySelector<HTMLElement>('.kn-hello__row')
    if (!el || !row) return
    const fit = () => {
      el.style.fontSize = '100px'
      const w = row.scrollWidth
      const avail = el.clientWidth
      if (w && avail) el.style.fontSize = `${Math.floor(((100 * avail) / w) * 0.985 * 10) / 10}px`
    }
    fit()
    document.fonts?.ready.then(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el || !isFinePointer() || prefersReducedMotion()) return
    const area = el.closest('section') ?? el
    const letters = Array.from(el.querySelectorAll<HTMLElement>('.kn-hello__l')).map((node, i, all) => ({
      node,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      k: 0.085 - (Math.abs(i - (all.length - 1) / 2) / all.length) * 0.07,
    }))
    const target = { x: 0, y: 0 }
    let drag: { sx: number; sy: number; ox: number; oy: number } | null = null
    let inside = false
    let center = { x: 0, y: 0 }
    let inView = false

    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting))
    io.observe(el)

    const measure = () => {
      const r = el.getBoundingClientRect()
      center = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (drag) {
        target.x = drag.ox + (e.clientX - drag.sx)
        target.y = drag.oy + (e.clientY - drag.sy)
        return
      }
      if (!inside) return
      measure()
      target.x = gsap.utils.clamp(-140, 140, (e.clientX - center.x) * 0.16)
      target.y = gsap.utils.clamp(-90, 90, (e.clientY - center.y) * 0.22)
    }
    const enter = () => (inside = true)
    const leave = () => {
      inside = false
      if (!drag) target.x = target.y = 0
    }
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      e.preventDefault()
      drag = { sx: e.clientX, sy: e.clientY, ox: target.x, oy: target.y }
      el.classList.add('is-drag')
    }
    const up = () => {
      if (!drag) return
      drag = null
      el.classList.remove('is-drag')
      target.x = target.y = 0
    }

    const tick = () => {
      if (!inView && !drag) return
      letters.forEach((l) => {
        l.vx += (target.x - l.x) * l.k
        l.vy += (target.y - l.y) * l.k
        l.vx *= 0.8
        l.vy *= 0.8
        l.x += l.vx
        l.y += l.vy
        const sk = gsap.utils.clamp(-14, 14, l.vx * -0.6)
        l.node.style.transform = Math.abs(l.x) + Math.abs(l.y) + Math.abs(l.vx) < 0.02 ? '' : `translate3d(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px,0) skewX(${sk.toFixed(2)}deg)`
      })
    }
    gsap.ticker.add(tick)
    area.addEventListener('pointerenter', enter)
    area.addEventListener('pointerleave', leave)
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    return () => {
      gsap.ticker.remove(tick)
      io.disconnect()
      area.removeEventListener('pointerenter', enter)
      area.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  return (
    <h2 className="kn-hello" id={id} ref={root} aria-label={word} data-cursor={isFinePointer() ? 'Drag' : undefined}>
      <span className="kn-hello__row" aria-hidden="true">
        {Array.from(word).map((c, i) => (
          <span className="kn-hello__l" key={i}>
            {c}
          </span>
        ))}
      </span>
    </h2>
  )
}
