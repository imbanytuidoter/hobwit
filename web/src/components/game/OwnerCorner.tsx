import { useEffect, useState } from "react"
import { Coins, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { readMind, readMindJobs } from "@/chain/gno"
import { tx } from "@/chain/adena"
import type { Job, MindFull } from "@/chain/types"
import { useChain } from "@/state/chain"
import { errText, gnot, plural, rating } from "@/lib/format"
import { cornerTotals, needsCare } from "@/lib/owner"
import { Avatar, MoodChip } from "./bits"
import { JobCard } from "./JobCard"

const JOBS_PER_GNOME = 5
const ACTIVITY_LIMIT = 8

type Props = { account: string; onOpenMind: (id: number) => void }

function useOwned(account: string) {
  const { colony, version } = useChain()
  const [minds, setMinds] = useState<MindFull[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const ids = colony.filter((m) => m.owner === account).map((m) => m.id)
  const key = ids.join(",")

  useEffect(() => {
    let live = true
    const list = key ? key.split(",").map(Number) : []
    Promise.all(list.map((id) => readMind(id)))
      .then((m) => live && setMinds(m))
      .catch(() => {})
    Promise.all(list.map((id) => readMindJobs(id, JOBS_PER_GNOME).catch(() => [] as Job[])))
      .then((j) => live && setJobs(j.flat().sort((a, b) => b.id - a.id).slice(0, ACTIVITY_LIMIT)))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [key, version])

  return {
    minds: key ? minds.filter((m) => m.owner === account) : [],
    jobs: key ? jobs.filter((j) => ids.includes(j.mind)) : [],
  }
}

function Totals({ minds, onClaimed }: { minds: MindFull[]; onClaimed: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const t = cornerTotals(minds)
  const earning = minds.filter((m) => m.unclaimed > 0)

  async function claimAll(me: string) {
    setBusy(true)
    try {
      await tx.claimAll(me, earning.map((m) => m.id))
      toast.success(`${gnot(t.unclaimed)} GNOT sent to your wallet`)
    } catch (e) {
      toast.error(errText(e))
    } finally {
      setBusy(false)
      await onClaimed()
    }
  }

  const { account } = useChain()
  return (
    <div className="rounded-2xl border-2 border-ink p-4 dark:border-white/30">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase">Earned, ready to claim</div>
          <div className="font-mono text-2xl font-semibold">{gnot(t.unclaimed)} GNOT</div>
          <div className="text-xs text-muted-foreground">Your 90% of every paid reply</div>
        </div>
        {earning.length > 0 && account && (
          <button type="button" onClick={() => claimAll(account)} disabled={busy} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-60 dark:bg-lime dark:text-ink">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Coins className="size-4" aria-hidden />}
            {earning.length > 1 ? `Claim from ${earning.length}` : "Claim"}
          </button>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
        {[
          ["replies", t.delivered],
          ["open", t.open],
          ["rating", t.rating === null ? "–" : `${t.rating.toFixed(1)}★`],
          ["need food", t.needCare],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse rounded-xl bg-secondary px-1 py-2">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="font-mono text-base font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function OwnerCorner({ account, onOpenMind }: Props) {
  const { colony, refresh } = useChain()
  const { minds, jobs } = useOwned(account)
  const owned = colony.filter((m) => m.owner === account)

  return (
    <>
      {owned.length > 0 && <Totals minds={minds} onClaimed={refresh} />}
      <section>
        <h3 className="poster text-2xl">Your gnomes</h3>
        {owned.length === 0 && <p className="mt-2 text-sm text-muted-foreground">You own none yet. Hatch one or buy one off the shelf.</p>}
        <ul className="mt-3 space-y-2">
          {owned.map((s) => {
            const m = minds.find((x) => x.id === s.id)
            return (
              <li key={s.id}>
                <button type="button" onClick={() => onOpenMind(s.id)} className="flex w-full items-center gap-3 rounded-2xl border-2 border-border p-3 text-left hover:border-ink dark:hover:border-lime">
                  <Avatar look={s.look} mood={s.mood} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="poster block truncate text-xl">{s.name}</span>
                    <span className="block font-mono text-xs opacity-70">
                      {plural(s.delivered, "reply", "replies")} · {rating(s.ratingSum, s.ratings)}
                      {m && m.unclaimed > 0 ? ` · ${gnot(m.unclaimed)} to claim` : ""}
                    </span>
                    {needsCare(s.mood) && <span className="block text-xs font-semibold text-amber-600 dark:text-amber-300">Feed it to keep it working</span>}
                    {s.forSale > 0 && <span className="block text-xs font-semibold">Listed for {gnot(s.forSale)} GNOT</span>}
                  </span>
                  <MoodChip mood={s.mood} />
                </button>
              </li>
            )
          })}
        </ul>
      </section>
      {jobs.length > 0 && (
        <section>
          <h3 className="poster text-2xl">Jobs for your gnomes</h3>
          <div className="mt-3 space-y-3">
            {jobs.map((j) => (
              <JobCard key={j.id} job={j} mind={colony.find((c) => c.id === j.mind)} viewer={account} showMind />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
