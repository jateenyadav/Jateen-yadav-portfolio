import { useEffect, useRef } from 'react'
import { gsap, isFinePointer, prefersReducedMotion } from '../../lib/motion'

/**
 * A cursor that changes shape with what it is over:
 *  - plain page: a small paper dot that inverts whatever it crosses (blend circle)
 *  - a link or button: a red disc with an arrow
 *  - anything with data-cursor="Label": a red pill that says the label ("View", "Drag")
 * Mouse and trackpad only. Touch screens and reduced motion keep the system cursor.
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const d = dot.current
    const t = tag.current
    const l = text.current
    if (!d || !t || !l || !isFinePointer() || prefersReducedMotion()) return
    const root = document.documentElement
    root.classList.add('kn-has-cursor')

    const dx = gsap.quickTo(d, 'x', { duration: 0.1, ease: 'power3.out' })
    const dy = gsap.quickTo(d, 'y', { duration: 0.1, ease: 'power3.out' })
    const tx = gsap.quickTo(t, 'x', { duration: 0.35, ease: 'power3.out' })
    const ty = gsap.quickTo(t, 'y', { duration: 0.35, ease: 'power3.out' })
    let shown = false
    let mode = '-'
    let label = ''

    const set = (next: string, words = '') => {
      if (next === mode && words === label) return
      mode = next
      label = words
      t.dataset.mode = next
      d.dataset.mode = next
      l.textContent = words
    }

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!shown) {
        shown = true
        gsap.set([d, t], { x: e.clientX, y: e.clientY })
        gsap.to(d, { autoAlpha: 1, duration: 0.25 })
        gsap.to(t, { autoAlpha: 1, duration: 0.25 })
      }
      dx(e.clientX)
      dy(e.clientY)
      tx(e.clientX)
      ty(e.clientY)
    }
    const over = (e: PointerEvent) => {
      const el = e.target as Element | null
      const labelled = el?.closest<HTMLElement>('[data-cursor]')
      if (labelled) {
        const v = labelled.dataset.cursor ?? ''
        if (v === 'dot') return set('') // keep the small blend dot (over text that must stay readable)
        return v === 'arrow' ? set('arrow') : set('label', v)
      }
      if (el?.closest('a, button, [role="button"], label, summary')) return set('arrow')
      set('')
    }
    const leaveWindow = () => {
      shown = false
      gsap.to([d, t], { autoAlpha: 0, duration: 0.2 })
    }
    const down = () => t.classList.add('is-down')
    const up = () => t.classList.remove('is-down')

    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over)
    document.documentElement.addEventListener('pointerleave', leaveWindow)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    set('')
    return () => {
      root.classList.remove('kn-has-cursor')
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      document.documentElement.removeEventListener('pointerleave', leaveWindow)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  return (
    <>
      <div className="kn-cur-dot" ref={dot} aria-hidden="true" />
      <div className="kn-cur-tag" ref={tag} aria-hidden="true">
        <svg className="kn-cur-tag__arrow" viewBox="0 0 24 24" width="22" height="22">
          <path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </svg>
        <span ref={text} />
      </div>
    </>
  )
}
