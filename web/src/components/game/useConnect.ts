import { useState } from "react"
import { toast } from "sonner"
import { useChain } from "@/state/chain"
import { ADENA_INSTALL } from "@/chain/adena"
import { errText } from "@/lib/format"

export function useConnect() {
  const { adena, connect } = useChain()
  const [busy, setBusy] = useState(false)

  async function run() {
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

  return { busy, run, label: adena ? "Connect Adena" : "Get Adena" }
}
