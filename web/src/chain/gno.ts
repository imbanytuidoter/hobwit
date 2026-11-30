import { REALM, RPC_URL } from "./config"
import type { Delivery, Economy, Job, MindFull, MindSummary } from "./types"

const enc = new TextEncoder()
const dec = new TextDecoder()

function b64(s: string): string {
  let bin = ""
  for (const b of enc.encode(s)) bin += String.fromCharCode(b)
  return btoa(bin)
}

function unb64(s: string): string {
  const bin = atob(s)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return dec.decode(bytes)
}

async function rpc<T>(method: string, params: Record<string, unknown>): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  })
  if (!res.ok) throw new Error(`RPC ${method}: HTTP ${res.status}`)
  const body = await res.json()
  if (body.error) throw new Error(`RPC ${method}: ${body.error.message ?? JSON.stringify(body.error)}`)
  return body.result as T
}

type AbciResult = { response: { ResponseBase: { Data: string | null; Error: unknown; Log: string } } }

export function goUnquote(quoted: string): string {
  const inner = quoted.replace(/\\x([0-9a-fA-F]{2})/g, "\\u00$1").replace(/\\'/g, "'").replace(/\\a/g, "\\u0007").replace(/\\v/g, "\\u000b")
  return JSON.parse(inner)
}

export async function qeval(expr: string): Promise<string> {
  const r = await rpc<AbciResult>("abci_query", { path: "vm/qeval", data: b64(`${REALM}.${expr}`) })
  const base = r.response.ResponseBase
  if (base.Error || !base.Data) throw new Error(cleanLog(base.Log) || `query ${expr} failed`)
  const out = unb64(base.Data).trim()
  const m = out.match(/^\(("(?:[^"\\]|\\.)*") string\)$/s)
  if (!m) throw new Error(`unexpected result for ${expr}`)
  return goUnquote(m[1])
}

function cleanLog(log: string): string {
  const line = (log || "").split("\n").find((l) => l.trim().length > 0) ?? ""
  return line.replace(/^.*?(panic|error):\s*/i, "").slice(0, 200)
}

async function qjson<T>(expr: string): Promise<T> {
  return JSON.parse(await qeval(expr)) as T
}

const q = (s: string) => JSON.stringify(s)

export const readColony = (offset = 0, limit = 100) => qjson<MindSummary[]>(`ColonyJSON(${offset}, ${limit})`)
export const readMind = (id: number) => qjson<MindFull>(`MindJSON(${id})`)
export const readJob = (id: number) => qjson<Job>(`JobJSON(${id})`)
export const readMindJobs = (id: number, limit = 30) => qjson<Job[]>(`MindJobsJSON(${id}, ${limit})`)
export const readBuyerJobs = (addr: string, limit = 30) => qjson<Job[]>(`BuyerJobsJSON(address(${q(addr)}), ${limit})`)
export const readEconomy = () => qjson<Economy>("EconomyJSON()")

export async function readOwed(addr: string): Promise<number> {
  const r = await rpc<AbciResult>("abci_query", { path: "vm/qeval", data: b64(`${REALM}.Owed(address(${q(addr)}))`) })
  const data = r.response.ResponseBase.Data
  if (!data) return 0
  const m = unb64(data).match(/\((-?\d+) int64\)/)
  return m ? Number(m[1]) : 0
}

export async function readBalance(addr: string): Promise<number> {
  const r = await rpc<AbciResult>("abci_query", { path: `bank/balances/${addr}`, data: "" })
  const data = r.response.ResponseBase.Data
  if (!data) return 0
  const m = unb64(data).match(/(\d+)ugnot/)
  return m ? Number(m[1]) : 0
}

type BlockHeader = { block_meta: { header: { time: string } } }

const blockTimes = new Map<number, Promise<number>>()

export function readBlockTime(height: number): Promise<number> {
  const hit = blockTimes.get(height)
  if (hit) return hit
  const p = rpc<BlockHeader>("block", { height: String(height) }).then((b) => Date.parse(b.block_meta.header.time))
  p.catch(() => blockTimes.delete(height))
  blockTimes.set(height, p)
  return p
}

type Attr = { key: string; value: string }
type Ev = { type: string; attrs: Attr[] | null; pkg_path?: string }
type BlockResults = { results: { deliver_tx: { ResponseBase: { Events: Ev[] | null } }[] | null } }
type Block = { block: { data: { txs: string[] | null } } }

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? enc.encode(data) : data
  const sum = await crypto.subtle.digest("SHA-256", bytes as BufferSource)
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

export function replyFrom(response: string): { reply: string; reasoning: string; model: string } {
  try {
    const body = JSON.parse(response)
    const msg = body?.choices?.[0]?.message ?? {}
    let reply: string = typeof msg.content === "string" ? msg.content : ""
    const think = reply.lastIndexOf("</think>")
    if (think >= 0) reply = reply.slice(think + 8)
    return { reply: reply.trim(), reasoning: typeof msg.reasoning_content === "string" ? msg.reasoning_content : "", model: body?.model ?? "" }
  } catch {
    return { reply: "", reasoning: "", model: "" }
  }
}

const deliveryCache = new Map<number, Promise<Delivery | null>>()

export function readDelivery(job: Job): Promise<Delivery | null> {
  if (job.status !== "delivered" || !job.deliveredAt) return Promise.resolve(null)
  const hit = deliveryCache.get(job.id)
  if (hit) return hit
  const p = (async () => {
    const [results, block] = await Promise.all([
      rpc<BlockResults>("block_results", { height: String(job.deliveredAt) }),
      rpc<Block>("block", { height: String(job.deliveredAt) }),
    ])
    const txs = results.results.deliver_tx ?? []
    for (let i = 0; i < txs.length; i++) {
      for (const ev of txs[i].ResponseBase.Events ?? []) {
        if (ev.type !== "Deliver" || ev.pkg_path !== REALM) continue
        const a = Object.fromEntries((ev.attrs ?? []).map((x) => [x.key, x.value]))
        if (a.job !== String(job.id)) continue
        const response = a.response ?? ""
        const respHash = await sha256Hex(response)
        if (respHash !== job.respHash) return null
        const raw = block.block.data.txs?.[i]
        const txHash = raw ? await sha256Hex(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))) : ""
        return { jobId: job.id, height: job.deliveredAt, txHash, respHash, response, ...replyFrom(response) }
      }
    }
    return null
  })()
  p.catch(() => deliveryCache.delete(job.id))
  deliveryCache.set(job.id, p)
  return p
}
