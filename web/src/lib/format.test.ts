import { describe, expect, test } from "vitest"
import { ago, plural } from "./format"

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
