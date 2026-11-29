import { useEffect, useState } from "react"
import { ChevronDown, Clock, Loader2, Star } from "lucide-react"
import { readDelivery } from "@/chain/gno"
import type { Delivery, Job, MindSummary } from "@/chain/types"
import { useChain } from "@/state/chain"
import { gnot, shortAddr, shortHash } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Avatar, ProofChip } from "./bits"

type Props = {
  job: Job
  mind?: MindSummary
  viewer: string | null
  showMind?: boolean
  onRate?: (stars: number) => void
  onRefund?: () => void
  onOpenMind?: () => void
  busy?: string | null
}

export function useDelivery(job: Job): { delivery: Delivery | null; loading: boolean } {
  const [delivery, setDelivery] = useState<Delivery | null>(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    let live = true
    if (job.status !== "delivered") {
      setDelivery(null)
      return
    }
    setLoading(true)
    readDelivery(job)
      .then((d) => live && setDelivery(d))
      .catch(() => live && setDelivery(null))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [job])
  return { delivery, loading }
}

export function JobCard({ job, mind, viewer, showMind, onRate, onRefund, onOpenMind, busy }: Props) {
  const { economy } = useChain()
  const { delivery, loading } = useDelivery(job)
  const [open, setOpen] = useState(false)
  const buyer = viewer === job.buyer
  const late = economy ? economy.height > job.deadline : false
  return (
    <article className="rounded-2xl border-2 border-border bg-card p-4">
      <header className="flex items-center gap-3">
        {showMind && mind && (onOpenMind ? (
          <button type="button" onClick={onOpenMind} className="rounded-full transition hover:scale-110" aria-label={`Open ${mind.name}`}>
            <Avatar look={mind.look} mood={mind.mood} className="size-10" />
          </button>
        ) : <Avatar look={mind.look} mood={mind.mood} className="size-10" />)}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
            {showMind && mind && (onOpenMind ? <button type="button" onClick={onOpenMind} className="poster text-lg font-normal underline-offset-4 hover:underline">{mind.name}</button> : <span className="poster text-lg font-normal">{mind.name}</span>)}
            <span className="font-mono text-xs opacity-60">job #{job.id}</span>
            <span className="font-mono text-xs opacity-60">· {gnot(job.price)} GNOT</span>
          </div>
          <div className="font-mono text-[11px] opacity-60">from {buyer ? "you" : shortAddr(job.buyer)}</div>
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", job.status === "delivered" ? "bg-lime text-ink" : job.status === "open" ? "bg-amber-200 text-ink" : "bg-zinc-200 text-ink")}>
          {job.status === "open" ? (late ? "late" : "thinking") : job.status}
        </span>
      </header>
      <p className="mt-3 rounded-xl bg-secondary px-3 py-2 text-sm"><span className="sr-only">Request: </span>{job.prompt}</p>
      {job.status === "open" && !late && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Clock className="size-4" aria-hidden />Paid into escrow. Waiting for a signed reply.</p>
      )}
      {job.status === "delivered" && (
        <div className="mt-3">
          {loading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden />Reading the reply from block {job.deliveredAt}…</p>}
          {delivery && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{delivery.reply || "(the model returned no text)"}</p>}
          {!loading && !delivery && <p className="text-sm text-muted-foreground">The reply lives in block {job.deliveredAt}; this node did not return it.</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ProofChip verified />
            <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-xs font-semibold hover:bg-secondary" aria-expanded={open}>
              Receipt <ChevronDown className={cn("size-3.5 transition", open && "rotate-180")} aria-hidden />
            </button>
          </div>
          {open && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-secondary p-3 font-mono text-[11px]">
              <dt className="opacity-60">request</dt><dd className="truncate">sha256:{shortHash(job.reqHash)}</dd>
              <dt className="opacity-60">response</dt><dd className="truncate">sha256:{shortHash(job.respHash)}</dd>
              <dt className="opacity-60">block</dt><dd>{job.deliveredAt}</dd>
              {delivery?.txHash && (<><dt className="opacity-60">tx</dt><dd className="truncate">{shortHash(delivery.txHash)}</dd></>)}
              {delivery?.model && (<><dt className="opacity-60">model</dt><dd className="truncate">{delivery.model}</dd></>)}
            </dl>
          )}
        </div>
      )}
      {(buyer && job.status === "delivered" && onRate) && (
        <div className="mt-3 flex items-center gap-1" role="group" aria-label="Rate this job">
          {job.stars > 0 ? (
            <span className="flex items-center gap-1 text-sm">You rated {Array.from({ length: job.stars }, (_, i) => <Star key={i} className="size-4 fill-current" aria-hidden />)}</span>
          ) : (
            [1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" disabled={!!busy} onClick={() => onRate(s)} className="grid size-10 place-items-center rounded-full hover:bg-lime hover:text-ink" aria-label={`${s} star${s > 1 ? "s" : ""}`}>
                <Star className="size-5" aria-hidden />
              </button>
            ))
          )}
        </div>
      )}
      {!buyer && job.stars > 0 && <div className="mt-2 flex items-center gap-0.5 text-sm" aria-label={`${job.stars} stars`}>{Array.from({ length: job.stars }, (_, i) => <Star key={i} className="size-3.5 fill-current" aria-hidden />)}</div>}
      {buyer && job.status === "open" && late && onRefund && (
        <button type="button" onClick={onRefund} disabled={!!busy} className="mt-3 h-11 w-full rounded-full border-2 border-ink text-sm font-semibold hover:bg-ink hover:text-white dark:border-white">
          Take back {gnot(job.price + job.fee)} GNOT
        </button>
      )}
    </article>
  )
}
