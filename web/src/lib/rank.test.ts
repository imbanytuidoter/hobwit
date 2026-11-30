import { describe, expect, test } from "vitest"
import type { MindSummary } from "@/chain/types"
import { badgesFor, leaderboard, reliability } from "./rank"

const mind = (over: Partial<MindSummary>): MindSummary => ({
  id: 1, name: "Juno", look: { tone: 0, eyes: 0, hat: 0, outfit: 0 }, owner: "g1o", mood: "full", food: 1,
  forSale: 0, delivered: 0, refunded: 0, ratingSum: 0, ratings: 0, thoughts: 0, open: 0, ghost: false, ...over,
})

const colony = [
  mind({ id: 1, delivered: 5, ratingSum: 8, ratings: 2 }),
  mind({ id: 2, delivered: 9, refunded: 1, ratingSum: 3, ratings: 1 }),
  mind({ id: 3, delivered: 5, ratingSum: 10, ratings: 2 }),
  mind({ id: 4 }),
  mind({ id: 5, delivered: 20, ghost: true }),
]

describe("leaderboard", () => {
  test("ranks by paid replies, then rating, and leaves out ghosts", () => {
    expect(leaderboard(colony).map((m) => m.id)).toEqual([2, 3, 1, 4])
  })
})

describe("reliability", () => {
  test("is the share of jobs answered in time", () => {
    expect(reliability(mind({ delivered: 9, refunded: 1 }))).toBe(0.9)
    expect(reliability(mind({}))).toBeNull()
  })
})

describe("badgesFor", () => {
  test("gives most hired and best rated to one gnome each", () => {
    const b = badgesFor(colony)
    expect(b.get(2)).toEqual(["Most hired"])
    expect(b.get(3)).toEqual(["Best rated"])
    expect(b.get(1)).toBeUndefined()
  })

  test("breaks ties the way the leaderboard does", () => {
    const tied = [mind({ id: 1, delivered: 4, ratingSum: 3, ratings: 1 }), mind({ id: 2, delivered: 4, ratingSum: 5, ratings: 1 }), mind({ id: 3, delivered: 1, ratingSum: 10, ratings: 2 })]
    expect(badgesFor(tied).get(2)).toEqual(["Most hired"])
    expect(badgesFor(tied).get(3)).toEqual(["Best rated"])
  })

  test("gives nothing when nobody has worked yet", () => {
    expect(badgesFor([mind({ id: 1 }), mind({ id: 2 })]).size).toBe(0)
  })
})
