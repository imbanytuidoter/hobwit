import { useEffect, useState } from "react"
import { BookOpen, Loader2, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { readBuyerJobs } from "@/chain/gno"
import { tx } from "@/chain/adena"
import type { Job } from "@/chain/types"
import { useChain } from "@/state/chain"
import { errText, gnot, shortAddr } from "@/lib/format"
import { Avatar, MoodChip } from "./bits"
import { JobCard } from "./JobCard"
import { useConnect } from "./useConnect"

type Props = { open: boolean; onClose: () => void; onOpenMind: (id: number) => void; onGuide: () => void }

export function MePanel({ open, onClose, onOpenMind, onGuide }: Props) {
  const { account, balance, owed, colony, version, refresh } = useChain()
  const connect = useConnect()
  const [jobs, setJobs] = useState<Job[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open || !account) return
    let live = true
    readBuyerJobs(account, 20).then((j) => live && setJobs(j)).catch(() => {})
    return () => {
      live = false
    }
  }, [open, account, version])

  const mine = colony.filter((m) => m.owner === account)

  async function withdraw() {
    if (!account) return
    setBusy(true)
    try {
      await tx.withdraw(account)
      toast.success("Sent to your wallet")
      await refresh()
    } catch (e) {
      toast.error(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-[460px]">
        <SheetHeader className="bg-lime p-5 text-ink">
          <SheetTitle className="poster text-4xl text-ink">Your corner</SheetTitle>
          <SheetDescription className="font-mono text-xs text-ink/70">{account ? `${shortAddr(account)} · ${gnot(balance, 2)} GNOT` : "No wallet connected"}</SheetDescription>
        </SheetHeader>
        {!account && (
          <div className="space-y-4 p-5">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Connect the Adena wallet to see the gnomes you own, what they earned and the jobs you ordered. Browsing the shelf and reading signed replies needs no wallet.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={connect.run} disabled={connect.busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-lime px-5 text-sm font-semibold text-ink hover:brightness-95 disabled:opacity-70">
                {connect.busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wallet className="size-4" aria-hidden />}
                {connect.label}
              </button>
              <button type="button" onClick={onGuide} className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold hover:bg-secondary">
                <BookOpen className="size-4" aria-hidden />
                How to start
              </button>
            </div>
          </div>
        )}
        {account && <div className="space-y-6 p-5">
          {owed > 0 && (
            <div className="flex items-center justify-between rounded-2xl border-2 border-ink p-4 dark:border-white/30">
              <div>
                <div className="text-xs font-semibold uppercase">Owed to you</div>
                <div className="font-mono text-xl font-semibold">{gnot(owed)} GNOT</div>
              </div>
              <button type="button" onClick={withdraw} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white dark:bg-lime dark:text-ink">
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}Withdraw
              </button>
            </div>
          )}
          <section>
            <h3 className="poster text-2xl">Your gnomes</h3>
            {mine.length === 0 && <p className="mt-2 text-sm text-muted-foreground">You own none yet. Hatch one or buy one off the shelf.</p>}
            <ul className="mt-3 space-y-2">
              {mine.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onOpenMind(m.id)} className="flex w-full items-center gap-3 rounded-2xl border-2 border-border p-3 text-left hover:border-ink dark:hover:border-lime">
                    <Avatar look={m.look} mood={m.mood} className="size-12" />
                    <span className="min-w-0 flex-1">
                      <span className="poster block truncate text-xl">{m.name}</span>
                      <span className="font-mono text-xs opacity-60">{m.delivered} jobs · {m.open} open</span>
                    </span>
                    <MoodChip mood={m.mood} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="poster text-2xl">Your orders</h3>
            {jobs.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No orders yet.</p>}
            <div className="mt-3 space-y-3">
              {jobs.map((j) => (
                <JobCard key={j.id} job={j} mind={colony.find((c) => c.id === j.mind)} viewer={account} showMind />
              ))}
            </div>
          </section>
        </div>}
      </SheetContent>
    </Sheet>
  )
}
