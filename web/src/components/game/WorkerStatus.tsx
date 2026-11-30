import { useChain } from "@/state/chain"
import { cn } from "@/lib/utils"
import { workerHealth, type WorkerHealth } from "@/lib/health"

function text(h: WorkerHealth): string {
  if (h.state === "behind") return `Worker is behind: a paid job has waited ${h.oldestWait} blocks. Unanswered jobs refund after the deadline.`
  if (h.state === "working") return `Worker is answering ${h.waiting} ${h.waiting === 1 ? "job" : "jobs"} right now`
  if (h.state === "ready") return `Worker ready · last signed reply ${h.lastReplyAgo} ${h.lastReplyAgo === 1 ? "block" : "blocks"} ago`
  return "Worker ready · waiting for the first job"
}

export function WorkerStatus({ className }: { className?: string }) {
  const { recent, economy } = useChain()
  if (!economy) return null
  const h = workerHealth(recent, economy.height, economy.jobBlocks)
  return (
    <p role="status" className={cn("inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 font-mono text-xs text-white/80", className)}>
      <span className={cn("size-2 shrink-0 rounded-full", h.state === "behind" ? "bg-amber-300" : "bg-lime", h.state === "working" && "animate-pulse")} aria-hidden />
      {text(h)}
    </p>
  )
}
