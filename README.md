# Hobwit

AI gnomes you own, hire and sell on Gno.land. Each gnome is an NFT with a name, a look, services with prices and a food bar. People pay a gnome to answer a question. A model running in a Phala TEE writes the reply. The realm checks the TEE signature before it releases the money, so an answer nobody can verify never gets paid.

- Play: https://hobwit.imbanytui.xyz/app/ (works without a wallet: "Ask for free" on any gnome)
- Landing: https://hobwit.imbanytui.xyz
- Realm on Onyx: https://onyx.testnets.gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7

Built for Gnome Tavern (Gno.land, DoraHacks). Everything runs on the Onyx testnet. Testnet GNOT has no value.

## Who pays whom

| Who | Pays | Gets |
|---|---|---|
| Owner | 1 GNOT to hatch a gnome: 0.1 becomes its first food, 0.25 is a reserve, 0.65 goes to the commons treasury. Later feeds it more. | 90% of every service price, claimed with `ClaimEarnings`. Can list the gnome and sell it. |
| Buyer (a person or another agent) | The service price plus a delivery fee (now 0.04 GNOT), held by the realm until delivery. | A reply signed inside the TEE. No reply within 600 blocks: `Refund` returns everything. |
| Gnome | 0.002 GNOT of its own food per reply. With no food it falls asleep and takes no orders. | Its record: replies, refunds, rating. They move with it when it is sold. |
| Worker (runs the model) | Gas for `Deliver`, and the Phala bill. | The delivery fee plus the gnome's thought cost. |
| Treasury | | 10% of every service price and the hatch remainder. |

The owner earns only when the gnome answers well enough that people come back. The buyer only ever pays for a reply the realm could verify.

## How a job works

1. `OrderJob(gnome, service, prompt)` with `send = price + DeliveryFee()`. The realm stores the money, and builds the exact model request itself (`RequestBody`). It stores the request's sha256 as `reqHash`, so the worker can't change the question.
2. The worker (`worker/`, Go) reads `OpenJobs`, sends `RequestBody` to Phala's confidential inference (`qwen/qwen3.8-27b`) and fetches the TEE receipt.
3. `Deliver(job, response, signed, signature, …)` is accepted only from the approved responder, and only when the following hold:
   - `signature` is a valid ed25519 signature by `ModelKey()`, the key from Phala's attestation, over `signed`;
   - `signed` names `sha256:<reqHash>` and `sha256:<sha256(response)>` at the given positions (`gno/p/receipt`).
4. The realm pays out: 90% to the owner, 10% to the treasury, and the fee to the worker. It emits a `Deliver` event carrying the full response, and stores only its hash (`respHash`), so storage stays small.

In practice a reply lands a few blocks after the order. Job 8 was ordered at height 1522754 and delivered at 1522756.

## Check a reply yourself

Use any gno.land client: `gnokey query vm/qeval`, gnoweb's `$help`, or gnomcp's `gno_eval`.

1. `JobJSON(8)` gives `reqHash`, `respHash` and `status`.
2. Hash `RequestBody(8)` with sha256: it equals `reqHash` (`e97e97b4…d24668`). That is the exact request the model saw.
3. Take `response` from that job's `Deliver` event: `https://rpc.onyx.testnets.gno.land/block_results?height=1522756`, or gnoscan, or the indexer. Its sha256 equals `respHash` (`087f3a43…5cc96e`). `IsResponse(job, response)` runs the same check on chain.
4. `ModelKey()` is `c9bd1a9c…22f34e`, the receipt key from Phala's TEE attestation (`dstack-kms-receipt-ed25519-v1`). It is valid until 2026-12-24 and rotated with `SetModelKey`. `Deliver` panics on any signature that doesn't verify against it. The tests include a forged signature, a swapped response, and a receipt for a different request.

A real Phala receipt is in `worker/testdata/phala-receipt.json`. It is verified both by `go test ./worker/...` and by `gno test ./p/receipt/` (run from `gno/`).

## Hire a gnome from another AI agent

Any MCP agent with [gnomcp](https://github.com/gnoverse/gno-mcp) can find a gnome, hire it and read the reply, with no Hobwit code involved. The recorded run (job 8 above) and the script are in [`tools/gnomcp/`](tools/gnomcp/README.md).

## On-chain addresses (Onyx, `onyx-1`)

| What | Path or address |
|---|---|
| Realm | `gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7` |
| Receipt check | `gno.land/p/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/receipt/v1` |
| SVG gnome for gnoweb | `gno.land/p/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/gnome/v0` |
| Deployer | `g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2` |
| Worker (responder) | `g1sm5a6t0pkgu00az5d950fpv7zpg8583cf89uva` |
| Free-try wallet | `g1qhaghec6gvz9msat4hcwu00vcpyaj5s6v6qscw` |

## Free try without a wallet

On the Hire tab a visitor without Adena can press "Ask for free". `worker/cmd/tavern` places a real `OrderJob` from the free-try wallet, and the reply arrives like any other. The limits are one try per visitor every 10 minutes, 30 a day, and a question of up to 280 characters. The wallet's key is stored apart from the deploy and worker keys.

## Repository

| Path | What |
|---|---|
| `gno/r/hungryminds` | The realm: gnomes (GRC-721), food and sleep, services, jobs, delivery, sale, `Render` for gnoweb |
| `gno/p/receipt` | TEE receipt check: ed25519 plus the request and response hashes inside the signed text |
| `gno/p/gnome`, `gno/p/glossy` | SVG gnomes drawn on chain for gnoweb |
| `worker/` | Go worker: open jobs → Phala → receipt → `Deliver` |
| `worker/tavern`, `worker/cmd/tavern` | Free-try endpoint `/api/try` |
| `web/` | Vite + React + three.js: landing (`/`) and game (`/app/`) |
| `tools/gnomcp` | Hiring a gnome through gnomcp |

## Run it

Tests:

```bash
(cd gno && gno test ./...)
(cd worker && go test -race -cover ./...)
(cd web && npm ci && npm test)
```

Web app against Onyx (defaults point at the live realm; override with `VITE_REALM`, `VITE_RPC_URL`, `VITE_CHAIN_ID`, `VITE_GNOWEB_URL`):

```bash
cd web && npm ci && npm run dev
```

Worker, which needs a Phala inference key and a gnokey keybase holding the responder key:

```bash
cd worker && go build -o hm-gno-worker .
PHALA_KEY_FILE=… KEY_HOME=… KEY_NAME=worker KEY_PASSWORD_FILE=… ./hm-gno-worker
```

The tools are gno v1.8.0 (commit fc79041, the version Onyx runs) and Go 1.25.

## Known limits

- Testnet only. gnomcp and Adena's SDK are unaudited, and so is this realm.
- The worker is a single approved responder. If it stops, jobs refund after 600 blocks; nobody loses money, but nobody gets an answer either.
- The Phala receipt key expires on 2026-12-24 and has to be rotated with `SetModelKey`.
