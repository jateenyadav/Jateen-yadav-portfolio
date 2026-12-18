/*
 * Level Up celebrations, ported from LifeOS (apps/web/src/ui/celebrate.js, arcade look):
 * square pixel confetti in yellow/pink/cyan/green with no rotation, a rising "+50 XP" word
 * and the full-width "LEVEL UP!" banner. Decorative only: aria-hidden, pointer-events none,
 * removed when done, and nothing runs under reduced motion.
 */
const COLOURS = ['#ffe14d', '#ff2e88', '#5ef0ff', '#7dff6b']
/** Daytime (light mode) confetti: the same four, deep enough to show on a pale page. */
const COLOURS_LIGHT = ['#f5b800', '#ff2e88', '#00a6bd', '#2fbf2a', '#1c1240']
/** Read at every burst, so a mode flip applies to the next celebration without a remount. */
const palette = () => (document.documentElement.dataset.mode === 'light' ? COLOURS_LIGHT : COLOURS)

export const motionAllowed = () => {
  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return true
  }
}

type Part = { x: number; y: number; vx: number; vy: number; life: number; c: string }

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let parts: Part[] = []
let frame = 0
let banner: HTMLElement | null = null

function ensureCanvas() {
  if (canvas) return ctx
  canvas = document.createElement('canvas')
  canvas.className = 'lu-fx-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas = null
    return null
  }
  const ratio = window.devicePixelRatio || 1
  canvas.width = window.innerWidth * ratio
  canvas.height = window.innerHeight * ratio
  document.body.appendChild(canvas)
  return ctx
}

/** Confetti finished: drop the canvas (words and banners time out on their own). */
function endConfetti() {
  cancelAnimationFrame(frame)
  frame = 0
  parts = []
  canvas?.remove()
  canvas = null
  ctx = null
}

/** The theme is leaving: clear everything at once. */
export function stopFx() {
  endConfetti()
  banner = null
  document.querySelectorAll('.lu-fx-word, .lu-fx-banner').forEach((n) => n.remove())
}

function step() {
  if (!ctx || !canvas) return
  const ratio = window.devicePixelRatio || 1
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  parts = parts.filter((p) => p.life > 0)
  const s = 6 * ratio
  for (const p of parts) {
    p.vy += 0.25
    p.vx *= 0.985
    p.x += p.vx
    p.y += p.vy
    p.life -= 0.014
    ctx.globalAlpha = Math.max(0, p.life)
    ctx.fillStyle = p.c
    ctx.fillRect(Math.round(p.x * ratio - s / 2), Math.round(p.y * ratio - s / 2), s, s)
  }
  if (parts.length) frame = requestAnimationFrame(step)
  else endConfetti()
}

function burst(x: number, y: number, count = 70) {
  if (!ensureCanvas()) return
  const colours = palette()
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const v = 3 + Math.random() * 6
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, life: 1, c: colours[i % colours.length] })
  }
  if (!frame) frame = requestAnimationFrame(step)
}

function floatWord(x: number, y: number, word: string) {
  const node = document.createElement('div')
  node.className = 'lu-fx-word'
  node.setAttribute('aria-hidden', 'true')
  node.textContent = word
  node.style.left = `${x}px`
  node.style.top = `${y}px`
  document.body.appendChild(node)
  setTimeout(() => node.remove(), 1200)
}

/** Confetti + a rising word from an element (or the point of a pointer event). */
export function celebrate(target: Element | null | undefined, word?: string, point?: { x: number; y: number }) {
  if (!motionAllowed()) return
  const rect = target?.getBoundingClientRect()
  if (!rect && !point) return
  const x = point?.x ?? rect!.left + rect!.width / 2
  const y = point?.y ?? rect!.top + rect!.height / 2
  burst(x, y)
  if (word) floatWord(x, (rect?.top ?? y) - 4, word)
}

/** "LEVEL UP! LVL 3" slides across the top (about 2 s; pass a longer `ms` to keep it up). */
export function showLevelUp(text: string, ms = 2200) {
  if (!motionAllowed()) return
  banner?.remove()
  const node = document.createElement('div')
  node.className = 'lu-fx-banner'
  node.setAttribute('aria-hidden', 'true')
  node.textContent = text
  node.style.animationDuration = `${ms}ms`
  // keep each pixel step about as quick as the default banner's, however long it stays
  node.style.animationTimingFunction = `steps(${Math.round(ms / 110)}, end)`
  document.body.appendChild(node)
  banner = node
  const rect = node.getBoundingClientRect()
  burst(rect.left + rect.width / 2, rect.top + rect.height, 50)
  setTimeout(() => {
    node.remove()
    if (banner === node) banner = null
  }, ms)
}
