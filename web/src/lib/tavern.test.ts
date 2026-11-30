import { afterEach, describe, expect, test, vi } from "vitest"
import { freePromptFits, orderFree, readTryStatus } from "./tavern"

const reply = (status: number, body: unknown) => Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }))

afterEach(() => vi.unstubAllGlobals())

describe("freePromptFits", () => {
  test("accepts a normal question", () => {
    expect(freePromptFits("Give me a riddle about a tavern")).toBe(true)
  })

  test("rejects more than 280 characters", () => {
    expect(freePromptFits("a".repeat(281))).toBe(false)
  })

  test("rejects text over the realm's 1000 bytes even under 280 characters", () => {
    expect(freePromptFits("😀".repeat(251))).toBe(false)
  })
})

describe("readTryStatus", () => {
  test("returns the tavern's status", async () => {
    vi.stubGlobal("fetch", () => reply(200, { left: 29, wallet: "g1q", perAddressMinutes: 10 }))
    expect(await readTryStatus()).toEqual({ left: 29, wallet: "g1q", perAddressMinutes: 10 })
  })

  test("returns null for a malformed body, an error status or no network", async () => {
    vi.stubGlobal("fetch", () => reply(200, { left: "29" }))
    expect(await readTryStatus()).toBeNull()
    vi.stubGlobal("fetch", () => reply(200, "null"))
    expect(await readTryStatus()).toBeNull()
    vi.stubGlobal("fetch", () => reply(503, {}))
    expect(await readTryStatus()).toBeNull()
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")))
    expect(await readTryStatus()).toBeNull()
  })
})

describe("orderFree", () => {
  test("returns the job id and posts JSON", async () => {
    const fetch = vi.fn(() => reply(200, { job: 11 }))
    vi.stubGlobal("fetch", fetch)
    expect(await orderFree(5, 0, "riddle")).toBe(11)
    expect(fetch).toHaveBeenCalledWith("/api/try", expect.objectContaining({ method: "POST", body: JSON.stringify({ mind: 5, service: 0, prompt: "riddle" }) }))
  })

  test("shows the tavern's own refusal", async () => {
    vi.stubGlobal("fetch", () => reply(429, { error: "One free try every 10 minutes." }))
    await expect(orderFree(5, 0, "q")).rejects.toThrow("One free try every 10 minutes.")
  })

  test("falls back to a plain message for a non-JSON error", async () => {
    vi.stubGlobal("fetch", () => reply(502, "<html>bad gateway</html>"))
    await expect(orderFree(5, 0, "q")).rejects.toThrow("The free try did not go through.")
  })

  test("explains a network failure", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")))
    await expect(orderFree(5, 0, "q")).rejects.toThrow("Could not reach the tavern")
  })
})
