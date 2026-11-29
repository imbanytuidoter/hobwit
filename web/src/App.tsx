import { useCallback, useState } from "react"
import { TopBar } from "@/components/game/TopBar"
import { Hero } from "@/components/game/Hero"
import { MindSheet } from "@/components/game/MindSheet"
import { MePanel } from "@/components/game/MePanel"
import { Footer, Hatch, LiveFeed, Proof } from "@/components/game/Sections"

export default function App() {
  const [selected, setSelected] = useState<number | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)
  const [me, setMe] = useState(false)
  const select = useCallback((id: number) => setSelected(id), [])
  const open = useCallback((id: number) => {
    setSelected(id)
    setMe(false)
    setOpenId(id)
  }, [])
  return (
    <>
      <TopBar onMe={() => setMe(true)} />
      <main>
        <Hero selected={selected} onSelect={select} onOpen={open} />
        <LiveFeed onOpen={open} />
        <Hatch onHatched={(id) => { setSelected(id); document.getElementById("top")?.scrollIntoView({ behavior: "smooth" }); setTimeout(() => setOpenId(id), 700) }} />
        <Proof />
      </main>
      <Footer />
      <MindSheet id={openId} onClose={() => setOpenId(null)} />
      <MePanel open={me} onClose={() => setMe(false)} onOpenMind={open} />
    </>
  )
}
