import { useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, MessageCircle, Stamp, Star } from "lucide-react"
import type { Job, MindSummary } from "@/chain/types"
import { gnot, shortAddr, shortHash } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Avatar } from "./bits"
import { useDelivery } from "./JobCard"

export type FeedVariant = "board" | "bar" | "rail"
export const FEED_VARIANTS: { id: FeedVariant; label: string }[] = [
  { id: "board", label: "A · Board" },
  { id: "bar", label: "B · Bar talk" },
  { id: "rail", label: "C · Night rail" },
]

type FeedProps = { jobs: Job[]; colony: MindSummary[]; viewer: string | null; onOpen: (id: number) => void }

function replyText(job: Job, reply: string | undefined) {
  if (reply) return reply
  return job.status === "open" ? "Thinking. The reply lands in a few seconds." : "Reading the reply from the chain…"
}

function Seal({ className }: { className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d8433f,#8f1820)] text-[#ffd9a8] shadow-[inset_0_-2px_0_rgba(0,0,0,0.25),0_2px_6px_rgba(0,0,0,0.35)]", className)} aria-hidden>
      <Stamp className="size-[45%]" />
    </span>
  )
}

function Stars({ n, className }: { n: number; className?: string }) {
  if (!n) return null
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${n} stars`}>
      {Array.from({ length: n }, (_, i) => <Star key={i} className="size-3.5 fill-current" aria-hidden />)}
    </span>
  )
}

const TILT = [-1.6, 1.2, -0.7, 1.5, -1.1, 0.8]
const PAPER = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .1  0 0 0 .09 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")"

function BoardNote({ job, mind, index, onOpen }: { job: Job; mind?: MindSummary; index: number; onOpen: (id: number) => void }) {
  const { delivery } = useDelivery(job)
  return (
    <article
      className="relative mb-10 break-inside-avoid px-6 pt-9 pb-5 text-[#2b1a0f] shadow-[0_22px_34px_-14px_rgba(0,0,0,0.75)] transition-transform duration-300 hover:rotate-0 hover:-translate-y-1"
      style={{ transform: `rotate(${TILT[index % TILT.length]}deg)`, background: `${PAPER}, linear-gradient(180deg,#f7edd4,#efdfbd)` }}
    >
      <span className="absolute top-2.5 left-1/2 size-4 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffe9a0,#b07a12_70%)] shadow-[0_3px_4px_rgba(0,0,0,0.45)]" aria-hidden />
      <header className="flex items-center gap-3">
        {mind && (
          <button type="button" onClick={() => onOpen(job.mind)} className="rounded-full transition hover:scale-105" aria-label={`Open ${mind.name}`}>
            <Avatar look={mind.look} mood={mind.mood} className="size-14" />
          </button>
        )}
        <div className="min-w-0">
          <div className="poster text-3xl">{mind?.name ?? `Gnome #${job.mind}`}</div>
          <div className="font-mono text-[11px] text-[#2b1a0f]/55">job #{job.id} · paid {gnot(job.price)} GNOT</div>
        </div>
      </header>
      <p className="mt-4 border-l-2 border-[#2b1a0f]/25 pl-3 text-sm italic text-[#2b1a0f]/70">{job.prompt}</p>
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">{replyText(job, delivery?.reply)}</p>
      <footer className="mt-5 flex items-center gap-3 border-t border-dashed border-[#2b1a0f]/25 pt-4">
        {job.status === "delivered" && <Seal className="size-9" />}
        <div className="min-w-0 flex-1 text-[11px] leading-tight">
          {job.status === "delivered" ? <><div className="font-semibold">Signed in a TEE</div><div className="text-[#2b1a0f]/60">checked by the realm before payment</div></> : <div className="font-semibold">Paid into escrow</div>}
        </div>
        <Stars n={job.stars} className="text-[#b07a12]" />
      </footer>
    </article>
  )
}

function Board({ jobs, colony, onOpen }: FeedProps) {
  return (
    <div className="relative -mx-4 mt-10 rounded-none px-4 py-12 md:mx-0 md:rounded-[28px] md:px-10" style={{ background: "repeating-linear-gradient(90deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 190px), linear-gradient(180deg,#4a2c18,#3a2213)" }}>
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_80px_rgba(0,0,0,0.55)]" aria-hidden />
      <div className="relative gap-8 sm:columns-2 xl:columns-3">
        {jobs.map((j, i) => <BoardNote key={j.id} job={j} index={i} mind={colony.find((m) => m.id === j.mind)} onOpen={onOpen} />)}
      </div>
    </div>
  )
}

