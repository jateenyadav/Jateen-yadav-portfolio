import { gsap } from '../../lib/motion'

/**
 * One shared reading of how fast the page is scrolling, in px per second (signed: + is down).
 * Works with Lenis and with native scroll alike, because it reads window.scrollY each frame.
 * Everything kinetic on the page (hero stretch, marquee, badge) reads from here.
 */
const state = { v: 0, users: 0 }
let lastY = 0
let lastT = 0

function tick(time: number) {
  const y = window.scrollY
  const t = time * 1000
  const dt = Math.max(1, t - lastT)
  const raw = ((y - lastY) / dt) * 1000
  lastY = y
  lastT = t
  // ease toward the new reading so one jumpy frame never snaps the type
  state.v += (gsap.utils.clamp(-6000, 6000, raw) - state.v) * 0.18
  if (Math.abs(state.v) < 0.5) state.v = 0
}

export function startVelocity() {
  if (state.users++ === 0) {
    lastY = window.scrollY
    lastT = gsap.ticker.time * 1000
    gsap.ticker.add(tick)
  }
  return () => {
    if (--state.users === 0) {
      gsap.ticker.remove(tick)
      state.v = 0
    }
  }
}

export const scrollVelocity = () => state.v
