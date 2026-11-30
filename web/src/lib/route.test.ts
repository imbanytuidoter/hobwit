import { describe, expect, test } from "vitest"
import { parseRoute, routeHash } from "./route"

describe("parseRoute", () => {
  test("reads a gnome with no tab", () => {
    expect(parseRoute("#gnome/5")).toEqual({ kind: "gnome", id: 5 })
  })

  test("reads a gnome with a known tab", () => {
    expect(parseRoute("#gnome/12/hire")).toEqual({ kind: "gnome", id: 12, tab: "hire" })
  })

  test("drops an unknown tab but keeps the gnome", () => {
    expect(parseRoute("#gnome/3/admin")).toEqual({ kind: "gnome", id: 3 })
  })

  test("rejects a gnome id that is not a positive integer", () => {
    expect(parseRoute("#gnome/0")).toEqual({ kind: "none" })
    expect(parseRoute("#gnome/-2")).toEqual({ kind: "none" })
    expect(parseRoute("#gnome/1e3")).toEqual({ kind: "none" })
    expect(parseRoute("#gnome/abc")).toEqual({ kind: "none" })
  })

  test("reads the panels", () => {
    expect(parseRoute("#mine")).toEqual({ kind: "mine" })
    expect(parseRoute("#guide")).toEqual({ kind: "guide" })
  })

  test("treats section anchors and empty hashes as no route", () => {
    expect(parseRoute("")).toEqual({ kind: "none" })
    expect(parseRoute("#")).toEqual({ kind: "none" })
    expect(parseRoute("#feed")).toEqual({ kind: "none" })
  })
})

describe("routeHash", () => {
  test("round-trips every route", () => {
    for (const h of ["#gnome/5", "#gnome/12/market", "#mine", "#guide"]) expect(routeHash(parseRoute(h))).toBe(h)
  })

  test("gives an empty hash for no route", () => {
    expect(routeHash({ kind: "none" })).toBe("")
  })
})
