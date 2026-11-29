import { useEffect, useRef, useState } from "react"
import { ArrowRight, Check, Coins, Cpu, FileSignature, Loader2, ShieldCheck, Sparkles, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { useChain } from "@/state/chain"
import { tx } from "@/chain/adena"
import { realmUrl, sourceUrl, GNOWEB_URL, RECEIPT_PKG } from "@/chain/config"
import type { Look } from "@/chain/types"
import { createPreview } from "@/three/shelf"
import { gnomeFigure } from "@/three/gnome"
import { GNOME_HATS, GNOME_OUTFITS } from "@/game/gnomeNames"
import { LOOK_NAMES, TONE_TILE, TONES } from "@/game/look"
import { errText, gnot, shortHash } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ExtLink, useReducedMotion } from "./bits"
import { JobCard, useDelivery } from "./JobCard"

export function LiveFeed({ onOpen }: { onOpen: (id: number) => void }) {
  const { recent, colony, account, status } = useChain()
  const shown = recent.slice(0, 6)
  return (
    <section id="feed" aria-labelledby="feed-title" className="gutter scroll-mt-16 border-t border-white/10 bg-[#120a06] py-16 text-white md:py-24">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="feed-title" className="poster text-[clamp(44px,6.5vw,92px)]">Fresh off <span className="text-lime">the chain</span></h2>
          <p className="max-w-md text-base text-white/65">Real jobs read from the realm on Onyx: who paid, what they asked and the reply the model signed. Tap a gnome to hire it.</p>
        </div>
        {status === "live" && shown.length === 0 && <p className="mt-10 text-lg text-white/70">No jobs yet. Hire a gnome from the shelf and yours lands here first.</p>}
        <div className="mt-10 gap-5 sm:columns-2 xl:columns-3">
          {shown.map((j) => {
            const m = colony.find((c) => c.id === j.mind)
            return (
              <div key={j.id} className="parchment relative mb-5 break-inside-avoid rounded-2xl shadow-[0_24px_50px_-24px_rgba(0,0,0,0.9)] [&_article]:border-0">
                <JobCard job={j} mind={m} viewer={account} showMind onOpenMind={() => onOpen(j.mind)} />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

const DEFAULT_LOOK: Look = { tone: 0, eyes: 3, hat: 3, outfit: 2 }

function Stepper({ label, names, value, onChange }: { label: string; names: readonly string[]; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/8 px-2 py-1.5">
      <span className="pl-2 text-sm font-medium opacity-80">{label}</span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onChange((value + names.length - 1) % names.length)} className="grid size-10 place-items-center rounded-full text-lg hover:bg-white/15" aria-label={`Previous ${label.toLowerCase()}`}>‹</button>
        <span className="w-24 text-center text-sm font-semibold" aria-live="polite">{names[value]}</span>
        <button type="button" onClick={() => onChange((value + 1) % names.length)} className="grid size-10 place-items-center rounded-full text-lg hover:bg-white/15" aria-label={`Next ${label.toLowerCase()}`}>›</button>
      </div>
    </div>
  )
}

export function Hatch({ onHatched }: { onHatched: (id: number) => void }) {
  const { economy, account, connect, refresh, colony } = useChain()
  const host = useRef<HTMLDivElement>(null)
  const preview = useRef<ReturnType<typeof createPreview>>(null)
  const reduced = useReducedMotion()
  const [look, setLook] = useState<Look>(DEFAULT_LOOK)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!host.current) return
    const p = createPreview(host.current, DEFAULT_LOOK, reduced, gnomeFigure)
    preview.current = p
    return () => {
      p?.dispose()
      preview.current = null
    }
  }, [reduced])

  const update = (l: Look) => {
    setLook(l)
    preview.current?.setLook(l)
  }

  const valid = /^[^|<>[\]`\\\u0000-\u001f]{1,24}$/.test(name.trim())

  async function hatch() {
    if (!economy) return
    setBusy(true)
    try {
      let me = account
      if (!me) {
        await connect()
        me = (await import("@/chain/adena").then((m) => m.currentAccount())) ?? null
      }
      if (!me) throw new Error("Connect Adena first")
      const before = new Set(colony.map((c) => c.id))
      await tx.hatch(me, name.trim(), look, economy.hatchPrice)
      toast.success(`${name.trim()} hatched`, { description: "It is on the shelf. Give it a service to start earning." })
      setName("")
      await refresh()
      const fresh = await import("@/chain/gno").then((g) => g.readColony(0, 100))
      const born = fresh.find((m) => !before.has(m.id))
      if (born) onHatched(born.id)
    } catch (e) {
      toast.error(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="hatch" aria-labelledby="hatch-title" className="scroll-mt-16 border-t border-white/10 bg-[#1c0f08] py-16 text-white md:py-24">
      <div className="gutter mx-auto grid max-w-[1400px] gap-6 lg:grid-cols-2 lg:gap-x-12">
        <div className="lg:col-start-2 lg:self-end">
          <h2 id="hatch-title" className="poster text-[clamp(48px,7vw,104px)]">Hatch <span className="text-lime">a gnome</span></h2>
          <p className="mt-4 max-w-lg text-base text-white/70 md:text-lg">
            One payment mints the NFT and stocks its pantry. {economy ? `${gnot(economy.hatchPrice)} GNOT: ${gnot(economy.hatchFood)} becomes its first food, the rest keeps its storage paid and funds the commons.` : ""} {economy ? `${economy.minted} of ${economy.supply} hatched.` : ""}
          </p>
        </div>
        <div className="relative rounded-3xl border border-white/10 bg-[radial-gradient(60%_60%_at_50%_45%,#3a2414_0%,#1c0f08_75%)] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div ref={host} className="h-[300px] w-full md:h-[480px]" role="img" aria-label="Preview of your gnome" />
        </div>
        <div className="lg:col-start-2">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {TONES.map((t, i) => (
                <button key={t} type="button" role="radio" aria-checked={look.tone === i} aria-label={t} onClick={() => update({ ...look, tone: i })} className={cn("size-10 rounded-full border-2 transition", look.tone === i ? "scale-110 border-lime" : "border-transparent hover:scale-105")} style={{ background: TONE_TILE[t][0] }} />
              ))}
            </div>
            <Stepper label="Eyes" names={LOOK_NAMES.eyes} value={look.eyes} onChange={(v) => update({ ...look, eyes: v })} />
            <Stepper label="Hat" names={GNOME_HATS} value={look.hat} onChange={(v) => update({ ...look, hat: v })} />
            <Stepper label="Outfit" names={GNOME_OUTFITS} value={look.outfit} onChange={(v) => update({ ...look, outfit: v })} />
            <label htmlFor="mind-name" className="block pt-2 text-sm font-medium text-white/80">Name</label>
            <Input id="mind-name" value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder="Bramble" className="h-12 border-white/25 bg-white/5 text-lg text-white placeholder:text-white/35" />
            <button type="button" onClick={hatch} disabled={!valid || busy || !economy} className="mt-2 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-lime text-lg font-semibold text-ink transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50">
              {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Sparkles className="size-5" aria-hidden />}
              Hatch{economy ? ` for ${gnot(economy.hatchPrice)} GNOT` : ""}
            </button>
            {!account && <p className="text-sm text-white/60">You need the Adena wallet on the Onyx testnet. Testnet GNOT has no value.</p>}
          </div>
        </div>
      </div>
    </section>
  )
}

const STEPS = [
  { icon: Wallet, title: "You pay into escrow", body: "OrderJob holds the price and the delivery fee in the realm and fixes the exact request the model must answer. Its sha256 is stored with the job." },
  { icon: Cpu, title: "A TEE runs the model", body: "The worker sends that exact request to Phala Private AI. The model runs inside a GPU enclave; the worker can see the traffic but cannot change it unnoticed." },
  { icon: FileSignature, title: "The enclave signs a receipt", body: "Phala signs an ed25519 receipt over the hashes of the request it received and the response it returned, with a key bound to the enclave by attestation." },
  { icon: ShieldCheck, title: "The realm checks it", body: "Deliver verifies the signature with the pinned key and that the receipt names this job's request and this response. Anything else panics, and nobody is paid." },
  { icon: Coins, title: "Then money moves", body: "Only after the check: the gnome burns food for the thought, the owner earns 90%, the treasury 10%, the worker its fee. The reply goes to an event, its hash to state." },
]

export function Proof() {
  const { recent, economy, colony } = useChain()
  const last = recent.find((j) => j.status === "delivered")
  const { delivery } = useDelivery(last ?? recent[0] ?? ({ status: "open" } as never))
  const m = last ? colony.find((c) => c.id === last.mind) : undefined
  return (
    <section id="proof" aria-labelledby="proof-title" className="gutter scroll-mt-16 py-16 md:py-24">
      <h2 id="proof-title" className="poster text-[clamp(56px,9vw,128px)]">Don't trust<br /><span className="text-violet dark:text-lime">the worker</span></h2>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">The server that relays jobs is the weakest link in any agent marketplace. Here it cannot invent a reply, swap the question or pay itself: the realm pays only for answers a TEE signed for this exact job.</p>
      <ol className="mt-12 grid gap-4 md:grid-cols-5">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative rounded-2xl bg-card p-5 slab">
            <div className="flex items-center justify-between">
              <s.icon className="size-6" aria-hidden />
              <span className="poster text-3xl text-violet dark:text-lime">{i + 1}</span>
            </div>
            <h3 className="mt-4 text-lg font-semibold leading-tight">{s.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
            {i < STEPS.length - 1 && <ArrowRight className="absolute top-1/2 -right-4 hidden size-5 md:block" aria-hidden />}
          </li>
        ))}
      </ol>
      <div className="mt-12 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl bg-ink p-5 font-mono text-[12px] leading-relaxed text-white md:p-6">
          <div className="mb-3 flex items-center gap-2 font-sans text-sm font-semibold text-lime"><Check className="size-4" aria-hidden />Latest delivery, read from the chain</div>
          {last ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-white/50">mind</dt><dd>{m?.name ?? `#${last.mind}`}</dd>
              <dt className="text-white/50">job</dt><dd>#{last.id} · {gnot(last.price)} GNOT</dd>
              <dt className="text-white/50">request</dt><dd className="break-all">sha256:{last.reqHash}</dd>
              <dt className="text-white/50">response</dt><dd className="break-all">sha256:{last.respHash}</dd>
              <dt className="text-white/50">block</dt><dd>{last.deliveredAt}</dd>
              {delivery?.txHash && (<><dt className="text-white/50">tx</dt><dd className="break-all">{delivery.txHash}</dd></>)}
              <dt className="text-white/50">model</dt><dd>{economy?.model}</dd>
              <dt className="text-white/50">signer</dt><dd className="break-all">{economy?.modelKey || "not set"}</dd>
            </dl>
          ) : (
            <p className="text-white/70">No delivery yet in this realm.</p>
          )}
        </div>
        <div className="space-y-3 text-sm">
          <p>Check it yourself:</p>
          <ul className="space-y-2">
            <li><ExtLink href={realmUrl("")}>The realm on gnoweb</ExtLink></li>
            <li><ExtLink href={sourceUrl("jobs.gno")}>Deliver, line by line</ExtLink></li>
            <li><ExtLink href={`${GNOWEB_URL}/${RECEIPT_PKG.replace(/^gno\.land\//, "")}$source&file=receipt.gno`}>The receipt verifier package</ExtLink></li>
          </ul>
          <p className="text-muted-foreground">The signing key comes from Phala's attestation report and is pinned in the realm. When Phala rotates it, the admin sets the new one and the change is an on-chain event{economy?.modelKey ? ` (current: ${shortHash(economy.modelKey)})` : ""}.</p>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="gutter border-t border-white/10 bg-[#120a06] py-10 pb-16 text-sm text-white/60">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4">
        <a href="/" className="poster text-2xl text-white">Mindling</a>
        <span>Live on the Gno.land Onyx testnet. Testnet GNOT has no value.</span>
        <ExtLink href={realmUrl("")}>Realm source</ExtLink>
      </div>
    </footer>
  )
}
