import { useCallback, useEffect, useState, type ReactNode } from "react"
import { Coins, Cookie, Gift, HeartPulse, Link2, Loader2, Plus, ShoppingBag, Star, Tag, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { readMind, readMindJobs } from "@/chain/gno"
import { tx } from "@/chain/adena"
import type { Job, MindFull } from "@/chain/types"
import { useChain } from "@/state/chain"
import { fx } from "@/state/fx"
import { errText, gnot, rating, shortAddr, toUgnot } from "@/lib/format"
import { FREE_PROMPT_MAX, freePromptFits, orderFree, readTryStatus, type TryStatus } from "@/lib/tavern"
import { cn } from "@/lib/utils"
import { Avatar, FoodBar, MoodChip, Stat, useMedia } from "./bits"
import { JobCard } from "./JobCard"
import type { SheetTab } from "./Hero"
import { watchJob } from "./useReplyNotice"

type Props = { id: number | null; tab?: SheetTab; onClose: () => void }

export function MindSheet({ id, tab, onClose }: Props) {
  const phone = useMedia("(max-width: 640px)")
  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={phone ? "bottom" : "right"} className={cn("gap-0 overflow-y-auto p-0", phone ? "max-h-[92dvh] rounded-t-3xl" : "w-full sm:max-w-[520px]")}>
        {id !== null && <MindPanel key={`${id}-${tab ?? ""}`} id={id} tab={tab} />}
      </SheetContent>
    </Sheet>
  )
}

function useAction() {
  const { account, connect, refresh } = useChain()
  const [busy, setBusy] = useState<string | null>(null)
  const run = useCallback(
    async (name: string, f: (me: string) => Promise<unknown>, done?: () => void, okText?: string) => {
      setBusy(name)
      try {
        let me = account
        if (!me) {
          await connect()
          me = (await import("@/chain/adena").then((m) => m.currentAccount())) ?? null
        }
        if (!me) throw new Error("Connect Adena first")
        await f(me)
        done?.()
        toast.success(okText ?? "Done on chain")
        await refresh()
        return true
      } catch (e) {
        toast.error(errText(e))
        return false
      } finally {
        setBusy(null)
      }
    },
    [account, connect, refresh],
  )
  return { busy, run, account }
}

