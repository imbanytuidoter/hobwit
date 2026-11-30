import type { MindSummary } from "@/chain/types"

export type Badge = "Most hired" | "Best rated"

const avg = (m: MindSummary) => (m.ratings > 0 ? m.ratingSum / m.ratings : 0)

export function reliability(m: MindSummary): number | null {
  const total = m.delivered + m.refunded
  return total > 0 ? m.delivered / total : null
}

export function leaderboard<T extends MindSummary>(colony: readonly T[]): T[] {
  return colony.filter((m) => !m.ghost).sort((a, b) => b.delivered - a.delivered || avg(b) - avg(a) || a.refunded - b.refunded || a.id - b.id)
}

function leader(colony: readonly MindSummary[], value: (m: MindSummary) => number): MindSummary | null {
  const best = colony.reduce<MindSummary | null>((top, m) => (value(m) > (top ? value(top) : 0) ? m : top), null)
  return best && value(best) > 0 ? best : null
}

export function badgesFor(colony: readonly MindSummary[]): Map<number, Badge[]> {
  const live = colony.filter((m) => !m.ghost)
  const out = new Map<number, Badge[]>()
  const add = (m: MindSummary | null, b: Badge) => m && out.set(m.id, [...(out.get(m.id) ?? []), b])
  add(leader(live, (m) => m.delivered), "Most hired")
  add(leader(live, avg), "Best rated")
  return out
}
