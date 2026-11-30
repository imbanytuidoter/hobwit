import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { useChain } from "@/state/chain"
import { soldGnomes } from "@/lib/owner"

export function useSoldNotice(onHatch: () => void) {
  const { colony, account } = useChain()
  const owned = useRef<{ account: string; ids: number[] } | null>(null)

  useEffect(() => {
    if (!account || colony.length === 0) return
    const prev = owned.current
    if (prev && prev.account === account) {
      for (const m of soldGnomes(prev.ids, colony, account)) {
        toast.success(`${m.name} found a new owner`, {
          description: "The sale price and everything it had earned for you were sent to your wallet.",
          action: { label: "Hatch another", onClick: onHatch },
          duration: 12_000,
        })
      }
    }
    owned.current = { account, ids: colony.filter((m) => m.owner === account).map((m) => m.id) }
  }, [colony, account, onHatch])
}
