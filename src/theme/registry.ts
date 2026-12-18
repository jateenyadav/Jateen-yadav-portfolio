import type { ComponentType } from 'react'
import type { Mode } from './mode'

/**
 * Every theme is a complete, self-contained skin over the same content (src/data).
 * To add a theme: create src/themes/<id>/index.tsx (default-export the page,
 * optionally export `fonts`), then add one entry below — and its id/background to
 * the boot script in index.html so the first paint uses the right colour.
 */
export type ThemeModule = {
  default: ComponentType
  /** CSS font shorthands to warm up before the theme is shown, e.g. '700 1em "Fraunces Variable"'. */
  fonts?: string[]
}

export type ThemeMeta = {
  id: string
  name: string
  tagline: string
  /** Page background, painted before the theme's code arrives (no flash). */
  background: string
  /** Mobile browser UI colour. */
  themeColor: string
  /** The mode the theme was designed in; the other one is styled too (see ./mode.ts). */
  mode: Mode
  /** Page background + browser UI colour of the other mode (painted before code arrives). */
  alt: { background: string; themeColor: string }
  /** [background, ink, accent] — drawn as the preview in the switcher. */
  swatch: [string, string, string]
  load: () => Promise<ThemeModule>
}

/** Page background for a theme in a given mode. */
export const backgroundFor = (t: ThemeMeta, mode: Mode) => (mode === t.mode ? t.background : t.alt.background)
export const themeColorFor = (t: ThemeMeta, mode: Mode) => (mode === t.mode ? t.themeColor : t.alt.themeColor)

/** Opposite-mode page colours, mirrored in the boot script in index.html. */
const ALT: Record<string, { background: string; themeColor: string }> = {
  noir: { background: '#f3efe7', themeColor: '#f3efe7' },
  liquid: { background: '#f1f1ef', themeColor: '#f1f1ef' },
  gallery: { background: '#121211', themeColor: '#121211' },
  kinetic: { background: '#111110', themeColor: '#111110' },
  chess: { background: '#f4f5fb', themeColor: '#f4f5fb' },
  assembly: { background: '#141413', themeColor: '#141413' },
  levelup: { background: '#f6f1ff', themeColor: '#f6f1ff' },
  orbit: { background: '#eef1f7', themeColor: '#eef1f7' },
  flow: { background: '#f3f2ef', themeColor: '#f3f2ef' },
  prism: { background: '#0e1014', themeColor: '#0e1014' },
  atlas: { background: '#eef2f6', themeColor: '#eef2f6' },
  signal: { background: '#f1f2f4', themeColor: '#f1f2f4' },
  retro: { background: '#f0ede2', themeColor: '#f0ede2' },
  mono: { background: '#f2f2ef', themeColor: '#f2f2ef' },
  blocks: { background: '#10202a', themeColor: '#10202a' },
}

