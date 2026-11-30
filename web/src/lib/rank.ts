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

export function badgesFor(colony: readonly MindSummary[]): Map<number, Badge[]> {
  const out = new Map<number, Badge[]>()
  const add = (m: MindSummary | undefined, b: Badge) => m && out.set(m.id, [...(out.get(m.id) ?? []), b])
  const ranked = leaderboard(colony)
  add(ranked.find((m) => m.delivered > 0 && m === ranked[0]), "Most hired")
  add([...ranked].filter((m) => m.ratings > 0).sort((a, b) => avg(b) - avg(a) || b.ratings - a.ratings)[0], "Best rated")
  return out
}
