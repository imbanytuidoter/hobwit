import { useState } from "react"
import { MessageCircle, Stamp, Star } from "lucide-react"
import type { Job, MindSummary } from "@/chain/types"
import { gnot, shortAddr, shortHash } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Avatar } from "./bits"
import { useDelivery } from "./JobCard"

type FeedProps = { jobs: Job[]; colony: MindSummary[]; viewer: string | null; onOpen: (id: number) => void }

function replyText(job: Job, reply: string | undefined) {
  if (reply) return reply
  return job.status === "open" ? "Thinking. The reply lands in a few seconds." : "Reading the reply from the chain…"
}

export function Seal({ className }: { className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d8433f,#8f1820)] text-[#ffd9a8] shadow-[inset_0_-2px_0_rgba(0,0,0,0.25),0_2px_6px_rgba(0,0,0,0.35)]", className)} aria-hidden>
      <Stamp className="size-[45%]" />
    </span>
  )
}

export function Stars({ n, className }: { n: number; className?: string }) {
  if (!n) return null
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${n} stars`}>
      {Array.from({ length: n }, (_, i) => <Star key={i} className="size-3.5 fill-current" aria-hidden />)}
    </span>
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

export function LiveTalk(props: FeedProps) {
  return <Bar {...props} />
}
