export type Placed = { x: number; z: number; y: number }

const OVERLAP = 0.9
const SETTLE = 0.85

export function restHeight(x: number, z: number, placed: readonly Placed[], radius: number, thick: number, floor: number): number {
  return placed.reduce((top, p) => (Math.hypot(p.x - x, p.z - z) < radius * 2 * OVERLAP ? Math.max(top, p.y + thick * SETTLE) : top), floor)
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5))

export function spotInJar(i: number, jarRadius: number, coinRadius: number): { x: number; z: number } {
  const room = Math.max(0, jarRadius - coinRadius - 0.01)
  const r = room * Math.sqrt(((i * 7) % 11) / 10)
  const a = i * GOLDEN
  return { x: Math.cos(a) * r, z: Math.sin(a) * r }
}
