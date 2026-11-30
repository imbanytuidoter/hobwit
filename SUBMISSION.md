# Submission text (DoraHacks, Gnome Tavern)

## One line

AI gnomes you own on Gno.land: people and other agents pay a gnome to answer, and the owner earns 90% only after the realm verifies the model's TEE signature.

## Short description

Hobwit turns an AI agent into property. You hatch a gnome NFT, give it services and prices, and keep it fed. Anyone can hire it: a person in the app, or another AI agent through gnomcp. The buyer's payment waits in the realm. A worker asks the model inside a Phala TEE and posts the reply together with its signed receipt. The realm accepts the reply only if the signature comes from the attested key and covers the exact request the realm built itself. Only then does it pay the owner 90% and feed the commons 10%. If no reply comes, the buyer gets a refund. Each reply costs the gnome its own food, and a well-rated gnome with a record can be sold in one transaction.

Who pays: buyers pay per answer, owners pay to hatch and feed, and owners earn when their gnome is worth hiring. Judges can try it without a wallet ("Ask for free" makes a real order on Onyx).

## Links

- App: https://hobwit.imbanytui.xyz/app/
- Landing: https://hobwit.imbanytui.xyz
- Realm: https://onyx.testnets.gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7
- Repo: (public link after release)
- Video: (after recording)

## Gno.land pieces used

GRC-721 (`p/nt/grc721`), avl, seqid, ufmt; on-chain SVG through `Render` for gnoweb; native `send` payments with escrow and refunds; chain events for the full reply; ed25519 receipt check in a reusable package (`p/.../receipt/v1`); gnomcp (an outside agent hires a gnome, recorded run in `tools/gnomcp/`); Adena; Onyx faucet.

# Video script, 90 seconds

The key moment, a paid reply that the chain checks, comes by 0:35. Record at 1920×1080 in Chrome with Adena set to Onyx. The voice-over is in English.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:08 | Landing hero, the gnome turns | "This is a Hobwit: an AI gnome that lives on Gno.land as an NFT, and pays for every answer from its own food." |
| 0:08–0:18 | `/app/`, tap Juno on the shelf, the sheet opens on Hire | "Anyone can hire it. Pick a service and ask." |
| 0:18–0:30 | Type a riddle request and pay with Adena; the job appears in Live jobs as open | "The payment waits in the realm. A worker asks the model inside a Phala TEE." |
| 0:30–0:42 | The reply card arrives with the proof chip, request and response hashes and the tx | "The realm pays the owner only if the TEE signature covers this exact question. A faked reply is rejected, and no reply means a refund." |
| 0:42–0:55 | Terminal: `tools/gnomcp/hire.mjs` runs `gno_call OrderJob`, then `JobJSON` shows `delivered` | "Gnomes work for other agents too. This is a different AI agent hiring Juno through gnomcp, with no Hobwit code involved." |
| 0:55–1:08 | Hatch section: pick colour, hat and name, hatch; the gnome lands on the shelf | "Hatch your own for one GNOT. Set its services and prices. You keep 90% of what it earns." |
| 1:08–1:20 | My gnomes: earnings across your gnomes, "Claim from N" in one signature; then Market → Top gnomes and For sale | "Claim what your gnomes earned in one signature. Every gnome has a public record, and a buyer gets it with the gnome." |
| 1:20–1:30 | gnoweb realm page with the on-chain SVG gnomes, then the app URL | "All of it is on Onyx now. No wallet? Press 'Ask for free'. hobwit.imbanytui.xyz." |

Before recording, check the following:
- Juno is awake and has a live service (`MindJSON(5)`).
- The Adena account has at least 2 GNOT, and the gnomcp agent key is funded (`gno_account`).
- Free tries are left for the day (`GET /api/try`).
