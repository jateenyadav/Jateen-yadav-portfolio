import '@fontsource/press-start-2p/400.css'
import '@fontsource/vt323/400.css'
import css from './levelup.css?inline'
import { useThemeStyles } from '../../theme/useThemeStyles'
import LevelUpPage from './LevelUpPage'

export const fonts = ['400 1em "Press Start 2P"', '400 1em "VT323"']

/** "Level Up": the LifeOS Level Up look as a portfolio — the career as a retro video game. */
export default function LevelUpTheme() {
  useThemeStyles(css, 'levelup')
  return <LevelUpPage />
}
