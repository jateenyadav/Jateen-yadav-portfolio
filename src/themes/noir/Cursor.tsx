import { useEffect, useRef } from 'react'
import { gsap, isFinePointer, prefersReducedMotion } from '../../lib/motion'

/**
 * A dot that inverts whatever it crosses, and a ring that trails it. Over a link or button the
 * ring opens up; over anything with data-cursor="Label" it fills with ember and says the label.
 * Mouse and trackpad only; touch screens and reduced motion keep the system cursor.
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const d = dot.current
    const r = ring.current
    const l = label.current
    if (!d || !r || !l || !isFinePointer() || prefersReducedMotion()) return
    const root = document.documentElement
    root.classList.add('nr-has-cursor')

    const dx = gsap.quickTo(d, 'x', { duration: 0.12, ease: 'power3.out' })
    const dy = gsap.quickTo(d, 'y', { duration: 0.12, ease: 'power3.out' })
    const rx = gsap.quickTo(r, 'x', { duration: 0.55, ease: 'power3.out' })
    const ry = gsap.quickTo(r, 'y', { duration: 0.55, ease: 'power3.out' })
    let shown = false
    let mode = ''

    const set = (next: string, text = '') => {
      if (next === mode && l.textContent === text) return
      mode = next
      r.dataset.mode = next
      d.dataset.mode = next
      l.textContent = text
    }

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!shown) {
        shown = true
        gsap.set([d, r], { x: e.clientX, y: e.clientY })
        gsap.to([d, r], { autoAlpha: 1, duration: 0.3 })
      }
      dx(e.clientX)
      dy(e.clientY)
      rx(e.clientX)
      ry(e.clientY)
    }
    const over = (e: PointerEvent) => {
      const t = e.target as Element | null
      const labelled = t?.closest<HTMLElement>('[data-cursor]')
      if (labelled) return set('label', labelled.dataset.cursor ?? '')
      if (t?.closest('a, button, [role="button"], input, label, summary')) return set('link')
      set('')
    }
    const leaveWindow = () => {
      shown = false
      gsap.to([d, r], { autoAlpha: 0, duration: 0.2 })
    }
    const down = () => r.classList.add('is-down')
    const up = () => r.classList.remove('is-down')

    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerleave', leaveWindow)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      root.classList.remove('nr-has-cursor')
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerleave', leaveWindow)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  return (
    <>
      <div className="nr-cursor-ring" ref={ring} aria-hidden="true">
        <span ref={label} />
      </div>
      <div className="nr-cursor-dot" ref={dot} aria-hidden="true" />
    </>
  )
}
