import { describe, expect, test } from "vitest"
import type { Job } from "@/chain/types"
import { arrived, stillOpen } from "./replies"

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
