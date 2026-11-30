import { describe, expect, test } from "vitest"
import type { MindFull, MindSummary } from "@/chain/types"
import { cornerTotals, needsCare, soldGnomes } from "./owner"

const mind = (over: Partial<MindFull>): MindFull => ({
  id: 1, name: "Juno", look: { tone: 0, eyes: 0, hat: 0, outfit: 0 }, owner: "g1me", mood: "full", food: 50_000,
  forSale: 0, delivered: 0, refunded: 0, ratingSum: 0, ratings: 0, thoughts: 0, open: 0, ghost: false,
  unclaimed: 0, asleepSince: 0, reapable: false, services: [], ...over,
})

describe("cornerTotals", () => {
  test("adds up earnings and work across gnomes", () => {
    const t = cornerTotals([mind({ unclaimed: 36_000, delivered: 2, ratingSum: 9, ratings: 2 }), mind({ id: 2, unclaimed: 4_000, delivered: 1, open: 1, ratingSum: 4, ratings: 1 })])
    expect(t).toEqual({ unclaimed: 40_000, delivered: 3, open: 1, rating: 13 / 3, needCare: 0 })
  })

  test("has no rating when nobody rated", () => {
    expect(cornerTotals([mind({})]).rating).toBeNull()
  })

  test("counts gnomes that need food", () => {
    expect(cornerTotals([mind({ mood: "hungry" }), mind({ mood: "asleep" }), mind({ mood: "content" })]).needCare).toBe(2)
  })
})

describe("needsCare", () => {
  test("flags hungry, starving and asleep, but not a ghost, which cannot eat", () => {
    expect(["hungry", "starving", "asleep"].every((m) => needsCare(m as MindFull["mood"]))).toBe(true)
    expect(needsCare("full") || needsCare("content") || needsCare("ghost")).toBe(false)
  })
})

describe("soldGnomes", () => {
  const colony: MindSummary[] = [mind({ id: 1, owner: "g1buyer" }), mind({ id: 2, owner: "g1me" })]
  test("finds gnomes that left this owner", () => {
    expect(soldGnomes([1, 2], colony, "g1me").map((m) => m.id)).toEqual([1])
  })

  test("ignores gnomes that are not on the shelf any more", () => {
    expect(soldGnomes([7], colony, "g1me")).toEqual([])
  })
})
