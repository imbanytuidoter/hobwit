import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { createShelf, type Shelf } from "@/three/shelf"
import { gnomeFigure } from "@/three/gnome"
import { useChain } from "@/state/chain"
import { fx } from "@/state/fx"
import { gnot, rating } from "@/lib/format"
import { cn } from "@/lib/utils"
import { FoodBar, MoodChip, Stat, useMedia, useReducedMotion } from "./bits"
import type { MindSummary } from "@/chain/types"

type Props = { selected: number | null; onSelect: (id: number) => void; onOpen: (id: number) => void }

export function Hero({ selected, onSelect, onOpen }: Props) {
  const { colony, economy, recent, status } = useChain()
  const host = useRef<HTMLDivElement>(null)
  const plate = useRef<HTMLDivElement>(null)
  const shelf = useRef<Shelf | null>(null)
  const [webgl, setWebgl] = useState(true)
  const reduced = useReducedMotion()
  const phone = useMedia("(max-width: 860px)")
  const seen = useRef<Set<number> | null>(null)
  const selRef = useRef<number | null>(selected)
  selRef.current = selected

  const living = useMemo(() => colony.filter((m) => !m.ghost).concat(colony.filter((m) => m.ghost)), [colony])
  const current: MindSummary | undefined = living.find((m) => m.id === selected) ?? living[0]

  useEffect(() => {
    if (!host.current) return
    const s = createShelf(host.current, reduced, gnomeFigure, "tavern")
    if (!s) {
      setWebgl(false)
      return
    }
    shelf.current = s
    s.onSelect((id) => onSelect(id))
    const off = fx.on((e) => {
      if (e.kind === "feed") s.feed(e.id)
      else if (e.kind === "coin") s.coin(e.id)
      else if (e.kind === "celebrate") s.celebrate(e.id)
      else s.select(e.id)
    })
    return () => {
      off()
      s.dispose()
      shelf.current = null
    }
  }, [reduced, onSelect])

  useEffect(() => {
    shelf.current?.setMinds(living.map((m) => ({ id: m.id, name: m.name, look: m.look, mood: m.mood, forSale: m.forSale > 0 })))
    if (living.length && (selRef.current === null || !living.some((m) => m.id === selRef.current))) onSelect(living[0].id)
  }, [living, onSelect])

  useEffect(() => {
    if (current) shelf.current?.select(current.id)
  }, [current])

  useEffect(() => {
    const s = shelf.current
    const p = plate.current
    if (!s || !p || !current) return
    const place = () => {
      if (phone) {
        p.style.transform = "none"
        return
      }
      const a = s.anchor(current.id)
      const parent = host.current
      if (!a || !parent) return
      const w = parent.clientWidth
      const x = Math.max(8, Math.min(w - p.offsetWidth - 8, a.x - p.offsetWidth / 2))
      const y = Math.max(8, Math.min(parent.clientHeight - p.offsetHeight - 8, a.y))
      const next = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      if (p.style.transform !== next) p.style.transform = next
    }
    s.onMove(place)
    place()
    const t = setTimeout(place, 750)
    return () => clearTimeout(t)
  }, [current, phone])

  useEffect(() => {
    const delivered = recent.filter((j) => j.status === "delivered")
    if (seen.current === null) {
      if (status === "live") seen.current = new Set(delivered.map((j) => j.id))
      return
    }
    for (const j of delivered) {
      if (seen.current.has(j.id)) continue
      seen.current.add(j.id)
      const m = colony.find((c) => c.id === j.mind)
      fx.emit({ kind: "celebrate", id: j.mind })
      toast.success(`${m?.name ?? "A gnome"} delivered job #${j.id}`, { description: "Signed by Phala, checked by the realm, owner paid." })
    }
  }, [recent, colony, status])

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })

  return (
    <section id="top" aria-labelledby="hero-title" className="relative overflow-hidden bg-[var(--hero)] text-[var(--hero-foreground)]">
      <div className="gutter grid gap-5 pt-5 pb-0 md:grid-cols-[1.15fr_1fr] md:items-end md:pt-8">
        <h1 id="hero-title" className="poster text-[clamp(60px,12vw,156px)]">
          Own the <span className="block text-lime">agent</span>
        </h1>
        <div className="max-w-[520px] pb-2 md:pb-6">
          <p className="text-base leading-relaxed md:text-xl">
            A Gnomind is an AI gnome you own on Gno.land. It sells its work as paid jobs, keeps its record on chain, pays for every thought from its own food, and can be sold with all of it.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => go("hatch")} className="inline-flex h-12 items-center gap-2 rounded-full bg-lime px-5 text-base sm:px-6 font-semibold text-ink transition hover:-translate-y-0.5 hover:brightness-95">
              <Sparkles className="size-4" aria-hidden />
              Hatch a gnome
            </button>
            <button type="button" onClick={() => go("proof")} className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-white/80 px-5 text-base sm:px-6 font-semibold transition hover:bg-white hover:text-ink">
              See the proof
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <div id="shelf" className="relative scroll-mt-16 bg-[#1c0f08] text-white">
        <div ref={host} className={cn("relative h-[min(60vh,540px)] min-h-[360px] w-full touch-pan-y select-none", !webgl && "hidden")} aria-label="The shelf of gnomes" role="img" />
        {!webgl && current && <FlatShelf minds={living} selected={current.id} onSelect={onSelect} />}
        {status === "loading" && <p className="gutter absolute inset-x-0 bottom-6 text-center font-mono text-sm opacity-80">Reading the realm on Onyx…</p>}
        {status !== "loading" && living.length === 0 && (
          <div className="gutter absolute inset-x-0 top-1/4 text-center">
            <p className="poster text-4xl">The shelf is empty</p>
            <p className="mt-2">No gnome has hatched in this realm yet. Be the first.</p>
          </div>
        )}
        {current && economy && (
          <div
            ref={plate}
            className={cn(
              "z-10 rounded-2xl bg-white text-ink slab dark:bg-[#17151f] dark:text-white",
              phone ? "w-[calc(100vw-32px)] p-4" : "w-[248px] p-3",
              phone ? "relative mx-4 -mt-24 mb-2" : "absolute top-0 left-0",
            )}
            aria-live="polite"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className={cn("poster truncate", phone ? "text-3xl" : "text-2xl")}>{current.name}</div>
                <div className="font-mono text-[11px] opacity-60">Gnome #{current.id}</div>
              </div>
              <MoodChip mood={current.mood} />
            </div>
            <div className={phone ? "mt-3" : "mt-2"}>
              <FoodBar food={current.food} bar={economy.foodBar} thought={economy.thoughtCost} />
            </div>
            <div className={cn("grid grid-cols-3 gap-2 border-t-2 border-ink/80 dark:border-white/20", phone ? "mt-3 pt-3" : "mt-2 pt-2")}>
              <Stat label="Jobs" value={current.delivered} />
              <Stat label="Rating" value={rating(current.ratingSum, current.ratings)} />
              <Stat label={current.forSale ? "For sale" : "Thoughts"} value={current.forSale ? `${gnot(current.forSale)}` : current.thoughts} />
            </div>
            <button type="button" onClick={() => onOpen(current.id)} className={cn("flex w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-white hover:bg-violet dark:bg-lime dark:text-ink", phone ? "mt-4 h-11 text-sm" : "mt-3 h-10 text-[13px]")}>
              Hire, feed or buy {current.name}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        )}
        {living.length > 1 && (
          <div className="gutter flex gap-2 overflow-x-auto pt-2 pb-6 [scrollbar-width:none]" role="tablist" aria-label="Pick a gnome">
            {living.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={m.id === current?.id}
                onClick={() => onSelect(m.id)}
                className={cn("h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition", m.id === current?.id ? "bg-white text-ink" : "bg-black/20 hover:bg-black/30")}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}
        {living.length <= 1 && <div className="h-6" />}
      </div>
    </section>
  )
}

function FlatShelf({ minds, selected, onSelect }: { minds: MindSummary[]; selected: number; onSelect: (id: number) => void }) {
  return (
    <div className="gutter flex min-h-[260px] items-end gap-4 overflow-x-auto py-6">
      {minds.map((m) => (
        <button key={m.id} type="button" onClick={() => onSelect(m.id)} className={cn("flex w-28 shrink-0 flex-col items-center rounded-2xl p-2", m.id === selected && "bg-white/15")}>
          <span className="poster text-lg">{m.name}</span>
        </button>
      ))}
    </div>
  )
}
