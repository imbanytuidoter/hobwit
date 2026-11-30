import { describe, expect, test } from "vitest"
import { freePromptFits } from "./tavern"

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