/** Best first: the order the switcher lists them in. The first one is the default. */
export const THEMES: ThemeMeta[] = [
  {
    id: 'noir',
    name: 'Noir',
    tagline: 'A cinematic editorial cut',
    background: '#0b0a09',
    themeColor: '#0b0a09',
    mode: 'dark',
    alt: ALT.noir,
    swatch: ['#0b0a09', '#ece6da', '#f25a24'],
    load: () => import('../themes/noir'),
  },
  {
    id: 'liquid',
    name: 'Liquid',
    tagline: 'Liquid chrome that follows your hand',
    background: '#09090a',
    themeColor: '#09090a',
    mode: 'dark',
    alt: ALT.liquid,
    swatch: ['#09090a', '#d9dadd', '#ff5c10'],
    load: () => import('../themes/liquid'),
  },
  {
    id: 'gallery',
    name: 'Gallery',
    tagline: 'A white-cube show you walk through',
    background: '#ecebe6',
    themeColor: '#ecebe6',
    mode: 'light',
    alt: ALT.gallery,
    swatch: ['#ecebe6', '#1c1c1a', '#1f4a3b'],
    load: () => import('../themes/gallery'),
  },
  {
    id: 'kinetic',
    name: 'Kinetic',
    tagline: 'Swiss grid, type that moves with you',
    background: '#f2f0eb',
    themeColor: '#f2f0eb',
    mode: 'light',
    alt: ALT.kinetic,
    swatch: ['#f2f0eb', '#111110', '#d1241a'],
    load: () => import('../themes/kinetic'),
  },
  {
    id: 'chess',
    name: 'Chess',
    tagline: 'The original chessboard portfolio',
    background: '#0f0f17',
    themeColor: '#0f0f17',
    mode: 'dark',
    alt: ALT.chess,
    swatch: ['#0f0f17', '#f4f5fb', '#667eea'],
    load: () => import('../themes/chess'),
  },
  {
    id: 'assembly',
    name: 'Assembled',
    tagline: 'Print shop × assembly line',
    background: '#efede6',
    themeColor: '#efede6',
    mode: 'light',
    alt: ALT.assembly,
    swatch: ['#efede6', '#141413', '#ff4f1a'],
    load: () => import('../themes/assembly'),
  },
  {
    id: 'levelup',
    name: 'Level Up',
    tagline: 'My career as a retro video game',
    background: '#140c2b',
    themeColor: '#140c2b',
    mode: 'dark',
    alt: ALT.levelup,
    swatch: ['#140c2b', '#ffe14d', '#ff2e88'],
    load: () => import('../themes/levelup'),
  },
  {
    id: 'orbit',
    name: 'Orbit',
    tagline: 'A live 3D solar system you can fly through',
    background: '#060913',
    themeColor: '#060913',
    mode: 'dark',
    alt: ALT.orbit,
    swatch: ['#060913', '#eef1ff', '#ffb547'],
    load: () => import('../themes/orbit'),
  },
  {
    id: 'flow',
    name: 'Flow',
    tagline: 'Liquid metal you can stir',
    background: '#0d0d10',
    themeColor: '#0d0d10',
    mode: 'dark',
    alt: ALT.flow,
    swatch: ['#0d0d10', '#f1efe9', '#c8ff5a'],
    load: () => import('../themes/flow'),
  },
  {
    id: 'prism',
    name: 'Prism',
    tagline: 'Glass, light and refraction',
    background: '#eef0f4',
    themeColor: '#eef0f4',
    mode: 'light',
    alt: ALT.prism,
    swatch: ['#eef0f4', '#121318', '#3f6bff'],
    load: () => import('../themes/prism'),
  },
  {
    id: 'atlas',
    name: 'Atlas',
    tagline: 'A live globe of where the work goes',
    background: '#050a12',
    themeColor: '#050a12',
    mode: 'dark',
    alt: ALT.atlas,
    swatch: ['#050a12', '#e6f0ff', '#ffb000'],
    load: () => import('../themes/atlas'),
  },
  {
    id: 'signal',
    name: 'Signal',
    tagline: 'Particles that become your work',
    background: '#07080c',
    themeColor: '#07080c',
    mode: 'dark',
    alt: ALT.signal,
    swatch: ['#07080c', '#e8ecff', '#7cf0d0'],
    load: () => import('../themes/signal'),
  },
  {
    id: 'retro',
    name: 'Retro',
    tagline: 'A 1980s terminal you can type into',
    background: '#0b0d0a',
    themeColor: '#0b0d0a',
    mode: 'dark',
    alt: ALT.retro,
    swatch: ['#0b0d0a', '#ece6d4', '#6dff9a'],
    load: () => import('../themes/retro'),
  },
  {
    id: 'mono',
    name: 'Mono',
    tagline: 'Black & white, the footer steals the show',
    background: '#131313',
    themeColor: '#131313',
    mode: 'dark',
    alt: ALT.mono,
    swatch: ['#131313', '#f3f3f1', '#8f8f8b'],
    load: () => import('../themes/mono'),
  },
  {
    id: 'blocks',
    name: 'Blocks',
    tagline: 'A tiny island built from projects',
    background: '#bfe3f2',
    themeColor: '#bfe3f2',
    mode: 'light',
    alt: ALT.blocks,
    swatch: ['#bfe3f2', '#1d2433', '#ff6b4a'],
    load: () => import('../themes/blocks'),
  },
]

export const DEFAULT_THEME = THEMES[0].id
const STORAGE_KEY = 'jy-theme'

export const themeById = (id: string): ThemeMeta => THEMES.find((t) => t.id === id) ?? THEMES[0]
const isTheme = (id: string | null | undefined): id is string => Boolean(id && THEMES.some((t) => t.id === id))

/** ?theme=chess (shareable link) → choice made earlier in this tab → Noir. A new visit always opens on Noir. */
export function initialThemeId(): string {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('theme')
    if (isTheme(fromUrl)) return fromUrl
    const saved = window.sessionStorage.getItem(STORAGE_KEY)
    if (isTheme(saved)) return saved
  } catch {
    // storage blocked (private mode) — fall through to the default
  }
  return DEFAULT_THEME
}

export function persistTheme(id: string) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, id)
  } catch {
    // not fatal: the choice just won't survive a reload
  }
  // keep a shared link pointing at what the visitor is looking at
  const url = new URL(window.location.href)
  if (url.searchParams.has('theme')) {
    url.searchParams.set('theme', id)
    window.history.replaceState(null, '', url)
  }
}
