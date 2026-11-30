import { useCallback, useEffect, useState } from "react"
import { TopBar } from "@/components/game/TopBar"
import { scrollToSection } from "@/lib/scroll"
import { Hero } from "@/components/game/Hero"
import { MindSheet } from "@/components/game/MindSheet"
import { MePanel } from "@/components/game/MePanel"
import { GuidePanel } from "@/components/game/GuidePanel"
import { Footer, Hatch, LiveFeed } from "@/components/game/Sections"
import { Market } from "@/components/game/Market"
import { useReplyNotice } from "@/components/game/useReplyNotice"
import { useSoldNotice } from "@/components/game/useSoldNotice"
import { parseRoute, routeHash, type Route, type SheetTab } from "@/lib/route"

const NONE: Route = { kind: "none" }

function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener("hashchange", sync)
    window.addEventListener("popstate", sync)
    return () => {
      window.removeEventListener("hashchange", sync)
      window.removeEventListener("popstate", sync)
    }
  }, [])

  const go = useCallback((next: Route) => {
    const hash = routeHash(next)
    const pushed = window.history.state?.app === true
    const base = window.location.pathname + window.location.search
    if (hash) {
      if (window.location.hash !== hash) {
        if (pushed) window.history.replaceState({ app: true }, "", base + hash)
        else window.history.pushState({ app: true }, "", base + hash)
      }
      setRoute(next)
      return
    }
    if (pushed) {
      window.history.back()
      return
    }
    if (window.location.hash) window.history.replaceState(null, "", base)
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

  const toHatch = useCallback(() => scrollToSection("hatch"), [])
  useSoldNotice(toHatch)
  const readReply = useCallback((id: number) => open(id, "hire"), [open])
  useReplyNotice(readReply)

  return (
    <>
      <TopBar onMe={() => go({ kind: "mine" })} onGuide={() => go({ kind: "guide" })} />
      <main>
        <Hero selected={selected} onSelect={select} onOpen={open} />
        <LiveFeed onOpen={(id) => open(id)} />
        <Market onOpen={open} />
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
