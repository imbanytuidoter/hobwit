import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ChainProvider } from "@/state/chain"
import Landing from "./Landing"
import "../index.css"

document.documentElement.classList.add("dark")

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ChainProvider>
      <Landing />
    </ChainProvider>
  </StrictMode>,
)
