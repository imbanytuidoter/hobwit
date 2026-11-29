import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ThemeProvider } from "@/components/theme"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ChainProvider } from "@/state/chain"
import App from "./App"
import "./index.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <TooltipProvider>
        <ChainProvider>
          <App />
          <Toaster position="bottom-center" richColors />
        </ChainProvider>
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>,
)
