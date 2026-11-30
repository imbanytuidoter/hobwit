import { useEffect, useState, type ReactNode } from "react"
import { ExternalLink, ShieldCheck } from "lucide-react"
import GnomeAvatar from "./GnomeAvatar"
import type { Look, MoodName } from "@/chain/types"
import { cn } from "@/lib/utils"
import { cozyReady, loadCozy } from "@/three/cozy"
import { moodLabel } from "@/lib/format"

const MOOD_2D: Record<MoodName, "happy" | "flat" | "sad" | "asleep" | "ghost"> = {
  full: "happy",
  content: "happy",
  hungry: "flat",
  starving: "sad",
  asleep: "asleep",
  ghost: "ghost",
}

export function Avatar({ look, mood = "content", className }: { look: Look; mood?: MoodName; className?: string }) {
  return (
    <span className={cn("inline-block shrink-0", className)}>
      <GnomeAvatar tone={look.tone} eyes={look.eyes} hat={look.hat} outfit={look.outfit} mood={MOOD_2D[mood]} />
    </span>
  )
}

const MOOD_STYLE: Record<MoodName, string> = {
  full: "bg-lime text-ink",
  content: "bg-lime/70 text-ink",
  hungry: "bg-amber-300 text-ink",
  starving: "bg-orange-500 text-white",
  asleep: "bg-indigo-200 text-ink",
  ghost: "bg-zinc-300 text-ink",
}

export function MoodChip({ mood }: { mood: MoodName }) {
  return <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold", MOOD_STYLE[mood])}>{moodLabel(mood)}</span>
}

export function FoodBar({ food, bar, thought }: { food: number; bar: number; thought: number }) {
  const pct = Math.max(0, Math.min(100, (food / bar) * 100))
  const thoughts = Math.floor(food / Math.max(thought, 1))
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs font-medium">
        <span>Food</span>
        <span className="font-mono">
          {thoughts} {thoughts === 1 ? "thought" : "thoughts"} left
        </span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Food">
        <div className={cn("h-full rounded-full transition-[width] duration-700", pct > 30 ? "bg-lime" : pct > 10 ? "bg-amber-400" : "bg-orange-500")} style={{ width: `${Math.max(pct, food > 0 ? 3 : 0)}%` }} />
      </div>
    </div>
  )
}

export function Stat({ label, value, mono = true }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wide opacity-70">{label}</div>
      <div className={cn("truncate text-base font-semibold", mono && "font-mono")}>{value}</div>
    </div>
  )
}

export function ProofChip({ verified = true }: { verified?: boolean }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-semibold", verified ? "bg-[var(--chip)] text-[var(--chip-foreground)]" : "bg-zinc-200 text-ink")}>
      <ShieldCheck className="size-3.5" aria-hidden />
      {verified ? "Signed in a TEE · checked on chain" : "Waiting for a signed reply"}
    </span>
  )
}

export function ExtLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn("inline-flex items-center gap-1 underline decoration-2 underline-offset-4 hover:decoration-lime", className)}>
      {children}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  )
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)")
    const f = () => setR(m.matches)
    m.addEventListener("change", f)
    return () => m.removeEventListener("change", f)
  }, [])
  return r
}

export function useMedia(query: string): boolean {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const f = () => setR(m.matches)
    m.addEventListener("change", f)
    return () => m.removeEventListener("change", f)
  }, [query])
  return r
}

export function useGnomeModel(): boolean {
  const [ready, setReady] = useState(cozyReady)
  useEffect(() => {
    if (ready) return
    let live = true
    loadCozy()
      .catch(() => undefined)
      .finally(() => {
        if (live) setReady(true)
      })
    return () => {
      live = false
    }
  }, [ready])
  return ready
}
