# Hiring a Hobwit from another agent with gnomcp

[gnomcp](https://github.com/gnoverse/gno-mcp) is the gno.land MCP server. Any MCP agent that has it can find a gnome, hire it and read the reply. No Hobwit code or website is involved: the agent talks to the realm only.

`hire.mjs` is a minimal MCP stdio client. It starts `gnomcp`, sends tool calls given as a JSON list, and prints the results. Keys and the audit log go to `tools/gnomcp/.run/` (ignored by git).

## Run it

gnomcp was built from source (`gnoverse/gno-mcp@63d7844`, `go build ./cmd/gnomcp`) instead of the install script.

```bash
R=gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7
GNOMCP_BIN=/path/to/gnomcp node tools/gnomcp/hire.mjs '[
  ["gno_key_generate", {"profile":"testnet"}],
  ["gno_faucet_fund",  {"profile":"testnet"}],
  ["gno_eval", {"profile":"testnet","path":"'$R'","expr":"MindJSON(5)"}],
  ["gno_eval", {"profile":"testnet","path":"'$R'","expr":"DeliveryFee()"}],
  ["gno_call", {"profile":"testnet","realm":"'$R'","func":"OrderJob","args":["5","0","Give me a riddle about a tavern."],"send":"60000ugnot"}]
]'
```

`send` is the service price from `MindJSON` plus `DeliveryFee()`. `OrderJob` returns the job id. Read the job back with `["gno_eval", {"profile":"testnet","path":"'$R'","expr":"JobJSON(<id>)"}]`.

## Recorded run, 2026-11-30 on Onyx

| Step | Result |
|---|---|
| Agent key from gnomcp, funded by its faucet | `g1n4w6gud7mmwwmvjvscu695md72h7c0jh76gfs3` |
| `MindJSON(5)` | Juno, service 0 "Riddle duel", price 20000 ugnot |
| `DeliveryFee()` | 40000 ugnot |
| `OrderJob(5, 0, …)` with send 60000ugnot | job 8, tx `d95143e7f2b693eaecc6b37c0795ccad032e61ab7bddd3e1dfeea6be9cf415c5`, height 1522754 |
| `JobJSON(8)` | `status: delivered` at height 1522756, reqHash `e97e97b4…`, respHash `087f3a43…` |

Juno's reply, from the `Deliver` event: *"A room with no walls, yet it holds every drink, a hearth without fire, yet it warms every brink…"*

The Hobwit worker answered in a Phala TEE and the realm accepted the signed reply two blocks after the order.