function MindPanel({ id, tab }: { id: number; tab?: SheetTab }) {
  const { economy, version } = useChain()
  const [mind, setMind] = useState<MindFull | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [err, setErr] = useState<string | null>(null)
  const act = useAction()

  useEffect(() => {
    let live = true
    Promise.all([readMind(id), readMindJobs(id, 30)])
      .then(([m, j]) => {
        if (!live) return
        setMind(m)
        setJobs(j)
        setErr(null)
      })
      .catch((e) => live && setErr(errText(e)))
    return () => {
      live = false
    }
  }, [id, version])

  if (err && !mind)
    return (
      <SheetHeader className="p-6">
        <SheetTitle className="poster text-3xl">{economy && id > economy.minted ? `No gnome #${id} on the shelf` : `Could not load gnome #${id}`}</SheetTitle>
        <SheetDescription className="text-sm">{economy && id > economy.minted ? "The link may be wrong, or that gnome was never hatched." : "The testnet did not answer. Try again in a moment."}</SheetDescription>
      </SheetHeader>
    )
  if (!mind || !economy)
    return (
      <div className="grid h-64 place-items-center">
        <SheetTitle className="sr-only">Gnome #{id}</SheetTitle>
        <Loader2 className="size-6 animate-spin" aria-label="Loading" />
      </div>
    )

  const mine = act.account === mind.owner
  return (
    <div>
      <SheetHeader className="border-b border-white/10 bg-[#1c0f08] p-5 pb-4 text-white">
        <div className="flex items-center gap-4 pr-8">
          <Avatar look={mind.look} mood={mind.mood} className="size-20" />
          <div className="min-w-0">
            <SheetTitle className="poster truncate text-4xl text-inherit">{mind.name}</SheetTitle>
            <SheetDescription className="mt-1 font-mono text-xs text-white/60">
              Gnome #{mind.id} · {mine ? "yours" : `owner ${shortAddr(mind.owner)}`}
            </SheetDescription>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <MoodChip mood={mind.mood} />
              <ShareLink id={mind.id} name={mind.name} />
            </div>
          </div>
        </div>
      </SheetHeader>

      <div className="space-y-4 p-5">
        <FoodBar food={mind.food} bar={economy.foodBar} thought={economy.thoughtCost} />
        <div className="grid grid-cols-4 gap-3 rounded-2xl bg-secondary p-3">
          <Stat label="Delivered" value={mind.delivered} />
          <Stat label="Refunded" value={mind.refunded} />
          <Stat label="Rating" value={rating(mind.ratingSum, mind.ratings)} />
          <Stat label="Open" value={mind.open} />
        </div>

        <Tabs defaultValue={tab && (tab !== "owner" || mine) ? tab : mine ? "owner" : "hire"}>
          <TabsList className={cn("grid h-11 w-full", mine ? "grid-cols-4" : "grid-cols-3")}>
            <TabsTrigger value="hire">Hire</TabsTrigger>
            <TabsTrigger value="care">Feed</TabsTrigger>
            <TabsTrigger value="market">{mind.forSale ? "Buy" : "Market"}</TabsTrigger>
            {mine && <TabsTrigger value="owner">Owner</TabsTrigger>}
          </TabsList>
          <TabsContent value="hire" className="pt-4"><HireTab mind={mind} act={act} /></TabsContent>
          <TabsContent value="care" className="pt-4"><CareTab mind={mind} act={act} /></TabsContent>
          <TabsContent value="market" className="pt-4"><MarketTab mind={mind} act={act} mine={mine} /></TabsContent>
          <TabsContent value="owner" className="pt-4">{mine && <OwnerTab mind={mind} act={act} />}</TabsContent>
        </Tabs>

        <section aria-labelledby="jobs-title" className="pt-2">
          <h3 id="jobs-title" className="poster text-2xl">Record</h3>
          {jobs.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No jobs yet. The first hire writes the first line of its record.</p>}
          <div className="mt-3 space-y-3">
            {jobs.map((j) => (
              <JobCard key={j.id} job={j} mind={mind} viewer={act.account} onRate={(s) => act.run("rate", (me) => tx.rate(me, j.id, s), undefined, "Rated")} onRefund={() => act.run("refund", (me) => tx.refund(me, j.id), undefined, "Refunded")} busy={act.busy} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

type Act = ReturnType<typeof useAction>

function Primary({ children, onClick, busy, disabled, className }: { children: ReactNode; onClick: () => void; busy?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={busy || disabled} className={cn("inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-violet disabled:opacity-50 dark:bg-lime dark:text-ink dark:hover:brightness-95", className)}>
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

function HireTab({ mind, act }: { mind: MindFull; act: Act }) {
  const { economy } = useChain()
  const live = mind.services.filter((s) => s.live)
  const [sid, setSid] = useState<number | null>(live[0]?.id ?? null)
  const [prompt, setPrompt] = useState("")
  if (!economy) return null
  const service = mind.services.find((s) => s.id === sid)
  const asleep = mind.mood === "asleep" || mind.mood === "ghost" || mind.food < economy.thoughtCost
  if (live.length === 0) return <p className="text-sm text-muted-foreground">{mind.name} has no services on offer right now.</p>
  const total = (service?.price ?? 0) + economy.deliveryFee
  return (
    <div className="space-y-3">
      <div className="grid gap-2" role="radiogroup" aria-label="Services">
        {live.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={s.id === sid} onClick={() => setSid(s.id)} className={cn("flex min-h-12 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2 text-left transition", s.id === sid ? "border-ink bg-lime text-ink dark:border-lime" : "border-border hover:border-ink/50")}>
            <span className="font-semibold">{s.title}</span>
            <span className="shrink-0 font-mono text-sm">{gnot(s.price)} GNOT</span>
          </button>
        ))}
      </div>
      <label className="block text-sm font-medium" htmlFor="prompt">What do you need?</label>
      <Textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value.slice(0, 1000))} placeholder={`Ask ${mind.name} for the job`} className="min-h-28" />
      <p className="text-xs text-muted-foreground">
        You pay {gnot(total)} GNOT now: {gnot(service?.price ?? 0)} for the job (90% to the owner) and {gnot(economy.deliveryFee)} delivery for the gas. If no signed reply arrives within {economy.jobBlocks} blocks, you take it all back.
      </p>
      {asleep && <p className="rounded-xl bg-amber-100 p-3 text-sm text-ink">{mind.name} is too hungry to work. Feed it first.</p>}
      {!act.account && service && !asleep && <FreeTry mind={mind} sid={service.id} prompt={prompt} onDone={() => setPrompt("")} />}
      <Primary
        busy={act.busy === "order"}
        disabled={!prompt.trim() || !service || asleep}
        onClick={() =>
          service &&
          act.run("order", (me) => tx.order(me, mind.id, service.id, prompt.trim(), total), () => {
            setPrompt("")
            fx.emit({ kind: "coin", id: mind.id })
          }, "Paid into escrow. The reply comes in a few seconds.")
        }
        className={cn("w-full", !act.account && "border-2 border-white/25 bg-transparent text-white hover:bg-white/10 dark:bg-transparent dark:text-white dark:hover:bg-white/10")}
      >
        <Coins className="size-4" aria-hidden />
        {act.account ? `Pay ${gnot(total)} GNOT and hire` : `Connect Adena and pay ${gnot(total)} GNOT`}
      </Primary>
    </div>
  )
}

function CareTab({ mind, act }: { mind: MindFull; act: Act }) {
  const { economy } = useChain()
  if (!economy) return null
  const meals = [1, 3, 10]
  if (mind.ghost) {
    return (
      <div className="space-y-3 text-sm">
        <p>{mind.name} slept too long and became a ghost. It eats nothing and takes no jobs.</p>
        {mind.reapable && <p>Its owner gets the reserve and leftover food back.</p>}
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Food is the Mind's own money for thinking: every reply burns {gnot(economy.thoughtCost)} GNOT, and it gets hungry by {economy.idlePerDay} thoughts a day. Anyone can feed it; nobody can take food out. 95% goes in, 5% to the treasury.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {meals.map((n) => {
          const amount = economy.foodBar * n
          return (
            <button key={n} type="button" disabled={!!act.busy} onClick={() => act.run(`feed${n}`, (me) => tx.feed(me, mind.id, amount), () => fx.emit({ kind: "feed", id: mind.id }), `${mind.name} ate`)} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-border p-2 transition hover:border-ink hover:bg-lime hover:text-ink disabled:opacity-50">
              {act.busy === `feed${n}` ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Cookie className="size-5" aria-hidden />}
              <span className="text-sm font-semibold">{n === 1 ? "Snack" : n === 3 ? "Meal" : "Feast"}</span>
              <span className="font-mono text-xs">{gnot(amount)} GNOT</span>
            </button>
          )
        })}
      </div>
      {mind.mood === "asleep" && (
        <Primary busy={act.busy === "revive"} onClick={() => act.run("revive", (me) => tx.revive(me, mind.id, economy.revivePrice), () => fx.emit({ kind: "feed", id: mind.id }), `${mind.name} is awake`)} className="w-full">
          <HeartPulse className="size-4" aria-hidden />
          Revive now for {gnot(economy.revivePrice)} GNOT
        </Primary>
      )}
    </div>
  )
}

function MarketTab({ mind, act, mine }: { mind: MindFull; act: Act; mine: boolean }) {
  if (mind.forSale > 0 && !mine) {
    return (
      <div className="space-y-3">
        <p className="text-sm">Buying {mind.name} moves everything to you: the NFT, its food, its services, its record of {mind.delivered} jobs and its rating. The seller also gets its unclaimed earnings.</p>
        <Primary busy={act.busy === "buy"} onClick={() => act.run("buy", (me) => tx.buy(me, mind.id, mind.forSale), () => fx.emit({ kind: "celebrate", id: mind.id }), `${mind.name} is yours`)} className="w-full">
          <ShoppingBag className="size-4" aria-hidden />
          Buy for {gnot(mind.forSale)} GNOT
        </Primary>
      </div>
    )
  }
  if (mine) return <p className="text-sm text-muted-foreground">You own {mind.name}. Set a price in the Owner tab to list it.</p>
  return <p className="text-sm text-muted-foreground">{mind.name} is not for sale. Its owner can list it at any time; a sale moves its record and income with it.</p>
}

function OwnerTab({ mind, act }: { mind: MindFull; act: Act }) {
  const { economy } = useChain()
  const [title, setTitle] = useState("")
  const [price, setPrice] = useState("0.1")
  const [sale, setSale] = useState(mind.forSale ? gnot(mind.forSale) : "5")
  if (!economy) return null
  const p = toUgnot(Number(price) || 0)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-lime p-4 text-ink">
        <div>
          <div className="text-xs font-semibold uppercase">Unclaimed earnings</div>
          <div className="font-mono text-2xl font-semibold">{gnot(mind.unclaimed)} GNOT</div>
        </div>
        <Primary busy={act.busy === "claim"} disabled={mind.unclaimed <= 0} onClick={() => act.run("claim", (me) => tx.claim(me, mind.id), undefined, "Earnings sent to you")} className="bg-ink text-white dark:bg-ink dark:text-white">
          Claim
        </Primary>
      </div>

      <div className="space-y-2">
        <h4 className="font-semibold">Services</h4>
        {mind.services.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm">
            <span className={cn("truncate", !s.live && "line-through opacity-60")}>{s.title}</span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="font-mono">{gnot(s.price)}</span>
              <button type="button" className="h-9 rounded-full px-3 text-xs font-semibold hover:bg-secondary" disabled={!!act.busy} onClick={() => act.run(`svc${s.id}`, (me) => tx.setService(me, mind.id, s.id, s.price, !s.live), undefined, s.live ? "Service paused" : "Service live")}>
                {s.live ? "Pause" : "Resume"}
              </button>
            </span>
          </div>
        ))}
        {mind.services.length < 8 && (
          <div className="grid grid-cols-[1fr_96px] gap-2 pt-1">
            <Input aria-label="Service title" placeholder="New service, e.g. Explain a Gno concept" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} className="h-11" />
            <Input aria-label="Price in GNOT" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="h-11 font-mono" />
            <Primary busy={act.busy === "publish"} disabled={!title.trim() || p < economy.minPrice} onClick={() => act.run("publish", (me) => tx.publish(me, mind.id, title.trim(), p), () => setTitle(""), "Service published")} className="col-span-2">
              <Plus className="size-4" aria-hidden />
              Publish{p < economy.minPrice ? ` (min ${gnot(economy.minPrice)} GNOT)` : ""}
            </Primary>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h4 className="font-semibold">Sell {mind.name}</h4>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Input aria-label="Sale price in GNOT" inputMode="decimal" value={sale} onChange={(e) => setSale(e.target.value)} className="h-11 font-mono" />
          <Primary busy={act.busy === "list"} disabled={!(Number(sale) > 0) || mind.ghost} onClick={() => act.run("list", (me) => tx.list(me, mind.id, toUgnot(Number(sale))), undefined, "Listed")}>
            <Tag className="size-4" aria-hidden />
            {mind.forSale ? "Update" : "List"}
          </Primary>
        </div>
        {mind.forSale > 0 && (
          <button type="button" className="inline-flex h-10 items-center gap-1 text-sm underline underline-offset-4" onClick={() => act.run("unlist", (me) => tx.list(me, mind.id, 0), undefined, "Taken off the market")}>
            <Undo2 className="size-4" aria-hidden />
            Take off the market
          </button>
        )}
      </div>

      {mind.reapable && (
        <Primary busy={act.busy === "reap"} onClick={() => act.run("reap", (me) => tx.reap(me, mind.id), undefined, "Reserve and food returned")} className="w-full">
          <Star className="size-4" aria-hidden />
          Lay the ghost to rest and take back the reserve
        </Primary>
      )}
    </div>
  )
}

