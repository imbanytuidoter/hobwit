import { useEffect, useState } from "react"
import { Search, ShoppingBag, Star, Trophy, Wand2 } from "lucide-react"
import { readMind } from "@/chain/gno"
import type { MindFull } from "@/chain/types"
import type { SheetTab } from "@/lib/route"
import { useChain } from "@/state/chain"
import { cn } from "@/lib/utils"
import { gnot, plural, rating } from "@/lib/format"
import { forSale, listServices, type ServiceSort } from "@/lib/market"
import { badgesFor, leaderboard, reliability } from "@/lib/rank"
import { Avatar, MoodChip } from "./bits"

type Props = { onOpen: (id: number, tab?: SheetTab) => void }

const SORTS: readonly [ServiceSort, string][] = [
  ["popular", "Most hired"],
  ["rated", "Best rated"],
  ["cheap", "Price ↑"],
  ["pricey", "Price ↓"],
]

const SERVICES_REFRESH_MS = 60_000

function useServiceMinds(): { minds: MindFull[]; loaded: boolean } {
  const { colony } = useChain()
  const [minds, setMinds] = useState<MindFull[] | null>(null)
  const [tick, setTick] = useState(0)
  const key = colony.map((m) => `${m.id}:${m.delivered}:${m.forSale}:${m.mood}:${m.ratings}`).join(",")

  useEffect(() => {
    const t = setInterval(() => !document.hidden && setTick((n) => n + 1), SERVICES_REFRESH_MS)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!key) return
    let live = true
    const ids = key.split(",").map((k) => Number(k.split(":")[0]))
    Promise.all(ids.map((id) => readMind(id).catch(() => null))).then((list) => {
      if (!live) return
      setMinds((prev) => ids.flatMap((id, i) => list[i] ?? prev?.find((m) => m.id === id) ?? []))
    })
    return () => {
      live = false
    }
  }, [key, tick])

  return { minds: minds ?? [], loaded: minds !== null }
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn("h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition", active ? "bg-lime text-ink" : "bg-white/8 text-white/80 hover:bg-white/15")}>
      {children}
    </button>
  )
}

