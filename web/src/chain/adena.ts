import { CHAIN_ID, CHAIN_NAME, GAS_PRICE_PER_1000, REALM, RPC_URL } from "./config"

type AdenaResponse<T = unknown> = { code: number; status: "success" | "failure"; type: string; message: string; data: T }

type MsgCall = { type: "/vm.m_call"; value: { caller: string; send: string; pkg_path: string; func: string; args: string[] } }

interface AdenaApi {
  AddEstablish(name: string): Promise<AdenaResponse>
  GetAccount(): Promise<AdenaResponse<{ address: string; coins: string; chainId: string; status: string }>>
  GetNetwork(): Promise<AdenaResponse<{ chainId: string; networkName: string; rpcUrl: string }>>
  SwitchNetwork(chainId: string): Promise<AdenaResponse>
  AddNetwork(p: { chainId: string; chainName: string; rpcUrl: string }): Promise<AdenaResponse>
  DoContract(p: { messages: MsgCall[]; gasFee: number; gasWanted: number; memo?: string }): Promise<AdenaResponse<TxResult>>
  On(event: "changedAccount" | "changedNetwork", cb: (v: unknown) => void): void
}

export type TxResult = { hash?: string; height?: string; deliver_tx?: { ResponseBase?: { Error?: unknown; Log?: string; Data?: string } } }

declare global {
  interface Window {
    adena?: AdenaApi
  }
}

export const hasAdena = () => typeof window !== "undefined" && !!window.adena

export const ADENA_INSTALL = "https://www.adena.app/"

function ok(r: AdenaResponse, what: string) {
  if (r.status !== "success") throw new Error(r.message || `${what} was rejected`)
}

export async function ensureNetwork(a: AdenaApi) {
  const net = await a.GetNetwork()
  if (net.status === "success" && net.data?.chainId === CHAIN_ID) return
  let sw = await a.SwitchNetwork(CHAIN_ID)
  if (sw.type === "UNADDED_NETWORK") {
    ok(await a.AddNetwork({ chainId: CHAIN_ID, chainName: CHAIN_NAME, rpcUrl: RPC_URL }), "Adding the Onyx network")
    sw = await a.SwitchNetwork(CHAIN_ID)
  }
  if (sw.status !== "success" && sw.type !== "REDUNDANT_CHANGE_REQUEST") throw new Error(sw.message || "Switch Adena to Onyx")
}

export async function connect(): Promise<string> {
  const a = window.adena
  if (!a) throw new Error("Adena is not installed")
  const est = await a.AddEstablish("Hungry Minds")
  if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") throw new Error(est.message || "Connection was rejected")
  await ensureNetwork(a)
  const acc = await a.GetAccount()
  ok(acc, "Reading the account")
  return acc.data.address
}

export async function currentAccount(): Promise<string | null> {
  const a = window.adena
  if (!a) return null
  try {
    const acc = await a.GetAccount()
    return acc.status === "success" ? acc.data.address : null
  } catch {
    return null
  }
}

export function onAccountChange(cb: () => void) {
  const a = window.adena
  if (!a) return
  a.On("changedAccount", cb)
  a.On("changedNetwork", cb)
}

export type CallOptions = { send?: number; gas?: number }

function txError(r: TxResult | undefined): string | null {
  const base = r?.deliver_tx?.ResponseBase
  if (!base?.Error) return null
  const log = base.Log ?? ""
  const m = log.match(/(?:panic|Error):?\s*([^\n]+)/) ?? log.match(/([^\n]+)/)
  return m ? m[1].replace(/^\s*(unexpected panic:|panic:)\s*/i, "").slice(0, 240) : "The transaction failed"
}

type Call = { func: string; args: (string | number | boolean)[]; send?: number }

async function submit(caller: string, calls: Call[], gasWanted: number): Promise<TxResult> {
  const a = window.adena
  if (!a) throw new Error("Adena is not installed")
  await ensureNetwork(a)
  const r = await a.DoContract({
    messages: calls.map((c) => ({ type: "/vm.m_call", value: { caller, send: c.send ? `${c.send}ugnot` : "", pkg_path: REALM, func: c.func, args: c.args.map(String) } })),
    gasFee: Math.ceil((gasWanted * GAS_PRICE_PER_1000) / 1000),
    gasWanted,
  })
  const name = calls.map((c) => c.func).join(", ")
  if (r.status !== "success") throw new Error(txError(r.data) ?? (r.message || `${name} was rejected`))
  const err = txError(r.data)
  if (err) throw new Error(err)
  return r.data
}

export function call(caller: string, func: string, args: (string | number | boolean)[], o: CallOptions = {}): Promise<TxResult> {
  return submit(caller, [{ func, args, send: o.send }], o.gas ?? 30_000_000)
}

const CLAIM_GAS = 15_000_000

export const tx = {
  hatch: (me: string, name: string, l: { tone: number; eyes: number; hat: number; outfit: number }, price: number) =>
    call(me, "Hatch", [name, l.tone, l.eyes, l.hat, l.outfit], { send: price, gas: 40_000_000 }),
  feed: (me: string, id: number, amount: number) => call(me, "Feed", [id, amount], { send: amount }),
  revive: (me: string, id: number, price: number) => call(me, "Revive", [id], { send: price }),
  reap: (me: string, id: number) => call(me, "Reap", [id]),
  order: (me: string, id: number, sid: number, prompt: string, amount: number) => call(me, "OrderJob", [id, sid, prompt], { send: amount }),
  refund: (me: string, job: number) => call(me, "Refund", [job]),
  rate: (me: string, job: number, stars: number) => call(me, "Rate", [job, stars]),
  publish: (me: string, id: number, title: string, price: number) => call(me, "Publish", [id, title, price]),
  setService: (me: string, id: number, sid: number, price: number, live: boolean) => call(me, "SetService", [id, sid, price, live]),
  list: (me: string, id: number, price: number) => call(me, "List", [id, price]),
  buy: (me: string, id: number, price: number) => call(me, "Buy", [id], { send: price }),
  claim: (me: string, id: number) => call(me, "ClaimEarnings", [id]),
  claimAll: (me: string, ids: number[]) => submit(me, ids.map((id) => ({ func: "ClaimEarnings", args: [id] })), Math.min(CLAIM_GAS * ids.length, 100_000_000)),
  withdraw: (me: string) => call(me, "Withdraw", []),
  setLook: (me: string, id: number, l: { tone: number; eyes: number; hat: number; outfit: number }) => call(me, "SetLook", [id, l.tone, l.eyes, l.hat, l.outfit]),
}
