import '@fontsource-variable/big-shoulders-display/wght'
import '@fontsource-variable/sora/wght.css'
import '@fontsource-variable/red-hat-mono/wght.css'
import css from './liquid.css?inline'
import { useThemeStyles } from '../../theme/useThemeStyles'
import LiquidPage from './LiquidPage'

export const fonts = ['900 1em "Big Shoulders Display Variable"', '800 1em "Big Shoulders Display Variable"', '400 1em "Sora Variable"', '500 1em "Red Hat Mono Variable"']

/** "Liquid": a full-screen sheet of liquid chrome that ripples after the cursor and pulls into a sphere at the end. */
export default function LiquidTheme() {
  useThemeStyles(css, 'liquid')
  return <LiquidPage />
}
