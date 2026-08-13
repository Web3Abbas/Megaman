# Chameleon — web

Next.js 15 (App Router, TypeScript) frontend: wagmi v2 + viem + RainbowKit for the
wallet/chain layer, Pinata for IPFS image pinning.

```bash
npm install
cp ../.env.example .env.local   # fill in the values
npm run dev                     # http://localhost:3000
npm run build                   # production build
```

- `app/wagmi.ts` — RainbowKit config for Robinhood Chain (viem's built-in
  `robinhood` / `robinhoodTestnet` chains), transports pinned to the Alchemy RPC,
  `ssr: true`. `NEXT_PUBLIC_USE_TESTNET=true` switches the whole app to testnet.
- `app/api/upload/route.ts` — server-only Pinata upload (`PINATA_JWT` never reaches
  the client); accepts images ≤ 5 MB, returns `{ cid, uri: "ipfs://…" }`.
- `lib/contract.ts` — minimal ABI + `NEXT_PUBLIC_CONTRACT_ADDRESS`.
- `components/` — live token header (multicall reads, ~5s refetch), how-it-works,
  change form (cooldown countdown, 0.1% burn preview, wrong-network prompt,
  tx status + Blockscout links), and the SkinChanged event feed
  (historical `getLogs` scan + live `useWatchContractEvent`).
