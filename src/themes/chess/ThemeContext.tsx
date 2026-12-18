// The chess portfolio's dark / light toggle, now driven by the site-wide mode (src/theme/mode.ts):
// its own button and the floating switcher's sun/moon stay in step.
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react'
import { toggleMode, useColorMode, type Mode } from '../../theme/mode'

const ThemeContext = createContext<{ theme: Mode; toggleTheme: () => void }>({
  theme: 'dark',
  toggleTheme: () => {},
})

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const theme = useColorMode()

  // the chess CSS keys off [data-theme]
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  // Leaving the chess skin: drop its dark/light attribute so other skins start clean.
  useEffect(() => () => document.documentElement.removeAttribute('data-theme'), [])

  const toggleTheme = useCallback(() => toggleMode(), [])

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)

export default ThemeContext