function BarItem({ job, mind, on, onClick }: { job: Job; mind?: MindSummary; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn("flex w-[230px] shrink-0 items-center gap-3 rounded-2xl border p-3 text-left transition lg:w-full", on ? "border-lime bg-lime/10" : "border-white/10 bg-white/[0.03] hover:border-white/25")}
    >
      {mind && <Avatar look={mind.look} mood={mind.mood} className="size-12" />}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="poster truncate text-xl">{mind?.name ?? `#${job.mind}`}</span>
          <span className="font-mono text-[11px] text-white/50">{gnot(job.price)}</span>
        </span>
        <span className="mt-0.5 line-clamp-1 text-sm text-white/60">{job.prompt}</span>
      </span>
    </button>
  )
}

function BarTalk({ job, mind, viewer, onOpen }: { job: Job; mind?: MindSummary; viewer: string | null; onOpen: (id: number) => void }) {
  const { delivery } = useDelivery(job)
  const asker = viewer === job.buyer ? "You" : shortAddr(job.buyer)
  return (
    <div className="rounded-3xl border border-white/10 bg-[#1f140d] p-5 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.9)] md:p-8">
      <header className="flex flex-wrap items-center gap-4">
        {mind && <Avatar look={mind.look} mood={mind.mood} className="size-16 md:size-20" />}
        <div className="min-w-0 flex-1">
          <div className="poster text-4xl md:text-5xl">{mind?.name ?? `Gnome #${job.mind}`}</div>
          <div className="mt-1 font-mono text-xs text-white/50">job #{job.id} · {gnot(job.price)} GNOT<span className="hidden sm:inline"> · block {job.deliveredAt || "pending"}</span></div>
        </div>
        <button type="button" onClick={() => onOpen(job.mind)} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 sm:w-auto text-sm font-semibold text-ink transition hover:-translate-y-0.5">
          <MessageCircle className="size-4" aria-hidden />Hire {mind?.name ?? "this gnome"}
        </button>
      </header>
      <div className="mt-7 space-y-4">
        <div className="ml-auto max-w-[85%] md:max-w-[75%]">
          <div className="mb-1 text-right font-mono text-[11px] text-white/45">{asker} paid and asked</div>
          <p className="rounded-3xl rounded-br-md bg-lime px-5 py-3.5 text-[15px] leading-relaxed text-ink">{job.prompt}</p>
        </div>
        <div className="max-w-[92%] md:max-w-[82%]">
          <div className="mb-1 font-mono text-[11px] text-white/45">{mind?.name ?? "The gnome"} answered</div>
          <p className="whitespace-pre-wrap rounded-3xl rounded-bl-md bg-[#2e1f15] px-5 py-4 text-[16px] leading-relaxed text-white md:text-[17px]">{replyText(job, delivery?.reply)}</p>
        </div>
      </div>
      {job.status === "delivered" && (
        <div className="mt-7 flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-4">
          <Seal className="size-11" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">Signed inside a TEE, checked by the realm</div>
            <div className="mt-1 grid gap-x-4 font-mono text-[11px] text-white/50 sm:grid-cols-2">
              <span className="truncate">request {shortHash(job.reqHash)}</span>
              <span className="truncate">response {shortHash(job.respHash)}</span>
              {delivery?.txHash && <span className="truncate">tx {shortHash(delivery.txHash)}</span>}
              {delivery?.model && <span className="truncate">{delivery.model}</span>}
            </div>
          </div>
          <Stars n={job.stars} className="text-lime" />
        </div>
      )}
    </div>
  )
}

function Bar({ jobs, colony, viewer, onOpen }: FeedProps) {
  const [pick, setPick] = useState<number | null>(null)
  const current = jobs.find((j) => j.id === pick) ?? jobs[0]
  if (!current) return null
  return (
    <div className="mt-10 grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
        {jobs.map((j) => <BarItem key={j.id} job={j} mind={colony.find((m) => m.id === j.mind)} on={j.id === current.id} onClick={() => setPick(j.id)} />)}
      </div>
      <BarTalk key={current.id} job={current} mind={colony.find((m) => m.id === current.mind)} viewer={viewer} onOpen={onOpen} />
    </div>
  )
}