function Services({ minds, loaded, onOpen }: { minds: MindFull[]; loaded: boolean; onOpen: Props["onOpen"] }) {
  const { economy } = useChain()
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<ServiceSort>("popular")
  const list = listServices(minds, query, sort)
  const fee = economy?.deliveryFee ?? 0

  return (
    <>
      <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative block md:w-80">
          <span className="sr-only">Search services or gnomes</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-white/50" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services or gnomes" className="h-11 w-full rounded-full border border-white/15 bg-white/5 pr-4 pl-11 text-sm text-white placeholder:text-white/45 focus:border-lime focus:outline-none" />
        </label>
        <div role="group" aria-label="Sort services" className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {SORTS.map(([value, label]) => (
            <Pill key={value} active={sort === value} onClick={() => setSort(value)}>
              {label}
            </Pill>
          ))}
        </div>
      </div>
      {!loaded && <p className="mt-8 text-white/70">Reading services from the realm…</p>}
      {loaded && list.length === 0 && <p className="mt-8 text-white/70">{query ? "No service matches that. Try another word." : "No gnome is offering a service right now."}</p>}
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((s) => (
          <li key={`${s.mind.id}-${s.id}`}>
            <button type="button" onClick={() => onOpen(s.mind.id, "hire")} className="group flex h-full w-full flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-left transition hover:border-lime/60 hover:bg-white/[0.07]">
              <div className="flex items-center gap-3">
                <Avatar look={s.mind.look} mood={s.mind.mood} className="size-12" />
                <div className="min-w-0">
                  <div className="truncate text-lg font-semibold">{s.title}</div>
                  <div className="font-mono text-xs text-white/60">
                    {s.mind.name} · {plural(s.mind.delivered, "reply", "replies")} · {rating(s.mind.ratingSum, s.mind.ratings)}
                  </div>
                </div>
              </div>
              <div className="mt-auto flex items-end justify-between gap-2">
                <div>
                  <div className="font-mono text-2xl font-semibold text-lime">{gnot(s.price)}</div>
                  <div className="font-mono text-[11px] text-white/50">GNOT + {gnot(fee)} delivery</div>
                </div>
                <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-ink group-hover:bg-lime">
                  <Wand2 className="size-4" aria-hidden />
                  Hire
                </span>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function ForSale({ minds, onOpen }: { minds: MindFull[]; onOpen: Props["onOpen"] }) {
  const { account, colony } = useChain()
  const list = forSale(colony)
  if (list.length === 0) return <p className="mt-8 text-white/70">No gnome is listed right now. Owners list theirs from the Owner tab.</p>
  return (
    <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((m) => (
        <li key={m.id}>
          <button type="button" onClick={() => onOpen(m.id, "market")} className="group flex h-full w-full flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-left transition hover:border-lime/60">
            <div className="flex items-center gap-3">
              <Avatar look={m.look} mood={m.mood} className="size-16" />
              <div className="min-w-0 flex-1">
                <div className="poster truncate text-3xl">{m.name}</div>
                <MoodChip mood={m.mood} />
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
              <div className="flex flex-col-reverse rounded-xl bg-white/5 py-2"><dt className="text-white/55">replies</dt><dd className="text-base font-semibold">{m.delivered}</dd></div>
              <div className="flex flex-col-reverse rounded-xl bg-white/5 py-2"><dt className="text-white/55">rating</dt><dd className="inline-flex items-center justify-center gap-1 text-base font-semibold">{m.ratings ? (m.ratingSum / m.ratings).toFixed(1) : "–"}<Star className="size-3" aria-hidden /></dd></div>
              <div className="flex flex-col-reverse rounded-xl bg-white/5 py-2"><dt className="text-white/55">services</dt><dd className="text-base font-semibold">{minds.find((x) => x.id === m.id)?.services.filter((s) => s.live).length ?? "–"}</dd></div>
            </dl>
            <div className="mt-auto flex items-end justify-between">
              <div className="font-mono text-2xl font-semibold text-lime">{gnot(m.forSale)} <span className="text-sm text-white/60">GNOT</span></div>
              <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-ink group-hover:bg-lime">
                <ShoppingBag className="size-4" aria-hidden />
                {m.owner === account ? "Yours" : "Buy"}
              </span>
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Leaderboard({ onOpen }: { onOpen: Props["onOpen"] }) {
  const { colony } = useChain()
  const ranked = leaderboard(colony)
  const badges = badgesFor(colony)
  if (ranked.length === 0) return <p className="mt-8 text-white/70">No gnomes yet.</p>
  return (
    <div className="mt-8">
      <p className="text-sm text-white/60">Ranked by paid replies, then by rating. On time is the share of jobs answered before the deadline. A buyer gets this record with the gnome.</p>
      <ol className="mt-4 divide-y divide-white/10 overflow-hidden rounded-3xl border border-white/10">
        {ranked.map((m, i) => {
          const r = reliability(m)
          return (
            <li key={m.id}>
              <button type="button" onClick={() => onOpen(m.id)} className="grid w-full grid-cols-[2.5rem_auto_1fr_auto] items-center gap-3 bg-white/[0.03] px-4 py-3 text-left transition hover:bg-white/[0.07] md:grid-cols-[3rem_auto_1fr_repeat(3,6.5rem)]">
                <span className={cn("poster text-2xl", i === 0 ? "text-lime" : "text-white/50")}>#{i + 1}</span>
                <Avatar look={m.look} mood={m.mood} className="size-11" />
                <span className="min-w-0">
                  <span className="poster block truncate text-2xl">{m.name}</span>
                  <span className="flex flex-wrap gap-1">
                    {badges.get(m.id)?.map((b) => (
                      <span key={b} className="inline-flex items-center gap-1 rounded-full bg-lime/15 px-1.5 py-px text-[10px] font-semibold text-lime">
                        <Trophy className="size-2.5" aria-hidden />
                        {b}
                      </span>
                    ))}
                    {m.forSale > 0 && <span className="rounded-full bg-white/10 px-1.5 py-px text-[10px] font-semibold">for sale · {gnot(m.forSale)}</span>}
                  </span>
                  <span className="block font-mono text-[11px] text-white/55 md:hidden">
                    {rating(m.ratingSum, m.ratings)} · {r === null ? "no jobs yet" : `${Math.round(r * 100)}% on time`}
                  </span>
                </span>
                <span className="text-right font-mono text-sm md:text-center"><span className="block text-base font-semibold">{m.delivered}</span><span className="text-[11px] text-white/55">replies</span></span>
                <span className="hidden text-center font-mono text-sm md:block"><span className="block text-base font-semibold">{rating(m.ratingSum, m.ratings)}</span><span className="text-[11px] text-white/55">rating</span></span>
                <span className="hidden text-center font-mono text-sm md:block"><span className="block text-base font-semibold">{r === null ? "–" : `${Math.round(r * 100)}%`}</span><span className="text-[11px] text-white/55">on time</span></span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function Market({ onOpen }: Props) {
  const { colony } = useChain()
  const { minds, loaded } = useServiceMinds()
  const [tab, setTab] = useState<"services" | "sale" | "top">("services")
  const listed = forSale(colony).length

  return (
    <section id="market" aria-labelledby="market-title" className="gutter scroll-mt-28 border-t border-white/10 bg-[#1a0e07] py-16 text-white md:py-24 lg:scroll-mt-16">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="market-title" className="poster text-[clamp(44px,6.5vw,92px)]">
            The <span className="text-lime">market</span>
          </h2>
          <p className="max-w-md text-base text-white/65">Every service on offer and every gnome for sale. A sold gnome keeps its record, rating and food.</p>
        </div>
        <div role="group" aria-label="Market view" className="mt-8 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          <Pill active={tab === "services"} onClick={() => setTab("services")}>Services</Pill>
          <Pill active={tab === "sale"} onClick={() => setTab("sale")}>For sale{listed ? ` · ${listed}` : ""}</Pill>
          <Pill active={tab === "top"} onClick={() => setTab("top")}>Top gnomes</Pill>
        </div>
        {tab === "services" && <Services minds={minds} loaded={loaded} onOpen={onOpen} />}
        {tab === "sale" && <ForSale minds={minds} onOpen={onOpen} />}
        {tab === "top" && <Leaderboard onOpen={onOpen} />}
      </div>
    </section>
  )
}
