import '@fontsource-variable/bodoni-moda/opsz.css'
import '@fontsource-variable/bodoni-moda/opsz-italic.css'
import '@fontsource-variable/geist-mono/wght.css'
import css from './noir.css?inline'
import { useThemeStyles } from '../../theme/useThemeStyles'
import NoirPage from './NoirPage'

export const fonts = ['400 1em "Bodoni Moda Variable"', 'italic 400 1em "Bodoni Moda Variable"', '400 1em "Geist Mono Variable"']

/** "Noir": a cinematic editorial cut. Ink ground, bone type, one ember accent, the portrait as a print you can stir. */
export default function NoirTheme() {
  useThemeStyles(css, 'noir')
  return <NoirPage />
}