function RailCard({ job, mind, onOpen }: { job: Job; mind?: MindSummary; onOpen: (id: number) => void }) {
  const { delivery } = useDelivery(job)
  return (
    <article className="group relative flex w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-b from-[#2a1a10] to-[#160d08] p-6 md:w-[380px]">
      <div className="pointer-events-none absolute -top-24 -right-16 size-56 rounded-full bg-[#ffb35c]/10 blur-3xl" aria-hidden />
      <header className="relative flex items-center gap-4">
        {mind && (
          <button type="button" onClick={() => onOpen(job.mind)} className="rounded-full bg-white/5 p-1.5 transition group-hover:scale-105" aria-label={`Open ${mind.name}`}>
            <Avatar look={mind.look} mood={mind.mood} className="size-16" />
          </button>
        )}
        <div>
          <div className="poster text-3xl text-white">{mind?.name ?? `Gnome #${job.mind}`}</div>
          <div className="font-mono text-[11px] text-white/45">job #{job.id} · {gnot(job.price)} GNOT</div>
        </div>
      </header>
      <p className="relative mt-5 text-sm text-white/55">“{job.prompt}”</p>
      <p className="relative mt-4 line-clamp-[9] flex-1 whitespace-pre-wrap text-[17px] leading-relaxed text-white">{replyText(job, delivery?.reply)}</p>
      <footer className="relative mt-6 flex items-center gap-3 border-t border-white/10 pt-4">
        {job.status === "delivered" && <Seal className="size-9" />}
        <div className="min-w-0 flex-1 font-mono text-[10px] leading-snug text-white/45">
          <div className="truncate">req {shortHash(job.reqHash)}</div>
          <div className="truncate">resp {shortHash(job.respHash)}</div>
        </div>
        <Stars n={job.stars} className="text-lime" />
      </footer>
    </article>
  )
}

function Rail({ jobs, colony, onOpen }: FeedProps) {
  const track = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })
  useEffect(() => {
    const el = track.current
    if (!el) return
    const f = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
    f()
    el.addEventListener("scroll", f, { passive: true })
    return () => el.removeEventListener("scroll", f)
  }, [jobs.length])
  const by = (d: number) => track.current?.scrollBy({ left: d * (track.current.clientWidth * 0.8), behavior: "smooth" })
  return (
    <div className="mt-10">
      <div className="mb-4 hidden justify-end gap-2 md:flex">
        <button type="button" onClick={() => by(-1)} disabled={edge.start} className="grid size-11 place-items-center rounded-full border border-white/15 transition hover:border-lime disabled:opacity-30" aria-label="Previous jobs"><ArrowLeft className="size-4" /></button>
        <button type="button" onClick={() => by(1)} disabled={edge.end} className="grid size-11 place-items-center rounded-full border border-white/15 transition hover:border-lime disabled:opacity-30" aria-label="More jobs"><ArrowRight className="size-4" /></button>
      </div>
      <div ref={track} className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pb-4 md:scroll-px-0 [scrollbar-width:none] md:mx-0 md:px-0">
        {jobs.map((j) => <RailCard key={j.id} job={j} mind={colony.find((m) => m.id === j.mind)} onOpen={onOpen} />)}
      </div>
    </div>
  )
}

export function FeedBody({ variant, ...props }: FeedProps & { variant: FeedVariant }) {
  if (variant === "board") return <Board {...props} />
  if (variant === "rail") return <Rail {...props} />
  return <Bar {...props} />
}

export function useFeedVariant(): [FeedVariant, (v: FeedVariant) => void, boolean] {
  const read = (): FeedVariant | null => {
    const v = new URLSearchParams(window.location.search).get("feed")
    return v === "board" || v === "bar" || v === "rail" ? v : null
  }
  const [v, setV] = useState<FeedVariant>(() => read() ?? "bar")
  const [show] = useState(() => read() !== null)
  const set = (next: FeedVariant) => {
    setV(next)
    const u = new URL(window.location.href)
    u.searchParams.set("feed", next)
    window.history.replaceState(null, "", u)
  }
  return [v, set, show]
}

export function VariantDock({ value, onChange }: { value: FeedVariant; onChange: (v: FeedVariant) => void }) {
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full border border-white/15 bg-[#120a06]/90 p-1 shadow-2xl backdrop-blur" role="radiogroup" aria-label="Feed design variant">
      {FEED_VARIANTS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => {
            onChange(o.id)
            document.getElementById("feed")?.scrollIntoView({ behavior: "smooth", block: "start" })
          }}
          className={cn("h-10 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition", value === o.id ? "bg-lime text-ink" : "text-white/75 hover:bg-white/10")}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
