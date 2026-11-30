import { describe, expect, test } from "vitest"
import type { Job } from "@/chain/types"
import { workerHealth } from "./health"

const job = (over: Partial<Job>): Job => ({
  id: 1, mind: 1, service: 0, buyer: "g1b", owner: "g1o", prompt: "q", price: 1, fee: 1,
  deadline: 0, status: "delivered", reqHash: "", respHash: "", deliveredAt: 0, stars: 0, ...over,
})

describe("workerHealth", () => {
  test("is idle with no jobs at all", () => {
    expect(workerHealth([], 1000, 600)).toEqual({ state: "idle", waiting: 0, lastReplyAgo: null, oldestWait: 0, expired: 0 })
  })

  test("reports the last signed reply when nothing waits", () => {
    const h = workerHealth([job({ id: 2, deliveredAt: 980 }), job({ id: 1, deliveredAt: 900 })], 1000, 600)
    expect(h).toEqual({ state: "ready", waiting: 0, lastReplyAgo: 20, oldestWait: 0, expired: 0 })
  })

  test("is working while a fresh job waits", () => {
    const h = workerHealth([job({ id: 3, status: "open", deadline: 1590 }), job({ id: 2, deliveredAt: 980 })], 1000, 600)
    expect(h.state).toBe("working")
    expect(h.waiting).toBe(1)
    expect(h.oldestWait).toBe(10)
  })

  test("ignores jobs past their deadline, which only a refund can close", () => {
    const h = workerHealth([job({ id: 3, status: "open", deadline: 900 }), job({ id: 2, deliveredAt: 990 })], 1000, 600)
    expect(h.state).toBe("ready")
    expect(h.waiting).toBe(0)
    expect(h.expired).toBe(1)
  })

  test("is behind once a job waits longer than the slow window", () => {
    const h = workerHealth([job({ id: 3, status: "open", deadline: 1500 })], 1000, 600)
    expect(h.state).toBe("behind")
    expect(h.oldestWait).toBe(100)
  })
})
