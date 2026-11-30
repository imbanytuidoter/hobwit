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
    <ThemeProvider forced="dark">
      <TooltipProvider>
        <ChainProvider>
          <App />
          <Toaster position="top-center" offset={76} mobileOffset={{ top: 120 }} richColors />
        </ChainProvider>
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>,
)
