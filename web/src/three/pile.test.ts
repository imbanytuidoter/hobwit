import { describe, expect, test } from "vitest"
import { restHeight, spotInJar } from "./pile"

const R = 0.11
const T = 0.031

describe("restHeight", () => {
  test("a coin on an empty floor rests on the floor", () => {
    expect(restHeight(0, 0, [], R, T, 0.03)).toBeCloseTo(0.03)
  })

  test("a coin over another rests on top of it", () => {
    const h = restHeight(0.05, 0, [{ x: 0, z: 0, y: 0.03 }], R, T, 0.03)
    expect(h).toBeGreaterThanOrEqual(0.03 + T * 0.8)
  })

  test("a coin beside the pile stays on the floor", () => {
    expect(restHeight(0.3, 0, [{ x: 0, z: 0, y: 0.03 }], R, T, 0.03)).toBeCloseTo(0.03)
  })

  test("rests on the highest coin it overlaps", () => {
    const h = restHeight(0, 0, [{ x: 0.02, z: 0, y: 0.1 }, { x: -0.02, z: 0, y: 0.2 }], R, T, 0.03)
    expect(h).toBeGreaterThanOrEqual(0.2 + T * 0.8)
  })
})

describe("spotInJar", () => {
  test("keeps the whole coin inside the glass", () => {
    for (let i = 0; i < 200; i++) {
      const p = spotInJar(i, 0.3, R)
      expect(Math.hypot(p.x, p.z) + R).toBeLessThanOrEqual(0.3)
    }
  })

  test("is the same for the same index", () => {
    expect(spotInJar(7, 0.3, R)).toEqual(spotInJar(7, 0.3, R))
  })
})
