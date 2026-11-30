import type { Job } from "@/chain/types"

export type WorkerState = "idle" | "ready" | "working" | "behind"

export type WorkerHealth = {
  state: WorkerState
  waiting: number
  lastReplyAgo: number | null
  oldestWait: number
  expired: number
}

export const SLOW_BLOCKS = 60

export function workerHealth(jobs: readonly Job[], height: number, jobBlocks: number): WorkerHealth {
  const pending = jobs.filter((j) => j.status === "open")
  const open = pending.filter((j) => height <= j.deadline)
  const oldestWait = open.reduce((max, j) => Math.max(max, height - (j.deadline - jobBlocks)), 0)
  const lastReply = jobs.reduce((max, j) => (j.status === "delivered" ? Math.max(max, j.deliveredAt) : max), 0)
  const lastReplyAgo = lastReply > 0 ? Math.max(0, height - lastReply) : null
  const state: WorkerState = oldestWait > SLOW_BLOCKS ? "behind" : open.length > 0 ? "working" : lastReplyAgo === null ? "idle" : "ready"
  return { state, waiting: open.length, lastReplyAgo, oldestWait, expired: pending.length - open.length }
}
