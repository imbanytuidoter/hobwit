import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
const dir = process.env.GNOMCP_RUN_DIR ?? new URL(".run", import.meta.url).pathname
const p = spawn(process.env.GNOMCP_BIN ?? "gnomcp", [], {
  env: { ...process.env, HOME: dir + "/home", GNOMCP_AGENT_KEYS_PATH: dir + "/keys", GNOMCP_AUDIT_PATH: dir + "/audit.log", GNOMCP_SESSIONS_PATH: dir + "/sessions" },
  stdio: ["pipe", "pipe", "pipe"],
})
p.stderr.on("data", (d) => process.stderr.write("[srv] " + d))
const rl = createInterface({ input: p.stdout })
let id = 0
const waiting = new Map()
rl.on("line", (l) => { let m; try { m = JSON.parse(l) } catch { return } if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } })
const rpc = (method, params) => new Promise((res) => { const i = ++id; waiting.set(i, res); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: i, method, params }) + "\n") })
const call = async (name, args) => { const r = await rpc("tools/call", { name, arguments: args }); const t = r.result?.content?.map((c) => c.text).join("\n") ?? JSON.stringify(r.error); console.log(`\n=== ${name} ${JSON.stringify(args)}\n${r.result?.isError ? "ERROR: " : ""}${t}`); return r }
await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "hobwit-proof", version: "1" } })
p.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n")
const steps = JSON.parse(process.argv[2])
for (const [name, args] of steps) await call(name, args)
p.kill()
