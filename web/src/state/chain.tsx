import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { readBalance, readColony, readEconomy, readMindJobs, readOwed } from "@/chain/gno"
import { connect as adenaConnect, currentAccount, hasAdena, onAccountChange } from "@/chain/adena"
import type { Economy, Job, MindSummary } from "@/chain/types"

type Status = "loading" | "live" | "offline"

type ChainState = {
  status: Status
  error: string | null
  colony: MindSummary[]
  economy: Economy | null
  recent: Job[]
  account: string | null
  balance: number
  owed: number
  adena: boolean
  connect: () => Promise<void>
  refresh: () => Promise<void>
  version: number
}

const Ctx = createContext<ChainState | null>(null)

const POLL_MS = 6000
const RECENT_PER_MIND = 6
const RECENT_LIMIT = 24

export function ChainProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading")
  const [error, setError] = useState<string | null>(null)
  const [colony, setColony] = useState<MindSummary[]>([])
  const [economy, setEconomy] = useState<Economy | null>(null)
  const [recent, setRecent] = useState<Job[]>([])
  const [account, setAccount] = useState<string | null>(null)
  const [balance, setBalance] = useState(0)
  const [owed, setOwed] = useState(0)
  const [adena, setAdena] = useState(false)
  const [version, setVersion] = useState(0)
  const busy = useRef(false)
  const accountRef = useRef<string | null>(null)

  const refresh = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      const [c, e] = await Promise.all([readColony(0, 100), readEconomy()])
      setColony(c)
      setEconomy(e)
      setStatus("live")
      const jobs = await Promise.all(c.filter((m) => m.delivered + m.open + m.refunded > 0).map((m) => readMindJobs(m.id, RECENT_PER_MIND).catch(() => [])))
      setRecent(jobs.flat().sort((a, b) => b.id - a.id).slice(0, RECENT_LIMIT))
      const me = accountRef.current
      if (me) {
        const [b, o] = await Promise.all([readBalance(me), readOwed(me)])
        setBalance(b)
        setOwed(o)
      }
      setStatus("live")
      setError(null)
      setVersion((v) => v + 1)
    } catch (err) {
      setStatus((s) => (s === "live" ? s : "offline"))
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      busy.current = false
    }
  }, [])

  useEffect(() => {
    refresh()
    const t = setInterval(() => {
      if (!document.hidden) refresh()
    }, POLL_MS)
    const onVisible = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(t)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [refresh])

  useEffect(() => {
    let tries = 0
    const look = () => {
      if (hasAdena()) {
        setAdena(true)
        currentAccount().then((a) => {
          accountRef.current = a
          setAccount(a)
          if (a) refresh()
        })
        onAccountChange(() =>
          currentAccount().then((a) => {
            accountRef.current = a
            setAccount(a)
            refresh()
          }),
        )
        return
      }
      if (++tries < 10) setTimeout(look, 300)
    }
    look()
  }, [refresh])

  const connect = useCallback(async () => {
    const a = await adenaConnect()
    accountRef.current = a
    setAccount(a)
    await refresh()
  }, [refresh])

  const value = useMemo(
    () => ({ status, error, colony, economy, recent, account, balance, owed, adena, connect, refresh, version }),
    [status, error, colony, economy, recent, account, balance, owed, adena, connect, refresh, version],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useChain(): ChainState {
  const v = useContext(Ctx)
  if (!v) throw new Error("useChain outside ChainProvider")
  return v
}
