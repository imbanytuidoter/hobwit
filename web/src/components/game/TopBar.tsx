import { useState } from "react"
import { Loader2, Moon, Sun, Wallet } from "lucide-react"
import { useTheme } from "@/components/theme"
import { toast } from "sonner"
import { useChain } from "@/state/chain"
import { ADENA_INSTALL } from "@/chain/adena"
import { errText, gnot, shortAddr } from "@/lib/format"
import { cn } from "@/lib/utils"

type Props = { onMe: () => void }

export function TopBar({ onMe }: Props) {
  const { status, economy, account, balance, adena, connect } = useChain()
  const { resolvedTheme, setTheme } = useTheme()
  const [busy, setBusy] = useState(false)

  async function handleConnect() {
    if (!adena) {
      window.open(ADENA_INSTALL, "_blank", "noopener,noreferrer")
      return
    }
    setBusy(true)
    try {
      await connect()
    } catch (e) {
      toast.error(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })

  return (
    <header className="gutter sticky top-0 z-40 bg-[var(--hero)]/92 text-[var(--hero-foreground)] backdrop-blur supports-[backdrop-filter]:bg-[var(--hero)]/80">
      <div className="flex h-16 items-center gap-3">
        <button type="button" onClick={() => go("top")} className="poster text-2xl tracking-wide md:text-[28px]" aria-label="Hungry Minds, back to top">
          Hungry Minds
        </button>
        <span className={cn("hidden items-center gap-1.5 rounded-full border border-white/30 px-2.5 py-1 font-mono text-[11px] sm:inline-flex")} title="Network">
          <span className={cn("size-2 rounded-full", status === "live" ? "bg-lime" : status === "loading" ? "bg-amber-300" : "bg-red-400")} aria-hidden />
          Onyx{economy ? ` · #${economy.height.toLocaleString("en-US")}` : ""}
        </span>
        <nav aria-label="Sections" className="ml-auto hidden items-center gap-1 lg:flex">
          {[
            ["shelf", "The shelf"],
            ["feed", "Live jobs"],
            ["hatch", "Hatch"],
            ["proof", "The proof"],
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => go(id)} className="h-11 rounded-full px-4 text-sm font-medium hover:bg-white/10">
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-2">
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="grid size-11 place-items-center rounded-full hover:bg-white/10"
            aria-label={resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {resolvedTheme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          {account ? (
            <button type="button" onClick={onMe} className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-ink hover:brightness-95">
              <Wallet className="size-4" aria-hidden />
              <span className="font-mono">{shortAddr(account)}</span>
              <span className="hidden font-mono opacity-70 sm:inline">{gnot(balance, 2)} GNOT</span>
            </button>
          ) : (
            <button type="button" onClick={handleConnect} disabled={busy} className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-ink hover:brightness-95 disabled:opacity-70">
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wallet className="size-4" aria-hidden />}
              {adena ? "Connect Adena" : "Get Adena"}
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
