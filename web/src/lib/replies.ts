import type { Job } from "@/chain/types"

const KEY = "hobwit.watching"

export function arrived(watched: readonly number[], jobs: readonly Job[]): Job[] {
  return jobs.filter((j) => watched.includes(j.id) && j.status === "delivered")
}

export function stillOpen(jobs: readonly Job[], limit: number): number[] {
  return jobs
    .filter((j) => j.status === "open")
    .map((j) => j.id)
    .sort((a, b) => b - a)
    .slice(0, limit)
}

export function loadWatched(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(raw) ? raw.filter((n): n is number => Number.isInteger(n) && n > 0) : []
  } catch {
    return []
  }
}

export function saveWatched(ids: readonly number[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    return
  }
}
