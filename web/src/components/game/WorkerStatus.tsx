import { useEffect, useState } from "react"
import { readBlockTime } from "@/chain/gno"
import { useChain } from "@/state/chain"
import { ago } from "@/lib/format"
import { cn } from "@/lib/utils"
import { workerHealth, type WorkerHealth } from "@/lib/health"

function text(h: WorkerHealth, when: string | null): string {
  if (h.state === "behind") return `Worker is behind: a paid job has waited ${h.oldestWait} blocks. Unanswered jobs refund after the deadline.`
  if (h.state === "working") return `Worker is answering ${h.waiting} ${h.waiting === 1 ? "job" : "jobs"} right now`
  if (h.state === "ready") return when ? `Worker ready · last signed reply ${when}` : "Worker ready"
  return "Worker ready · waiting for the first job"
}

export function WorkerStatus({ className }: { className?: string }) {
  const { recent, economy } = useChain()
  const [lastAt, setLastAt] = useState<number | null>(null)
  const last = recent.reduce((max, j) => (j.status === "delivered" ? Math.max(max, j.deliveredAt) : max), 0)

  useEffect(() => {
    if (!last) return
    let live = true
    readBlockTime(last)
      .then((t) => live && setLastAt(t))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [last])

  if (!economy) return null
  const h = workerHealth(recent, economy.height, economy.jobBlocks)
  const when = lastAt ? ago(Math.max(0, economy.now * 1000 - lastAt)) : null
  return (
    <p role="status" className={cn("inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 font-mono text-xs text-white/80", className)}>
      <span className={cn("size-2 shrink-0 rounded-full", h.state === "behind" ? "bg-amber-300" : "bg-lime", h.state === "working" && "animate-pulse")} aria-hidden />
      {text(h, when)}
    </p>
  )
}
