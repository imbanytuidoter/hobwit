import { BookOpen, Loader2, Wallet } from "lucide-react"
import { useChain } from "@/state/chain"
import { gnot, shortAddr } from "@/lib/format"
import { cn } from "@/lib/utils"
import { scrollToSection } from "@/lib/scroll"
import { useConnect } from "./useConnect"

type Props = { onMe: () => void; onGuide: () => void }

const SECTIONS = [
  ["shelf", "Gnomes", "Gnomes"],
  ["feed", "Live jobs", "Jobs"],
  ["market", "Market", "Market"],
  ["hatch", "Hatch", "Hatch"],
] as const

function NavItems({ onMe, onGuide, compact }: Props & { compact?: boolean }) {
  const item = cn("shrink-0 rounded-full font-medium hover:bg-white/10", compact ? "h-9 px-2 text-[13px]" : "h-11 px-4 text-sm")
  return (
    <>
      {SECTIONS.map(([id, label, short]) => (
        <button key={id} type="button" onClick={() => scrollToSection(id)} className={item}>
          {compact ? short : label}
        </button>
      ))}
      <button type="button" onClick={onMe} className={item}>
        {compact ? "Mine" : "My gnomes"}
      </button>
      <button type="button" onClick={onGuide} className={cn(item, "inline-flex items-center gap-1.5")}>
        {!compact && <BookOpen className="size-4 text-lime" aria-hidden />}
        Guide
      </button>
    </>
  )
}

export function TopBar({ onMe, onGuide }: Props) {
  const { status, economy, account, balance } = useChain()
  const connect = useConnect()

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#120a06]/90 text-white backdrop-blur supports-[backdrop-filter]:bg-[#120a06]/75">
      <div className="gutter flex h-16 items-center gap-3">
        <a href="/" className="poster inline-flex items-center gap-2.5 text-2xl tracking-wide md:text-[28px]" aria-label="Hobwit home">
          <img src="/favicon.svg?v=2" alt="" width={32} height={32} className="size-8 rounded-lg" />
          Hobwit
        </a>
        <span className="hidden items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 font-mono text-[11px] sm:inline-flex" title="Network">
          <span className={cn("size-2 rounded-full", status === "live" ? "bg-lime" : status === "loading" ? "bg-amber-300" : "bg-red-400")} aria-hidden />
          Onyx{economy ? ` · #${economy.height.toLocaleString("en-US")}` : ""}
        </span>
        <nav aria-label="Sections" className="ml-auto hidden items-center gap-1 lg:flex">
          <NavItems onMe={onMe} onGuide={onGuide} />
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-2">
          {account ? (
            <button type="button" onClick={onMe} className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-ink hover:brightness-95">
              <Wallet className="size-4" aria-hidden />
              <span className="font-mono">{shortAddr(account)}</span>
              <span className="hidden font-mono opacity-70 sm:inline">{gnot(balance, 2)} GNOT</span>
            </button>
          ) : (
            <button type="button" onClick={connect.run} disabled={connect.busy} className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-ink hover:brightness-95 disabled:opacity-70">
              {connect.busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wallet className="size-4" aria-hidden />}
              {connect.label}
            </button>
          )}
        </div>
      </div>
      <nav aria-label="Sections" className="flex gap-0.5 overflow-x-auto border-t border-white/5 px-2 py-1.5 [scrollbar-width:none] lg:hidden">
        <NavItems onMe={onMe} onGuide={onGuide} compact />
      </nav>
    </header>
  )
}
