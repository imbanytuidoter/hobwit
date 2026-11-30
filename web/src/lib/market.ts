import type { MindFull, MindSummary, Service } from "@/chain/types"

export type ServiceSort = "popular" | "cheap" | "pricey" | "rated"

export type Listing = Service & { mind: MindFull }

const SLEEPING = new Set(["asleep", "ghost"])

const score = (m: MindSummary) => (m.ratings > 0 ? m.ratingSum / m.ratings : 0)

const ORDER: Record<ServiceSort, (a: Listing, b: Listing) => number> = {
  popular: (a, b) => b.mind.delivered - a.mind.delivered || a.price - b.price,
  cheap: (a, b) => a.price - b.price,
  pricey: (a, b) => b.price - a.price,
  rated: (a, b) => score(b.mind) - score(a.mind) || b.mind.ratings - a.mind.ratings,
}

export function listServices(minds: readonly MindFull[], query: string, sort: ServiceSort): Listing[] {
  const q = query.trim().toLowerCase()
  return minds
    .filter((m) => !m.ghost && !SLEEPING.has(m.mood))
    .flatMap((m) => m.services.filter((s) => s.live).map((s) => ({ ...s, mind: m })))
    .filter((l) => !q || l.title.toLowerCase().includes(q) || l.mind.name.toLowerCase().includes(q))
    .sort(ORDER[sort])
}

export function forSale<T extends MindSummary>(minds: readonly T[]): T[] {
  return minds.filter((m) => m.forSale > 0 && !m.ghost).sort((a, b) => a.forSale - b.forSale)
}
