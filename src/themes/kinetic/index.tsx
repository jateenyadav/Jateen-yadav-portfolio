import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/martian-mono/wdth.css'
import css from './kinetic.css?inline'
import { useThemeStyles } from '../../theme/useThemeStyles'
import KineticPage from './KineticPage'

export const fonts = ['800 1em "Archivo Variable"', '400 1em "Archivo Variable"', '400 1em "Martian Mono Variable"']

/** "Kinetic": Swiss grid, paper and ink, one signal red, and type that moves with you. */
export default function KineticTheme() {
  useThemeStyles(css, 'kinetic')
  return <KineticPage />
}
