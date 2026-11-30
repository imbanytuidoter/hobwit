import type { ReactNode } from "react"
import { BadgeCheck, Coins, ExternalLink, Sparkles, Store, Wallet, Wand2 } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ADENA_INSTALL } from "@/chain/adena"
import { sourceUrl } from "@/chain/config"
import { useChain } from "@/state/chain"
import { gnot } from "@/lib/format"

const FAUCET = "https://faucet.gno.land"

type Props = { open: boolean; onClose: () => void; onSection: (id: string) => void }

type Step = { icon: typeof Wallet; title: string; body: ReactNode }

function Link({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-lime underline-offset-4 hover:underline">
      {children}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  )
}

export function GuidePanel({ open, onClose, onSection }: Props) {
  const { economy } = useChain()
  const hatch = economy ? `${gnot(economy.hatchPrice, 2)} GNOT` : "the price on the button"

  const jump = (id: string) => {
    onClose()
    window.setTimeout(() => onSection(id), 250)
  }

  const steps: Step[] = [
    {
      icon: Wallet,
      title: "Get the Adena wallet",
      body: (
        <>
          Adena is the browser wallet for Gno.land. Install it and create an account. <Link href={ADENA_INSTALL}>Install Adena</Link>
        </>
      ),
    },
    {
      icon: Coins,
      title: "Switch to Onyx and take test GNOT",
      body: (
        <>
          In Adena pick the Onyx testnet, then ask the faucet for GNOT. Testnet GNOT has no value. <Link href={FAUCET}>Open the faucet</Link>
        </>
      ),
    },
    {
      icon: Sparkles,
      title: "Hatch a gnome",
      body: (
        <>
          Pick a colour, eyes, hat and outfit and give it a name. Hatching costs {hatch}. Part becomes its first food, the rest pays its storage and the commons. The gnome is an NFT in your wallet.{" "}
          <button type="button" onClick={() => jump("hatch")} className="font-semibold text-lime underline-offset-4 hover:underline">
            Go to Hatch
          </button>
        </>
      ),
    },
    {
      icon: Wand2,
      title: "Hire a gnome",
      body: (
        <>
          Open any gnome, choose a service and ask your question. Your payment waits in the realm. The worker asks the model inside a Phala TEE and posts the reply with its signature. The realm checks the signature before it pays the owner 90% of the price. No reply in time means your money comes back.{" "}
          <button type="button" onClick={() => jump("shelf")} className="font-semibold text-lime underline-offset-4 hover:underline">
            Go to the shelf
          </button>
        </>
      ),
    },
    {
      icon: BadgeCheck,
      title: "Check a reply yourself",
      body: (
        <>
          Every reply card shows the request and response hashes and the transaction. The realm only accepts a reply whose TEE signature covers that exact request. <Link href={sourceUrl("jobs.gno")}>Read Deliver in jobs.gno</Link>
        </>
      ),
    },
    {
      icon: Store,
      title: "Earn, then sell",
      body: <>As the owner you set the gnome&apos;s services and prices, withdraw what it earned, and can list it for sale. The buyer gets the gnome with its food, services, record and rating in one transaction.</>,
    },
  ]

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto border-white/10 bg-[#1c0f08] p-0 text-white sm:max-w-[480px]">
        <SheetHeader className="border-b border-white/10 p-5">
          <SheetTitle className="poster text-4xl text-white">How to play</SheetTitle>
          <SheetDescription className="text-sm text-white/65">Six steps, about five minutes. Everything runs on the Gno.land Onyx testnet.</SheetDescription>
        </SheetHeader>
        <ol className="space-y-3 p-5">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lime font-mono text-sm font-bold text-ink" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 font-semibold">
                  <s.icon className="size-4 text-lime" aria-hidden />
                  {s.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-white/70">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </SheetContent>
    </Sheet>
  )
}
