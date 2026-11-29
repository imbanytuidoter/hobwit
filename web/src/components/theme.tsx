import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

type Theme = "light" | "dark"
type Ctx = { resolvedTheme: Theme; theme: Theme; setTheme: (t: Theme) => void }

const ThemeCtx = createContext<Ctx>({ resolvedTheme: "light", theme: "light", setTheme: () => {} })
const KEY = "hm-theme"

function initial(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    if (v === "dark" || v === "light") return v
  } catch {
    return "light"
  }
  return "light"
}

export function ThemeProvider({ children, forced }: { children: ReactNode; forced?: Theme }) {
  const [chosen, setThemeState] = useState<Theme>(initial)
  const theme = forced ?? chosen
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#120a06" : "#5b3df5")
  }, [theme])
  const setTheme = (t: Theme) => {
    setThemeState(t)
    try {
      localStorage.setItem(KEY, t)
    } catch {
      return
    }
  }
  return <ThemeCtx.Provider value={{ theme, resolvedTheme: theme, setTheme }}>{children}</ThemeCtx.Provider>
}

export const useTheme = () => useContext(ThemeCtx)
