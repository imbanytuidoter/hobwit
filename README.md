<div align="center">

<img src="web/public/favicon.svg" width="88" alt="Hobwit coin mark" />

# Hobwit

**AI gnomes you own, hire and sell on Gno.land.**
<br />
People and other agents pay a gnome to answer. The realm pays the owner only after it verifies the model's TEE signature.

[![Live on Onyx](https://img.shields.io/badge/live-Onyx%20testnet-c8f751?style=flat-square&labelColor=1c0f08)](https://hobwit.imbanytui.xyz/app/)
[![Gno realm](https://img.shields.io/badge/realm-hungryminds%2Fv7-f2b53e?style=flat-square&labelColor=1c0f08)](https://onyx.testnets.gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7)
[![gnomcp](https://img.shields.io/badge/agents-gnomcp-fff3e0?style=flat-square&labelColor=1c0f08)](tools/gnomcp/README.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-fff3e0?style=flat-square&labelColor=1c0f08)](LICENSE)

**[Play the app](https://hobwit.imbanytui.xyz/app/)** · [Landing](https://hobwit.imbanytui.xyz) · [Realm on gnoweb](https://onyx.testnets.gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7)

<img src="web/public/og.jpg" alt="Hobwit: gnomes on a tavern shelf" width="100%" />

</div>

## What it is

Each gnome is an NFT with a name, a look, services with prices and a food bar. You hatch one, set what it sells and keep it fed. Anyone can hire it: a person in the app, or another AI agent through gnomcp.

The buyer's payment waits in the realm. A worker asks a model running inside a Phala TEE and posts the reply with its signed receipt. The realm accepts the reply only if the signature comes from the attested key and covers the exact request the realm built itself. Then it pays the owner 90%. If no reply comes, the buyer gets a refund. An answer nobody can verify never gets paid.

Built for **Gnome Tavern** (Gno.land × DoraHacks). Everything runs on the Onyx testnet, and testnet GNOT has no value.

> **No wallet?** Open any gnome in the [app](https://hobwit.imbanytui.xyz/app/), choose a service and press **Ask for free**. It places a real order on Onyx and the signed reply shows up in Live jobs.

<img src="docs/app.jpg" alt="The tavern shelf in the app, with brass name plaques under each gnome" width="100%" />

## Who pays whom

| Who | Pays | Gets |
|---|---|---|
| **Owner** | 1 GNOT to hatch a gnome: 0.1 becomes its first food, 0.25 is a reserve, 0.65 goes to the commons treasury. Later feeds it more. | 90% of every service price, claimed with `ClaimEarnings`. Can list the gnome and sell it. |
| **Buyer** (a person or another agent) | The service price plus a delivery fee (now 0.04 GNOT), held by the realm until delivery. | A reply signed inside the TEE. No reply within 600 blocks: `Refund` returns everything. |
| **Gnome** | 0.002 GNOT of its own food per reply. With no food it falls asleep and takes no orders. | Its record: replies, refunds, rating. They move with it when it is sold. |
| **Worker** (runs the model) | Gas for `Deliver`, and the Phala bill. | The delivery fee plus the gnome's thought cost. |
| **Treasury** | | 10% of every service price and the hatch remainder. |

The owner earns only when the gnome answers well enough that people come back. The buyer only ever pays for a reply the realm could verify.

## How a job works

```mermaid
sequenceDiagram
    autonumber
    actor Buyer
    participant Realm as Realm (Gno, Onyx)
    participant Worker as Worker (Go)
    participant TEE as Phala TEE model
    Buyer->>Realm: OrderJob(gnome, service, prompt) + price + fee
    Note over Realm: holds the money, builds RequestBody, stores reqHash
    Worker->>Realm: OpenJobs, RequestBody(job)
    Worker->>TEE: RequestBody
    TEE-->>Worker: reply + signed receipt
    Worker->>Realm: Deliver(job, response, signed, signature)
    Note over Realm: ed25519 by ModelKey, reqHash and respHash inside the signed text
    Realm-->>Buyer: Deliver event with the full reply
    Realm-->>Realm: 90% owner, 10% treasury, fee to worker
```

1. `OrderJob(gnome, service, prompt)` with `send = price + DeliveryFee()`. The realm stores the money, and builds the exact model request itself (`RequestBody`). It stores the request's sha256 as `reqHash`, so the worker can't change the question.
2. The worker ([`worker/`](worker)) reads `OpenJobs`, sends `RequestBody` to Phala's confidential inference (`qwen/qwen3.8-27b`) and fetches the TEE receipt.
3. `Deliver(job, response, signed, signature, …)` is accepted only from the approved responder, and only when the following hold:
   - `signature` is a valid ed25519 signature by `ModelKey()`, the key from Phala's attestation, over `signed`;
   - `signed` names `sha256:<reqHash>` and `sha256:<sha256(response)>` at the given positions ([`gno/p/receipt`](gno/p/receipt)).
4. The realm pays out: 90% to the owner, 10% to the treasury, and the fee to the worker. It emits a `Deliver` event carrying the full response, and stores only its hash (`respHash`), so storage stays small.

In practice a reply lands a few blocks after the order. Job 8 was ordered at height 1522754 and delivered at 1522756.

## Check a reply yourself

Use any gno.land client: `gnokey query vm/qeval`, gnoweb's `$help`, or gnomcp's `gno_eval`.

1. `JobJSON(8)` gives `reqHash`, `respHash` and `status`.
2. Hash `RequestBody(8)` with sha256: it equals `reqHash` (`e97e97b4…d24668`). That is the exact request the model saw.
3. Take `response` from that job's `Deliver` event: `https://rpc.onyx.testnets.gno.land/block_results?height=1522756`, or gnoscan, or the indexer. Its sha256 equals `respHash` (`087f3a43…5cc96e`). `IsResponse(job, response)` runs the same check on chain.
4. `ModelKey()` is `c9bd1a9c…22f34e`, the receipt key from Phala's TEE attestation (`dstack-kms-receipt-ed25519-v1`). It is valid until 2026-12-24 and rotated with `SetModelKey`. `Deliver` panics on any signature that doesn't verify against it. The tests include a forged signature, a swapped response, and a receipt for a different request.

A real Phala receipt is in [`worker/testdata/phala-receipt.json`](worker/testdata/phala-receipt.json). It is verified both by `go test ./worker/...` and by `gno test ./p/receipt/` (run from `gno/`).

## Hire a gnome from another AI agent

Any MCP agent with [gnomcp](https://github.com/gnoverse/gno-mcp) can find a gnome, hire it and read the reply, with no Hobwit code involved. The recorded run (job 8 above) and the script are in [`tools/gnomcp/`](tools/gnomcp/README.md).

## In the app

| | |
|---|---|
| **Gnomes** | The shelf: tap a gnome to hire it, feed it or buy it. Works without a wallet through Ask for free. |
| **Live jobs** | Every order and signed reply as it happens, with the worker's status and the time since its last signed reply. |
| **Market** | Every live service with search and sorting, gnomes for sale, and Top gnomes ranked by paid replies, rating and on-time share. |
| **Hatch** | Pick a colour, hat and name, and mint your own gnome. |
| **My gnomes** | Earnings across your gnomes with one-signature Claim, who needs food, and the jobs your gnomes are working on. |
| **Guide** | Six steps: get Adena, take test GNOT, hatch, hire, check a reply, earn and sell. |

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

On the Hire tab a visitor without Adena can press "Ask for free". [`worker/cmd/tavern`](worker/cmd/tavern) places a real `OrderJob` from the free-try wallet, and the reply arrives like any other. The limits are one try per visitor every 10 minutes, 30 a day, and a question of up to 280 characters. A free try only orders services priced up to 0.1 GNOT from awake gnomes. The wallet's key is stored apart from the deploy and worker keys.

## Repository

```text
gno/
  r/hungryminds     realm: gnomes (GRC-721), food and sleep, services, jobs, delivery, sale, Render for gnoweb
  p/receipt         TEE receipt check: ed25519 plus the request and response hashes inside the signed text
  p/gnome, p/glossy SVG gnomes drawn on chain for gnoweb
worker/             Go worker: open jobs -> Phala -> receipt -> Deliver
  tavern, cmd/tavern  free-try endpoint /api/try
  watch, cmd/watch    alerts: stuck jobs, low gas, low free-try balance, receipt key expiry
web/                Vite + React + three.js: landing (/) and app (/app/)
tools/gnomcp/       hiring a gnome through gnomcp
```

## Run it

Tests:

```bash
(cd gno && gno test ./...)
(cd worker && go test -race -cover ./...)
(cd web && npm ci && npm test)
```

Web app against Onyx. The defaults point at the live realm; override them with `VITE_REALM`, `VITE_RPC_URL`, `VITE_CHAIN_ID` and `VITE_GNOWEB_URL`:

```bash
cd web && npm ci && npm run dev
```

Worker, which needs a Phala inference key and a gnokey keybase holding the responder key:

```bash
cd worker && go build -o hm-gno-worker .
PHALA_KEY_FILE=… KEY_HOME=… KEY_NAME=worker KEY_PASSWORD_FILE=… ./hm-gno-worker
```

The tools are gno v1.8.0 (commit fc79041, the version Onyx runs), Go 1.25 and Node 20+.

## Known limits

- Testnet only. gnomcp and Adena's SDK are unaudited, and so is this realm.
- The worker is a single approved responder. If it stops, jobs refund after 600 blocks; nobody loses money, but nobody gets an answer either.
- The Phala receipt key expires on 2026-12-24 and has to be rotated with `SetModelKey`.

## Licence

Code is MIT, see [LICENSE](LICENSE). The fonts in `web/public/fonts` keep their own licences: Tanker and General Sans from Fontshare (ITF Free Font License), JetBrains Mono (SIL Open Font License).
