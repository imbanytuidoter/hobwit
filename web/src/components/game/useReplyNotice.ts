import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { readBuyerJobs, readJob } from "@/chain/gno"
import type { Job } from "@/chain/types"
import { useChain } from "@/state/chain"
import { arrived, loadWatched, saveWatched, stillOpen } from "@/lib/replies"

const WATCH_EVENT = "hobwit:watch"
const MAX_WATCHED = 10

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

export function useReplyNotice(onRead: (mind: number) => void) {
  const { version, account, colony } = useChain()
  const watched = useRef<number[]>(loadWatched())
  const names = useRef(new Map<number, string>())
  names.current = new Map(colony.map((m) => [m.id, m.name]))

  useEffect(() => {
    const add = (e: Event) => {
      const id = (e as CustomEvent<number>).detail
      if (!watched.current.includes(id)) watched.current = [id, ...watched.current].slice(0, MAX_WATCHED)
      saveWatched(watched.current)
    }
    window.addEventListener(WATCH_EVENT, add)
    return () => window.removeEventListener(WATCH_EVENT, add)
  }, [])

  useEffect(() => {
    let live = true
    const mine = account ? readBuyerJobs(account, MAX_WATCHED).catch(() => [] as Job[]) : Promise.resolve([] as Job[])
    mine
      .then(async (orders) => {
        const ids = [...new Set([...watched.current, ...stillOpen(orders, MAX_WATCHED)])].slice(0, MAX_WATCHED)
        const jobs = await Promise.all(ids.map((id) => orders.find((o) => o.id === id) ?? readJob(id).catch(() => null)))
        if (!live) return
        const known = jobs.filter((j): j is Job => j !== null)
        for (const j of arrived(ids, known)) {
          const name = names.current.get(j.mind) ?? `Gnome #${j.mind}`
          toast.success(`${name} answered job #${j.id}`, {
            description: "The reply is signed in the TEE and checked by the realm.",
            action: { label: "Read it", onClick: () => onRead(j.mind) },
            duration: 15_000,
          })
          if (document.hidden) flashTitle()
        }
        watched.current = known.filter((j) => j.status === "open").map((j) => j.id)
        saveWatched(watched.current)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [version, account, onRead])
}
