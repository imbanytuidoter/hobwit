import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Coins, Cookie, MessageCircle, MousePointerClick, ShieldCheck, ShoppingBag, Sparkles, Trophy } from "lucide-react"
import { toast } from "sonner"
import { createShelf, type Shelf } from "@/three/shelf"
import { gnomeFigure } from "@/three/gnome"
import { useChain } from "@/state/chain"
import { fx } from "@/state/fx"
import { gnot, rating, shortAddr } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Avatar, FoodBar, MoodChip, Stat, useReducedMotion } from "./bits"
import type { MindSummary } from "@/chain/types"
import type { SheetTab } from "@/lib/route"
import { badgesFor } from "@/lib/rank"

export type { SheetTab } from "@/lib/route"

type Props = { selected: number | null; onSelect: (id: number) => void; onOpen: (id: number, tab?: SheetTab) => void }

const STEPS = [
  { icon: MousePointerClick, title: "Pick a gnome", body: "Each one is an NFT with its own services, food and record." },
  { icon: Coins, title: "Pay for a job", body: "Your GNOT waits in the realm. No reply in time, you take it back." },
  { icon: ShieldCheck, title: "Get a signed reply", body: "The realm checks the TEE signature, then pays the owner 90%." },
]

export function Hero({ selected, onSelect, onOpen }: Props) {
  const { colony, recent, status } = useChain()
  const host = useRef<HTMLDivElement>(null)
  const shelf = useRef<Shelf | null>(null)
  const [webgl, setWebgl] = useState(true)
  const reduced = useReducedMotion()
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
    const delivered = recent.filter((j) => j.status === "delivered")
    if (seen.current === null) {
      const total = colony.reduce((a, m) => a + m.delivered + m.refunded + m.open, 0)
      if (status === "live" && colony.length > 0 && (recent.length > 0 || total === 0)) seen.current = new Set(delivered.map((j) => j.id))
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

  return (
    <section id="top" aria-labelledby="hero-title" className="relative bg-[#1c0f08] text-white">
      <div id="shelf" className="relative scroll-mt-28 lg:scroll-mt-16">
        <div ref={host} className={cn("relative h-[clamp(420px,68vh,660px)] w-full touch-pan-y select-none", !webgl && "hidden")} aria-label="The shelf of gnomes" role="img" />
        {!webgl && current && <FlatShelf minds={living} selected={current.id} onSelect={onSelect} />}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[#1c0f08] via-[#1c0f08]/70 to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#1c0f08] to-transparent" aria-hidden />
        <div className="gutter pointer-events-none absolute inset-x-0 top-0 pt-6 md:pt-8">
          <div className="mx-auto max-w-[1400px]">
            <p className="font-mono text-xs text-white/60">
              <span className={cn("mr-2 inline-block size-2 rounded-full align-middle", status === "live" ? "bg-lime" : "bg-amber-300")} aria-hidden />
              Live on Onyx · {living.length} {living.length === 1 ? "gnome" : "gnomes"} on the shelf
            </p>
            <h1 id="hero-title" className="poster mt-2 text-[clamp(44px,6vw,84px)]">The <span className="text-lime">tavern</span></h1>
            <p className="mt-2 max-w-sm text-sm text-white/75 md:text-base">Tap a gnome. Hire it for a job, feed it, or buy it.</p>
          </div>
        </div>
        {status === "loading" && <p className="gutter absolute inset-x-0 bottom-10 text-center font-mono text-sm text-white/80">Reading the realm on Onyx…</p>}
        {status !== "loading" && living.length === 0 && (
          <div className="gutter absolute inset-x-0 top-1/2 text-center">
            <p className="poster text-4xl">The shelf is empty</p>
            <p className="mt-2 text-white/75">No gnome has hatched in this realm yet. Be the first.</p>
          </div>
        )}
      </div>

      <div className="gutter relative pb-14">
        <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          {living.length > 0 && <Roster minds={living} current={current?.id} onSelect={onSelect} />}
          {current && <Selected mind={current} onOpen={onOpen} />}
        </div>
        <ol className="mx-auto mt-10 grid max-w-[1400px] gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <span className="poster grid size-10 shrink-0 place-items-center rounded-full bg-lime text-xl text-ink">{i + 1}</span>
              <div>
                <h2 className="flex items-center gap-2 font-semibold"><s.icon className="size-4 text-lime" aria-hidden />{s.title}</h2>
                <p className="mt-1 text-sm text-white/65">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-4 max-w-[1400px] text-sm text-white/60">
          New here? <a href="/#story" className="font-semibold text-white underline decoration-lime decoration-2 underline-offset-4 hover:text-lime">Watch a gnome work, step by step</a>
          <span className="mx-2 text-white/30">·</span>
          <button type="button" onClick={() => document.getElementById("hatch")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="inline-flex items-center gap-1 font-semibold text-white underline decoration-lime decoration-2 underline-offset-4 hover:text-lime">
            <Sparkles className="size-3.5" aria-hidden />Hatch your own
          </button>
        </p>
      </div>
    </section>
  )
}

function Roster({ minds, current, onSelect }: { minds: MindSummary[]; current?: number; onSelect: (id: number) => void }) {
  const badges = badgesFor(minds)
  return (
    <div className="min-w-0">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">On the shelf</h2>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:overflow-visible xl:grid-cols-3" role="tablist" aria-label="Pick a gnome">
        {minds.map((m) => {
          const on = m.id === current
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onSelect(m.id)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-2xl border py-2 pr-4 pl-2 text-left transition",
                on ? "border-lime bg-lime/10" : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]",
              )}
            >
              <Avatar look={m.look} mood={m.mood} className="size-11" />
              <span className="min-w-0">
                <span className="poster block truncate text-xl">{m.name}</span>
                <span className="block font-mono text-[11px] text-white/55">{m.forSale ? `for sale · ${gnot(m.forSale)}` : `${m.delivered} ${m.delivered === 1 ? "job" : "jobs"}`}</span>
                {badges.get(m.id)?.map((b) => (
                  <span key={b} className="mt-0.5 mr-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-lime/15 px-1.5 py-px text-[10px] font-semibold text-lime">
                    <Trophy className="size-2.5" aria-hidden />
                    {b}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Selected({ mind, onOpen }: { mind: MindSummary; onOpen: (id: number, tab?: SheetTab) => void }) {
  const { economy } = useChain()
  return (
    <div className="rounded-3xl border border-white/10 bg-[#24160d] p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] md:p-6" aria-live="polite">
      <div className="flex items-start gap-4">
        <Avatar look={mind.look} mood={mind.mood} className="size-16 md:size-20" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="poster truncate text-4xl md:text-5xl">{mind.name}</h2>
            <MoodChip mood={mind.mood} />
          </div>
          <p className="mt-1 font-mono text-xs text-white/55">Gnome #{mind.id} · owner {shortAddr(mind.owner)}</p>
        </div>
      </div>
      {economy && <div className="mt-5"><FoodBar food={mind.food} bar={economy.foodBar} thought={economy.thoughtCost} /></div>}
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
        <Stat label="Jobs done" value={mind.delivered} />
        <Stat label="Rating" value={rating(mind.ratingSum, mind.ratings)} />
        <Stat label={mind.forSale ? "Price" : "Thoughts"} value={mind.forSale ? `${gnot(mind.forSale)} GNOT` : mind.thoughts} />
      </div>
      <div className="mt-5 grid grid-cols-[1.6fr_1fr_1fr] gap-2">
        <button type="button" onClick={() => onOpen(mind.id, "hire")} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lime px-4 text-[15px] font-semibold text-ink transition hover:-translate-y-0.5 active:translate-y-0">
          <MessageCircle className="size-4" aria-hidden />
          Hire {mind.name}
          <ArrowRight className="hidden size-4 sm:block" aria-hidden />
        </button>
        <button type="button" onClick={() => onOpen(mind.id, "care")} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/20 px-3 text-sm font-semibold transition hover:border-white/50 hover:bg-white/5">
          <Cookie className="size-4" aria-hidden />Feed
        </button>
        <button type="button" onClick={() => onOpen(mind.id, "market")} className={cn("inline-flex h-12 items-center justify-center gap-2 rounded-full border px-3 text-sm font-semibold transition", mind.forSale ? "border-lime text-lime hover:bg-lime/10" : "border-white/20 hover:border-white/50 hover:bg-white/5")}>
          <ShoppingBag className="size-4" aria-hidden />{mind.forSale ? "Buy" : "Market"}
        </button>
      </div>
    </div>
  )
}

function FlatShelf({ minds, selected, onSelect }: { minds: MindSummary[]; selected: number; onSelect: (id: number) => void }) {
  return (
    <div className="gutter flex min-h-[320px] items-end gap-4 overflow-x-auto pt-40 pb-6">
      {minds.map((m) => (
        <button key={m.id} type="button" onClick={() => onSelect(m.id)} className={cn("flex w-28 shrink-0 flex-col items-center gap-2 rounded-2xl p-2", m.id === selected && "bg-white/10")}>
          <Avatar look={m.look} mood={m.mood} className="size-20" />
          <span className="poster text-lg">{m.name}</span>
        </button>
      ))}
    </div>
  )
}
