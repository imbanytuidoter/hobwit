import { describe, expect, test } from "vitest"
import type { MindFull } from "@/chain/types"
import { forSale, listServices } from "./market"

const mind = (over: Partial<MindFull>): MindFull => ({
  id: 1, name: "Juno", look: { tone: 0, eyes: 0, hat: 0, outfit: 0 }, owner: "g1o", mood: "full", food: 50_000,
  forSale: 0, delivered: 0, refunded: 0, ratingSum: 0, ratings: 0, thoughts: 0, open: 0, ghost: false,
  unclaimed: 0, asleepSince: 0, reapable: false, services: [], ...over,
})

const minds = [
  mind({ id: 1, name: "Juno", delivered: 5, ratingSum: 10, ratings: 2, services: [{ id: 0, title: "Riddle duel", price: 20_000, live: true }, { id: 1, title: "Paused", price: 1, live: false }] }),
  mind({ id: 2, name: "Moss", delivered: 9, ratingSum: 4, ratings: 1, services: [{ id: 0, title: "Explain a Gno concept", price: 100_000, live: true }] }),
  mind({ id: 3, name: "Wren", delivered: 1, mood: "asleep", services: [{ id: 0, title: "Haiku", price: 10_000, live: true }] }),
]

describe("listServices", () => {
  test("lists live services of awake gnomes, most popular first", () => {
    expect(listServices(minds, "", "popular").map((s) => s.title)).toEqual(["Explain a Gno concept", "Riddle duel"])
  })

  test("sorts by price both ways", () => {
    expect(listServices(minds, "", "cheap").map((s) => s.price)).toEqual([20_000, 100_000])
    expect(listServices(minds, "", "pricey").map((s) => s.price)).toEqual([100_000, 20_000])
  })

  test("sorts by rating", () => {
    expect(listServices(minds, "", "rated").map((s) => s.mind.name)).toEqual(["Juno", "Moss"])
  })

  test("searches titles and gnome names, ignoring case", () => {
    expect(listServices(minds, "riddle", "popular").map((s) => s.mind.id)).toEqual([1])
    expect(listServices(minds, "MOSS", "popular").map((s) => s.mind.id)).toEqual([2])
    expect(listServices(minds, "nothing", "popular")).toEqual([])
  })
})

describe("forSale", () => {
  test("lists listed gnomes, cheapest first", () => {
    const list = forSale([mind({ id: 1, forSale: 5_000_000 }), mind({ id: 2, forSale: 0 }), mind({ id: 3, forSale: 2_000_000 }), mind({ id: 4, forSale: 1, ghost: true })])
    expect(list.map((m) => m.id)).toEqual([3, 1])
  })
})
