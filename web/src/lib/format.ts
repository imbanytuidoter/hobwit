import { UGNOT } from "@/chain/config"

export function gnot(ugnot: number, digits = 3): string {
  const v = ugnot / UGNOT
  if (v === 0) return "0"
  if (v >= 100) return v.toFixed(0)
  return Number(v.toFixed(digits)).toString()
}

export const toUgnot = (g: number) => Math.round(g * UGNOT)

export const shortAddr = (a: string) => (a && a.length > 14 ? `${a.slice(0, 7)}…${a.slice(-4)}` : a)

export const shortHash = (h: string) => (h && h.length > 16 ? `${h.slice(0, 8)}…${h.slice(-6)}` : h)

export function rating(sum: number, n: number): string {
  return n ? (sum / n).toFixed(1) : "new"
}

export function moodLabel(m: string): string {
  return ({ full: "Full", content: "Content", hungry: "Hungry", starving: "Starving", asleep: "Asleep", ghost: "Ghost" } as Record<string, string>)[m] ?? m
}

export function errText(e: unknown): string {
  if (e instanceof Error) return e.message
  return String(e)
}

export function ago(ms: number): string {
  const min = Math.floor(ms / 60_000)
  if (min < 1) return "just now"
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.floor(h / 24)} d ago`
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}
