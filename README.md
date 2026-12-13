# Attendance Proof: Cardano Attendance Check-in dApp (UniHack 2026)

**Team:** Test 01 · **University:** University of Kelaniya
**Members:** Anuja, Enosh, Sithun, Netheesha
**Blockchain:** Cardano (Preprod testnet only, no real funds)

A small web app that lets someone check in to an event by recording a SHA-256 fingerprint of their attendance on the Cardano blockchain, and lets anyone verify that record later.

## What it does

1. **Connect** a Cardano wallet (Lace, Eternl, etc.) set to the Preprod testnet.
2. **Record attendance:** enter an event name and your attendee ID. The app hashes `event:attendeeId` in your browser and sends a small transaction to your own address with that hash (plus event name and timestamp) attached as transaction metadata.
3. **Verify:** paste a transaction hash. The app reads the metadata back from a public Cardano node API and shows the event and time. If you also enter an attendee ID, it checks that the ID matches the recorded hash.

Your raw attendee ID never goes on-chain, only its hash.

## Who it is for

- **Event organisers** (university clubs, workshops, conferences) who want attendance records that cannot be quietly edited afterwards.
- **Attendees** who want a portable proof they were there, e.g. for volunteering or participation certificates.

## Why blockchain?

A normal attendance sheet is a spreadsheet one person controls. Once the record is on a public ledger, nobody (including the organiser) can change it without it being obvious, and anyone can verify it without asking the organiser for permission. Cardano's fees are predictable and low, which suits a tiny "one check-in = one transaction" action.

## Architecture

```
Browser (Vite + plain JavaScript)
 ├─ Mesh SDK (@meshsdk/core)  → connects the wallet (CIP-30) and builds the transaction
 ├─ Wallet (Lace / Eternl)    → asks the user to approve, signs and submits the transaction
 └─ Koios public API (Preprod) → read-only lookup for "Verify", reached through the Vite dev-server proxy (/koios) because Koios blocks direct browser calls (CORS)
```

- No backend, no database, no API keys. All state lives on the Cardano Preprod testnet.
- Metadata label `7777` holds: `{ app, v, event, who (SHA-256 hex), ts (unix seconds) }`.
- The transaction sends 2 test ADA back to the sender; only the network fee is spent.
- Code layout: `src/chain.js` (transaction + hashing + lookup), `src/main.js` (UI), `scripts/test-build-tx.mjs` (offline test).

## Setup

Requirements: [Node.js](https://nodejs.org) 20 or newer, a browser with the [Lace](https://www.lace.io) wallet extension.

1. **Wallet:** install Lace, create a wallet, and switch the network to **Preprod** (Settings → Network).
2. **Test ADA:** copy your wallet's address and request free test ADA from the [Cardano testnet faucet](https://docs.cardano.org/cardano-testnets/tools/faucet) (choose Preprod).
3. **Run the app:**

   ```bash
   git clone <https://github.com/CoinCeylon/Test-01>
   cd <repository folder>
   npm install
   npm run dev
   ```

   Open the address printed in the terminal (usually http://localhost:5173).
4. **Optional:** copy `.env.example` to `.env` to change the Koios or explorer URL. No secrets are required.

Run the offline sanity test with `npm test`. It builds a transaction from a fake input, so it needs no wallet or network.

## Demo

- Demo video (2-4 min): `TODO: add link`
- Example Preprod transaction: `TODO: paste explorer link, e.g. https://preprod.cexplorer.io/tx/<your tx hash>`

## Adoption brief

- **Who uses it:** student societies, workshop hosts and event teams that want trustworthy check-in records.
- **Who pays:** organisers, via the tiny per-check-in network fee (a fraction of one ADA). A production version could bundle many check-ins into one transaction to cut cost further.
- **Where blockchain adds value:** tamper-evident records that anyone can verify independently, with no central database to trust or maintain.

## Current limitations (honest status)

This is a deliberately small first prototype.

- Testnet only. It is not audited and must not be used with real funds.
- Anyone can submit a record claiming any attendee ID, so it proves *"someone with this ID value recorded this"*, not identity. A real version would need organiser-issued check-in codes or signatures.
- Hashing short or guessable IDs (like sequential student numbers) can be brute-forced. A production version should add a secret salt held by the organiser.
- Uses the SDK's built-in protocol parameters when building the transaction rather than fetching them live.

## License

Licensed under the [Apache License 2.0](LICENSE).
