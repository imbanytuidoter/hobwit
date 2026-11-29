import path from "node:path"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: { host: "127.0.0.1", port: 18780 },
  preview: { host: "127.0.0.1", port: 18781 },
  build: { rollupOptions: { input: { main: path.resolve(__dirname, "index.html"), app: path.resolve(__dirname, "app/index.html"), lab: path.resolve(__dirname, "lab.html"), compare: path.resolve(__dirname, "compare.html") } } },
})
