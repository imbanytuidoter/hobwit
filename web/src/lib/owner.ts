import type { MindFull, MindSummary, MoodName } from "@/chain/types"

export type CornerTotals = {
  unclaimed: number
  delivered: number
  open: number
  rating: number | null
  needCare: number
}

const CARE: readonly MoodName[] = ["hungry", "starving", "asleep", "ghost"]

export function needsCare(mood: MoodName): boolean {
  return CARE.includes(mood)
}

export function cornerTotals(minds: readonly MindFull[]): CornerTotals {
  const ratingSum = minds.reduce((s, m) => s + m.ratingSum, 0)
  const ratings = minds.reduce((s, m) => s + m.ratings, 0)
  return {
    unclaimed: minds.reduce((s, m) => s + m.unclaimed, 0),
    delivered: minds.reduce((s, m) => s + m.delivered, 0),
    open: minds.reduce((s, m) => s + m.open, 0),
    rating: ratings > 0 ? ratingSum / ratings : null,
    needCare: minds.filter((m) => needsCare(m.mood)).length,
  }
}

export function soldGnomes(before: readonly number[], colony: readonly MindSummary[], account: string): MindSummary[] {
  return colony.filter((m) => before.includes(m.id) && m.owner !== account)
}
