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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initial)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#2a1b8f" : "#5b3df5")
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
