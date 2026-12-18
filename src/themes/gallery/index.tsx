import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/instrument-sans/wght.css'
import css from './gallery.css?inline'
import { useThemeStyles } from '../../theme/useThemeStyles'
import GalleryPage from './GalleryPage'

export const fonts = ['400 1em "Instrument Serif"', 'italic 400 1em "Instrument Serif"', '400 1em "Instrument Sans Variable"', '600 1em "Instrument Sans Variable"']

/** "Gallery": a white-cube exhibition. The works hang in a 3D rotunda you walk through by scrolling. */
export default function GalleryTheme() {
  useThemeStyles(css, 'gallery')
  return <GalleryPage />
}
