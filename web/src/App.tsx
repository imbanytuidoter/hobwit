import { useCallback, useState } from "react"
import { TopBar } from "@/components/game/TopBar"
import { Hero, type SheetTab } from "@/components/game/Hero"
import { MindSheet } from "@/components/game/MindSheet"
import { MePanel } from "@/components/game/MePanel"
import { Footer, Hatch, LiveFeed } from "@/components/game/Sections"

export default function App() {
  const [selected, setSelected] = useState<number | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)
  const [tab, setTab] = useState<SheetTab | undefined>(undefined)
  const [me, setMe] = useState(false)
  const select = useCallback((id: number) => setSelected(id), [])
  const open = useCallback((id: number, t?: SheetTab) => {
    setSelected(id)
    setTab(t)
    setMe(false)
    setOpenId(id)
  }, [])
  return (
    <>
      <TopBar onMe={() => setMe(true)} />
      <main>
        <Hero selected={selected} onSelect={select} onOpen={open} />
        <LiveFeed onOpen={(id) => open(id)} />
        <Hatch onHatched={(id) => { setSelected(id); document.getElementById("top")?.scrollIntoView({ behavior: "smooth" }); setTimeout(() => setOpenId(id), 700) }} />
      </main>
      <Footer />
      <MindSheet id={openId} tab={tab} onClose={() => setOpenId(null)} />
      <MePanel open={me} onClose={() => setMe(false)} onOpenMind={(id) => open(id)} />
    </>
  )
}
