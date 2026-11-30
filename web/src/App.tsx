import { useCallback, useEffect, useState } from "react"
import { TopBar } from "@/components/game/TopBar"
import { scrollToSection } from "@/lib/scroll"
import { Hero } from "@/components/game/Hero"
import { MindSheet } from "@/components/game/MindSheet"
import { MePanel } from "@/components/game/MePanel"
import { GuidePanel } from "@/components/game/GuidePanel"
import { Footer, Hatch, LiveFeed } from "@/components/game/Sections"
import { parseRoute, routeHash, type Route, type SheetTab } from "@/lib/route"

const NONE: Route = { kind: "none" }

function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])

  const go = useCallback((next: Route) => {
    const hash = routeHash(next)
    if (hash) {
      if (window.location.hash !== hash) window.location.hash = hash
    } else if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search)
    }
    setRoute(next)
  }, [])

  return [route, go] as const
}

export default function App() {
  const [route, go] = useRoute()
  const [selected, setSelected] = useState<number | null>(route.kind === "gnome" ? route.id : null)
  const select = useCallback((id: number) => setSelected(id), [])
  const open = useCallback(
    (id: number, tab?: SheetTab) => {
      setSelected(id)
      go(tab ? { kind: "gnome", id, tab } : { kind: "gnome", id })
    },
    [go],
  )
  const close = useCallback(() => go(NONE), [go])

  useEffect(() => {
    if (route.kind === "gnome") setSelected(route.id)
  }, [route])

  return (
    <>
      <TopBar onMe={() => go({ kind: "mine" })} onGuide={() => go({ kind: "guide" })} />
      <main>
        <Hero selected={selected} onSelect={select} onOpen={open} />
        <LiveFeed onOpen={(id) => open(id)} />
        <Hatch
          onHatched={(id) => {
            setSelected(id)
            scrollToSection("top")
            window.setTimeout(() => open(id), 700)
          }}
        />
      </main>
      <Footer />
      <MindSheet id={route.kind === "gnome" ? route.id : null} tab={route.kind === "gnome" ? route.tab : undefined} onClose={close} />
      <MePanel open={route.kind === "mine"} onClose={close} onOpenMind={(id) => open(id)} onGuide={() => go({ kind: "guide" })} />
      <GuidePanel open={route.kind === "guide"} onClose={close} onSection={scrollToSection} />
    </>
  )
}
