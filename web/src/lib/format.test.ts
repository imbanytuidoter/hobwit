import { describe, expect, test } from "vitest"
import { UGNOT } from "@/chain/config"
import { ago, errText, gnot, moodLabel, plural, rating, shortAddr, shortHash, toUgnot } from "./format"

describe("gnot", () => {
  test("drops trailing zeros, rounds big amounts and keeps zero plain", () => {
    expect(gnot(0)).toBe("0")
    expect(gnot(40_000)).toBe("0.04")
    expect(gnot(1_234_567)).toBe("1.235")
    expect(gnot(150 * UGNOT)).toBe("150")
    expect(toUgnot(0.1)).toBe(100_000)
  })
})

describe("short forms", () => {
  test("shorten long addresses and hashes, keep short ones", () => {
    expect(shortAddr("g1sm5a6t0pkgu00az5d950fpv7zpg8583cf89uva")).toBe("g1sm5a6…9uva")
    expect(shortAddr("g1short")).toBe("g1short")
    expect(shortHash("d95143e7aaaaaaaaaaaaaaaaaaaa1522754")).toBe("d95143e7…522754")
    expect(shortHash("")).toBe("")
  })
})

describe("labels", () => {
  test("rating, mood and error text", () => {
    expect(rating(9, 2)).toBe("4.5")
    expect(rating(0, 0)).toBe("new")
    expect(moodLabel("starving")).toBe("Starving")
    expect(moodLabel("weird")).toBe("weird")
    expect(errText(new Error("boom"))).toBe("boom")
    expect(errText("plain")).toBe("plain")
  })
})

describe("ago", () => {
  test("reads like a person would say it", () => {
    expect(ago(20_000)).toBe("just now")
    expect(ago(90_000)).toBe("1 min ago")
    expect(ago(28 * 60_000)).toBe("28 min ago")
    expect(ago(3 * 3_600_000)).toBe("3 h ago")
    expect(ago(50 * 3_600_000)).toBe("2 d ago")
  })
})

describe("plural", () => {
  test("picks one or many", () => {
    expect(plural(1, "reply", "replies")).toBe("1 reply")
    expect(plural(0, "reply", "replies")).toBe("0 replies")
    expect(plural(4, "reply", "replies")).toBe("4 replies")
  })
})
