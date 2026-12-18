import { useEffect, useRef } from 'react'
import { gsap, isFinePointer, prefersReducedMotion } from '../../lib/motion'

/**
 * A thin graphite ring with a dot. Over a link or button the ring opens; over anything with
 * data-cursor="Label" it fills with gallery green and says the label (the hall sets "Drag" or
 * "View" on itself as you move, plus data-cursor-title with the work's name).
 * Mouse and trackpad only; touch screens and reduced motion keep the system cursor.
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const tag = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const d = dot.current
    const r = ring.current
    const l = label.current
    const t = tag.current
    if (!d || !r || !l || !t || !isFinePointer() || prefersReducedMotion()) return
    const root = document.documentElement
    root.classList.add('gl-has-cursor')

    const dx = gsap.quickTo(d, 'x', { duration: 0.1, ease: 'power3.out' })
    const dy = gsap.quickTo(d, 'y', { duration: 0.1, ease: 'power3.out' })
    const rx = gsap.quickTo(r, 'x', { duration: 0.5, ease: 'power3.out' })
    const ry = gsap.quickTo(r, 'y', { duration: 0.5, ease: 'power3.out' })
    let shown = false
    let key = ''

    const read = (target: Element | null) => {
      const labelled = target?.closest<HTMLElement>('[data-cursor]')
      let mode = ''
      let text = ''
      let title = ''
      if (labelled) {
        text = labelled.dataset.cursor ?? ''
        title = labelled.dataset.cursorTitle ?? ''
        mode = text ? (labelled.dataset.cursorTone === 'quiet' ? 'quiet' : 'label') : ''
        if (target?.closest('a, button') && labelled.contains(target.closest('a, button'))) {
          // a real control inside a labelled area (e.g. a button over the hall) wins
          const ctl = target.closest<HTMLElement>('a, button')
          if (ctl && ctl !== labelled && !ctl.dataset.cursor) {
            mode = 'link'
            text = ''
            title = ''
          }
        }
      } else if (target?.closest('a, button, [role="button"], input, label, summary')) mode = 'link'
      const next = `${mode}|${text}|${title}`
      if (next === key) return
      key = next
      r.dataset.mode = mode
      d.dataset.mode = mode
      l.textContent = text
      t.textContent = title
      t.dataset.on = title ? 'true' : 'false'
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
      read(e.target as Element | null)
    }
    // the hall changes its own label while the pointer rests on it
    const relabel = () => read(document.elementFromPoint(Number(gsap.getProperty(d, 'x')), Number(gsap.getProperty(d, 'y'))))
    window.addEventListener('gl-cursor', relabel)
    // scrolling moves the page under a resting pointer: read what is under it again
    let raf = 0
    const onScroll = () => {
      if (!shown || raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        relabel()
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    const leaveWindow = () => {
      shown = false
      gsap.to([d, r], { autoAlpha: 0, duration: 0.2 })
    }
    const down = () => r.classList.add('is-down')
    const up = () => r.classList.remove('is-down')

    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leaveWindow)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      root.classList.remove('gl-has-cursor')
      window.removeEventListener('gl-cursor', relabel)
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leaveWindow)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  return (
    <>
      <div className="gl-cursor" ref={ring} aria-hidden="true">
        <span className="gl-cursor__label" ref={label} />
        <span className="gl-cursor__tag" ref={tag} />
      </div>
      <div className="gl-cursor-dot" ref={dot} aria-hidden="true" />
    </>
  )
}
