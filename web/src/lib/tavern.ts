export type TryStatus = { left: number; wallet: string; perAddressMinutes: number }

export const FREE_PROMPT_MAX = 280
const REALM_PROMPT_BYTES = 1000

export function freePromptFits(text: string): boolean {
  const t = text.trim()
  return [...t].length <= FREE_PROMPT_MAX && new TextEncoder().encode(t).length <= REALM_PROMPT_BYTES
}

export async function readTryStatus(): Promise<TryStatus | null> {
  try {
    const res = await fetch("/api/try", { headers: { Accept: "application/json" } })
    if (!res.ok) return null
    const body: unknown = await res.json()
    if (typeof body !== "object" || body === null) return null
    const { left, wallet, perAddressMinutes } = body as Record<string, unknown>
    if (typeof left !== "number" || typeof wallet !== "string" || typeof perAddressMinutes !== "number") return null
    return { left, wallet, perAddressMinutes }
  } catch {
    return null
  }
}

export async function orderFree(mind: number, service: number, prompt: string): Promise<number> {
  let res: Response
  try {
    res = await fetch("/api/try", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ mind, service, prompt }),
    })
  } catch {
    throw new Error("Could not reach the tavern. Check your connection and try again.")
  }
  const body = (await res.json().catch(() => ({}))) as { job?: unknown; error?: unknown }
  if (!res.ok || typeof body.job !== "number") throw new Error(typeof body.error === "string" ? body.error : "The free try did not go through.")
  return body.job
}