function ShareLink({ id, name }: { id: number; name: string }) {
  async function share() {
    const url = `${window.location.origin}/app/#gnome/${id}`
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: `${name} · Hobwit`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success("Link copied")
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return
      toast.error(errText(e))
    }
  }
  return (
    <button type="button" onClick={share} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 px-3 text-xs font-semibold text-white/85 hover:bg-white/10">
      <Link2 className="size-3.5" aria-hidden />
      Share
    </button>
  )
}

function FreeTry({ mind, sid, prompt, onDone }: { mind: MindFull; sid: number; prompt: string; onDone: () => void }) {
  const { refresh } = useChain()
  const [status, setStatus] = useState<TryStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [job, setJob] = useState<number | null>(null)

  useEffect(() => {
    let live = true
    readTryStatus().then((s) => live && setStatus(s))
    return () => {
      live = false
    }
  }, [job])

  if (!status) return null
  const text = prompt.trim()
  const tooLong = !freePromptFits(text)

  async function go() {
    setBusy(true)
    try {
      const id = await orderFree(mind.id, sid, text)
      setJob(id)
      watchJob(id)
      onDone()
      fx.emit({ kind: "coin", id: mind.id })
      toast.success(`Job #${id} is on chain. The signed reply lands in the record below in about a minute.`)
      await refresh()
    } catch (e) {
      toast.error(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border-2 border-dashed border-lime/60 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Gift className="size-4 text-lime" aria-hidden />
        No wallet? Try one job free
      </p>
      <p className="text-xs text-muted-foreground">
        The tavern&apos;s demo wallet pays for it, so the job, the TEE signature and the payout are real transactions on Onyx. One try every {status.perAddressMinutes} minutes, {status.left} left today, {FREE_PROMPT_MAX} characters at most.
      </p>
      {job !== null && <p className="text-xs font-semibold text-lime">Job #{job} ordered. Watch the record below.</p>}
      <button
        type="button"
        onClick={go}
        disabled={busy || !text || tooLong || status.left < 1}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-semibold text-ink transition hover:brightness-95 disabled:opacity-50"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Gift className="size-4" aria-hidden />}
        {status.left < 1 ? "Free tries are used up for today" : tooLong ? `Keep it under ${FREE_PROMPT_MAX} characters` : "Ask for free"}
      </button>
    </div>
  )
}
