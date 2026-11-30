export type SheetTab = "hire" | "care" | "market" | "owner"

export type Route = { kind: "none" } | { kind: "mine" } | { kind: "guide" } | { kind: "gnome"; id: number; tab?: SheetTab }

const TABS: readonly SheetTab[] = ["hire", "care", "market", "owner"]
const NONE: Route = { kind: "none" }

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#/, "").split("/")
  if (parts[0] === "mine" && parts.length === 1) return { kind: "mine" }
  if (parts[0] === "guide" && parts.length === 1) return { kind: "guide" }
  if (parts[0] !== "gnome" || !/^[1-9]\d{0,9}$/.test(parts[1] ?? "")) return NONE
  const id = Number(parts[1])
  const tab = TABS.find((t) => t === parts[2])
  return tab ? { kind: "gnome", id, tab } : { kind: "gnome", id }
}

export function routeHash(route: Route): string {
  if (route.kind === "none") return ""
  if (route.kind !== "gnome") return `#${route.kind}`
  return route.tab ? `#gnome/${route.id}/${route.tab}` : `#gnome/${route.id}`
}
