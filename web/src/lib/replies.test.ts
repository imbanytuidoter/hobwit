import { afterEach, describe, expect, test, vi } from "vitest"
import type { Job } from "@/chain/types"
import { arrived, loadWatched, saveWatched, stillOpen } from "./replies"

function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() { return m.size },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe("watched jobs in storage", () => {
  test("round-trips ids", () => {
    vi.stubGlobal("localStorage", memoryStorage())
    saveWatched([10, 11])
    expect(loadWatched()).toEqual([10, 11])
  })

  test("drops anything that is not a positive whole id", () => {
    const s = memoryStorage()
    s.setItem("hobwit.watching", JSON.stringify([3, -1, 2.5, "4", null, 0]))
    vi.stubGlobal("localStorage", s)
    expect(loadWatched()).toEqual([3])
  })

  test("treats broken JSON, a non-array or blocked storage as empty", () => {
    const s = memoryStorage()
    s.setItem("hobwit.watching", "{oops")
    vi.stubGlobal("localStorage", s)
    expect(loadWatched()).toEqual([])
    s.setItem("hobwit.watching", "{}")
    expect(loadWatched()).toEqual([])
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked") }, setItem: () => { throw new Error("blocked") } })
    expect(loadWatched()).toEqual([])
    expect(() => saveWatched([1])).not.toThrow()
  })
})

const job = (id: number, status: Job["status"]): Job => ({
  id, mind: 5, service: 0, buyer: "g1b", owner: "g1o", prompt: "q", price: 1, fee: 1,
  deadline: 0, status, reqHash: "", respHash: "", deliveredAt: 0, stars: 0,
})

describe("arrived", () => {
  test("returns watched jobs that are now delivered", () => {
    expect(arrived([7, 8], [job(7, "delivered"), job(8, "open"), job(9, "delivered")]).map((j) => j.id)).toEqual([7])
  })

  test("ignores refunds", () => {
    expect(arrived([7], [job(7, "refunded")])).toEqual([])
  })
})

describe("stillOpen", () => {
  test("keeps only open jobs, newest first and capped", () => {
    expect(stillOpen([job(1, "open"), job(3, "open"), job(2, "delivered")], 5)).toEqual([3, 1])
    expect(stillOpen([job(1, "open"), job(2, "open"), job(3, "open")], 2)).toEqual([3, 2])
  })
})
