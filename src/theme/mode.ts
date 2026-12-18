import { useSyncExternalStore } from 'react'

/**
 * Light / dark for every theme. Each theme has a native mode (registry `mode`) and also styles the other
 * one. A visitor's explicit choice (the sun/moon button) is kept in localStorage and applies to every
 * theme; without one, each theme opens in its native mode.
 *
 * The current mode lives on <html data-mode="light|dark">, so theme CSS can read it:
 *   html[data-mode='light'] .nr { --bg: #f3efe7; ... }
 * Scenes and canvases read it with useColorMode() and update live (no remount).
 */
export type Mode = 'light' | 'dark'

const KEY = 'jy-mode'
const listeners = new Set<() => void>()

export function savedMode(): Mode | null {
  try {
    const m = localStorage.getItem(KEY)
    return m === 'light' || m === 'dark' ? m : null
  } catch {
    return null
  }
}

export function currentMode(): Mode {
  return document.documentElement.dataset.mode === 'light' ? 'light' : 'dark'
}

function write(mode: Mode) {
  const root = document.documentElement
  if (root.dataset.mode === mode) return
  root.dataset.mode = mode
  root.style.colorScheme = mode
  listeners.forEach((l) => l())
}

/** Called when a theme mounts: the visitor's choice, else the theme's native mode. */
export function applyModeFor(native: Mode) {
  write(savedMode() ?? native)
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Switch mode, revealed as a circle growing from `origin` (the button that was pressed). */
export function setMode(mode: Mode, origin?: { x: number; y: number }) {
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // not saved, still switches
  }
  if (!document.startViewTransition || reducedMotion() || currentMode() === mode) {
    write(mode)
    return
  }
  const root = document.documentElement
  root.dataset.sxFx = 'mode'
  const t = document.startViewTransition(() => write(mode))
  t.ready
    .then(() => {
      const x = origin?.x ?? window.innerWidth / 2
      const y = origin?.y ?? window.innerHeight / 2
      const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => undefined)
  t.finished.finally(() => delete root.dataset.sxFx)
}

export const toggleMode = (origin?: { x: number; y: number }) => setMode(currentMode() === 'dark' ? 'light' : 'dark', origin)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** The current mode; re-renders when it changes. */
export const useColorMode = (): Mode => useSyncExternalStore(subscribe, currentMode, () => 'dark')
