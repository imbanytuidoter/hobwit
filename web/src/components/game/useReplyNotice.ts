import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { readBuyerJobs, readJob } from "@/chain/gno"
import type { Job } from "@/chain/types"
import { useChain } from "@/state/chain"
import { arrived, loadWatched, saveWatched, stillOpen } from "@/lib/replies"

const WATCH_EVENT = "hobwit:watch"
const MAX_WATCHED = 10
const HIDDEN_POLL_MS = 15_000

export function watchJob(id: number): void {
  window.dispatchEvent(new CustomEvent<number>(WATCH_EVENT, { detail: id }))
}

const FLAG = "(1) Reply arrived · "

function flashTitle(): void {
  const base = document.title.replace(FLAG, "")
  document.title = FLAG + base
  const back = () => {
    if (document.hidden) return
    document.title = base
    document.removeEventListener("visibilitychange", back)
  }
  document.addEventListener("visibilitychange", back)
}

function announce(j: Job, name: string, onRead: (mind: number) => void): void {
  toast.success(`${name} answered job #${j.id}`, {
    description: "The reply is signed in the TEE and checked by the realm.",
    action: { label: "Read it", onClick: () => onRead(j.mind) },
    duration: 15_000,
  })
  if (document.hidden) flashTitle()
}

export function useReplyNotice(onRead: (mind: number) => void) {
  const { version, account, colony } = useChain()
  const watched = useRef<number[] | null>(null)
  if (watched.current === null) watched.current = loadWatched()
  const wallet = useRef<{ account: string; open: number[] } | null>(null)
  const names = useRef(new Map<number, string>())
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => {
      const waiting = (watched.current?.length ?? 0) + (wallet.current?.open.length ?? 0)
      if (document.hidden && waiting > 0) setTick((n) => n + 1)
    }, HIDDEN_POLL_MS)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    names.current = new Map(colony.map((m) => [m.id, m.name]))
  }, [colony])

  useEffect(() => {
    const add = (e: Event) => {
      const id = (e as CustomEvent<number>).detail
      const list = watched.current ?? []
      if (!list.includes(id)) watched.current = [id, ...list].slice(0, MAX_WATCHED)
      saveWatched(watched.current ?? [])
    }
    window.addEventListener(WATCH_EVENT, add)
    return () => window.removeEventListener(WATCH_EVENT, add)
  }, [])

  useEffect(() => {
    let live = true
    const name = (j: Job) => names.current.get(j.mind) ?? `Gnome #${j.mind}`
    const free = [...(watched.current ?? [])]
    Promise.all(free.map((id) => readJob(id).catch(() => null)))
      .then((jobs) => {
        if (!live) return
        const known = jobs.filter((j): j is Job => j !== null)
        for (const j of arrived(free, known)) announce(j, name(j), onRead)
        const closed = new Set(known.filter((j) => j.status !== "open").map((j) => j.id))
        watched.current = (watched.current ?? []).filter((id) => !closed.has(id))
        saveWatched(watched.current)
      })
      .catch(() => {})
    if (account) {
      readBuyerJobs(account, MAX_WATCHED)
        .then((orders) => {
          if (!live) return
          const prev = wallet.current?.account === account ? wallet.current.open : null
          if (prev) for (const j of arrived(prev, orders)) if (!free.includes(j.id)) announce(j, name(j), onRead)
          wallet.current = { account, open: stillOpen(orders, MAX_WATCHED) }
        })
        .catch(() => {})
    }
    return () => {
      live = false
    }
  }, [version, tick, account, onRead])
}
