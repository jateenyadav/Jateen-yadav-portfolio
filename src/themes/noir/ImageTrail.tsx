import { useEffect, useRef } from 'react'
import { gsap, isFinePointer, prefersReducedMotion } from '../../lib/motion'

/**
 * Moving the mouse across the area it covers leaves a trail of real stills from the projects:
 * one drops in every ~110px of travel, leans with the direction of travel, then sinks and fades.
 * Mouse only; touch screens and reduced motion get nothing (the area stays plain).
 */
export default function ImageTrail({ images, gap = 110 }: { images: string[]; gap?: number }) {
  const layer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = layer.current
    const area = el?.parentElement
    if (!el || !area || !images.length || !isFinePointer() || prefersReducedMotion()) return

    // a small pool of <img> nodes, reused round-robin
    const pool = Array.from({ length: 10 }, (_, i) => {
      const im = document.createElement('img')
      im.src = images[i % images.length]
      im.alt = ''
      im.decoding = 'async'
      im.draggable = false
      el.appendChild(im)
      return im
    })
    let next = 0
    let z = 1
    let last: { x: number; y: number } | null = null

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const r = area.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      if (!last) {
        last = { x, y }
        return
      }
      const dx = x - last.x
      const dy = y - last.y
      if (Math.hypot(dx, dy) < gap) return
      last = { x, y }

      const im = pool[next]
      next = (next + 1) % pool.length
      im.src = images[(next + z) % images.length]
      gsap.killTweensOf(im)
      gsap.set(im, { x: x - dx * 0.6, y: y - dy * 0.6, xPercent: -50, yPercent: -50, zIndex: z++, opacity: 1, scale: 0.55, rotate: gsap.utils.clamp(-14, 14, dx * 0.12) })
      gsap
        .timeline()
        .to(im, { x, y, scale: 1, duration: 0.55, ease: 'expo.out' })
        .to(im, { y: y + 70, scale: 0.75, opacity: 0, rotate: 0, duration: 0.8, ease: 'power3.in' }, 0.5)
    }
    const leave = () => (last = null)

    area.addEventListener('pointermove', move)
    area.addEventListener('pointerleave', leave)
    return () => {
      area.removeEventListener('pointermove', move)
      area.removeEventListener('pointerleave', leave)
      pool.forEach((im) => {
        gsap.killTweensOf(im)
        im.remove()
      })
    }
  }, [images, gap])

  return <div className="nr-trail" ref={layer} aria-hidden="true" />
}
