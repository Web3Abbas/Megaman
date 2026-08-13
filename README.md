# Chameleon 🦎

**The coin that changes its skin. Only this website never changes.**

Chameleon (**CHMLN**) is a memecoin on **Robinhood Chain** (an Arbitrum Orbit EVM L2) where
**any holder can burn 0.1% of their own balance** (balance ÷ 1000) to change the token's
on-chain **name, ticker, and image**. A single **global 120-second cooldown** applies between
changes. The contract is **ownerless**: supply is fixed at 1,000,000,000 (18 decimals) at
deploy, there is no mint, no admin, no pause, no upgrade.

```
.
├── contracts/   Foundry project — Chameleon.sol, tests, deploy script, Makefile
├── web/         Next.js (App Router, TypeScript) — wagmi v2 + viem + RainbowKit + Pinata
└── .env.example Environment template (copy to web/.env.local for the frontend)
```

- Live site sections: current skin header · How it works · Change-the-token form
  (with live 120s cooldown countdown) · Latest-changes feed from event logs.
- Every change emits `SkinChanged(...)` and ERC-7572's `ContractURIUpdated()`;
  `contractURI()` returns on-chain JSON metadata with the live name/symbol/image.

## Network reference (Robinhood Chain)

|                     | Mainnet                                            | Testnet                                            |
| ------------------- | -------------------------------------------------- | -------------------------------------------------- |
| Chain ID            | `4663`                                             | `46630`                                            |
| Public RPC          | `https://rpc.mainnet.chain.robinhood.com`          | `https://rpc.testnet.chain.robinhood.com`          |
| Alchemy RPC (prod)  | `https://robinhood-mainnet.g.alchemy.com/v2/<KEY>` | `https://robinhood-testnet.g.alchemy.com/v2/<KEY>` |
| Explorer            | https://robinhoodchain.blockscout.com              | https://explorer.testnet.chain.robinhood.com       |
| Blockscout verify   | `https://robinhoodchain.blockscout.com/api/`       | `https://explorer.testnet.chain.robinhood.com/api/`|
| Gas token           | ETH                                                | ETH (faucet below)                                 |
| WETH                | `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73`       | `0x7943e237c7F95DA44E0301572D358911207852Fa`       |

The public RPCs are rate-limited — fine for wallet-add and quick reads. For production
use the Alchemy RPC (Robinhood's recommended provider; QuickNode/Blockdaemon/dRPC also work).

Uniswap v3 on Robinhood Chain mainnet (final deployment addresses):

| Contract                   | Address                                      |
| -------------------------- | -------------------------------------------- |
| UniswapV3Factory           | `0x1f7d7550b1b028f7571e69a784071f0205fd2efa` |
| NonfungiblePositionManager | `0x73991a25c818bf1f1128deaab1492d45638de0d3` |
| SwapRouter02               | `0xcaf681a66d020601342297493863e78c959e5cb2` |
| QuoterV2                   | `0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7` |
| UniversalRouter            | `0x8876789976decbfcbbbe364623c63652db8c0904` |
| Permit2                    | `0x000000000022D473030F116dDEE9F6B43aC78BA3` |

Arbitrum Nitro caveats respected in this codebase: the cooldown uses `block.timestamp`
(never `block.number`, which returns an L1 estimate on Orbit chains); nothing uses
`blockhash`/`prevrandao` for anything security-sensitive; the sequencer is
first-come-first-served, so the UI does no fee-bumping.

## Quick start (local dev)

```bash
# Contracts
cd contracts
forge install          # pulls openzeppelin-contracts v5 + forge-std (git submodules)
forge test -vvv        # 13 tests incl. fuzz; forge coverage → changeSkin 100%

# Frontend
cd ../web
npm install
cp ../.env.example .env.local   # then fill in the values
npm run dev            # http://localhost:3000
```

---

# Launch runbook (testnet → mainnet)

## A. Prerequisites

- **Foundry** installed (`curl -L https://foundry.paradigm.xyz | bash && foundryup`).
- **Node 20+** and npm.
- **Pinata** account + a JWT with pinning permission (free 1 GB tier is enough to start)
  → goes in `PINATA_JWT` (server-only).
- **WalletConnect Cloud** projectId → `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`.
- **Alchemy** app on Robinhood Chain (create one for mainnet and one for testnet)
  → `NEXT_PUBLIC_ALCHEMY_RPC`.
- A funded **deployer wallet imported as a Foundry keystore** — never a raw key in env:

  ```bash
  cast wallet import deployer --interactive   # stored encrypted in ~/.foundry/keystores
  export DEPLOYER_ADDR=0xYourDeployerAddress
  ```

- Pin the initial token image to Pinata and note its CID → `ipfs://<FILL_INITIAL_IMAGE_CID>`.

## B. Get testnet ETH

Request from the faucet: **https://faucet.testnet.chain.robinhood.com** (0.01 ETH/day —
plenty; deploy + a handful of skin changes cost far less).

## C. Testnet dry run

```bash
cd contracts

# 1. Deploy (env overrides optional: TOKEN_NAME, TOKEN_SYMBOL, TOKEN_IMAGE_URI, INITIAL_HOLDER)
TOKEN_IMAGE_URI="ipfs://<FILL_INITIAL_IMAGE_CID>" \
forge script script/Deploy.s.sol:Deploy \
  --rpc-url https://rpc.testnet.chain.robinhood.com \
  --account deployer --sender $DEPLOYER_ADDR --broadcast

# 2. Verify on testnet Blockscout (source becomes readable in the explorer)
forge verify-contract <ADDR> src/Chameleon.sol:Chameleon --chain-id 46630 \
  --rpc-url https://rpc.testnet.chain.robinhood.com --verifier blockscout \
  --verifier-url https://explorer.testnet.chain.robinhood.com/api/ \
  --constructor-args $(cast abi-encode "constructor(string,string,string,address)" \
    "Chameleon" "CHMLN" "ipfs://<FILL_INITIAL_IMAGE_CID>" $DEPLOYER_ADDR)
```

(Equivalent Makefile targets: `make deploy-testnet`, `CONTRACT_ADDR=<ADDR> make verify-testnet`.)

3. Run the frontend against testnet — in `web/.env.local` set:

```
NEXT_PUBLIC_USE_TESTNET=true
NEXT_PUBLIC_CONTRACT_ADDRESS=<testnet ADDR>
NEXT_PUBLIC_ALCHEMY_RPC=https://robinhood-testnet.g.alchemy.com/v2/<KEY>
```

4. Click through a **real `changeSkin` end to end**: connect the deployer wallet
   (it holds the supply), upload an image, submit, watch the header flip and the feed
   grow, and confirm the 120s countdown blocks a second change.

## D. Bridge ETH to mainnet

- **Canonical (Arbitrum) bridge:**
  https://portal.arbitrum.io/bridge?destinationChain=robinhood-chain&sourceChain=ethereum
  — deposits land in ~10 minutes.
- **Fast intents bridges:** Relay (https://relay.link) or Across (https://across.to)
  for near-instant transfers.

Fund the deployer with enough ETH for deploy + verification + initial liquidity gas.

## E. Mainnet deploy & verify

```bash
cd contracts

TOKEN_IMAGE_URI="ipfs://<FILL_INITIAL_IMAGE_CID>" \
forge script script/Deploy.s.sol:Deploy \
  --rpc-url https://rpc.mainnet.chain.robinhood.com \
  --account deployer --sender $DEPLOYER_ADDR --broadcast

forge verify-contract <ADDR> src/Chameleon.sol:Chameleon --chain-id 4663 \
  --rpc-url https://rpc.mainnet.chain.robinhood.com --verifier blockscout \
  --verifier-url https://robinhoodchain.blockscout.com/api/ \
  --constructor-args $(cast abi-encode "constructor(string,string,string,address)" \
    "Chameleon" "CHMLN" "ipfs://<FILL_INITIAL_IMAGE_CID>" $DEPLOYER_ADDR)
```

Then set `NEXT_PUBLIC_CONTRACT_ADDRESS=<mainnet ADDR>` (and
`NEXT_PUBLIC_USE_TESTNET=false`) in the frontend env. Optionally set
`NEXT_PUBLIC_DEPLOY_BLOCK` to the deploy block so the feed stops scanning there.

## F. Seed a Uniswap v3 pool (CHMLN/WETH)

Uniswap (v2/v3/v4 + UniswapX) is live on Robinhood Chain; use **v3** here:

1. Open the Uniswap web app (it supports Robinhood Chain), switch to Robinhood Chain.
2. Create a **CHMLN/WETH** pool at the **0.3% (3000) fee tier** — the standard memecoin tier.
   Pair against WETH `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73`.
3. Set the initial price and add liquidity — positions are minted via the
   NonfungiblePositionManager at `0x73991a25c818bf1f1128deaab1492d45638de0d3`.
4. Sanity-check a small swap (QuoterV2 `0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7` /
   SwapRouter02 `0xcaf681a66d020601342297493863e78c959e5cb2`).

Note: the deployer holds the full 1B supply at deploy — how much goes into the pool
vs. community distribution is a launch decision; whatever you do, do it transparently.

## G. Deploy the frontend to Vercel

1. Push this repo; import the `web/` directory as a Vercel project
   (framework preset: Next.js, root directory `web`).
2. Add the env vars from `.env.example` in the Vercel dashboard —
   `PINATA_JWT` as a **server** env var (it is only read in the API route),
   the `NEXT_PUBLIC_*` values for build & client.
3. Point **chameleon.example** at Vercel: add the domain in the Vercel project,
   then create the A / CNAME records exactly as the dashboard instructs.

## H. Post-launch

- Submit token info to **Dexscreener** (their Enhanced Token Info is a paid marketplace
  product; the free listing appears automatically once the pool trades). Note on the
  submission that the token metadata is **mutable by design**.
- Expect aggregators, wallets, and trading terminals to **cache metadata** — after each
  skin change, the name/ticker/image elsewhere may lag for minutes to days. The website
  always renders live on-chain state; that's the point:
  *the coin changes its skin — only the website never changes.*
- Follow **@yourhandle** on X and enjoy the chaos responsibly. Burned tokens are
  destroyed permanently. Not financial advice.

---

## Contract summary (`contracts/src/Chameleon.sol`)

| Item          | Value                                                                 |
| ------------- | --------------------------------------------------------------------- |
| Standard      | ERC-20 (OpenZeppelin v5) + ERC20Burnable + ERC-7572 `contractURI()`   |
| Supply        | 1,000,000,000 × 10¹⁸, minted once to `initialHolder`; no mint after   |
| Ownership     | None — no owner, no admin functions, no upgradeability, no pausing    |
| `changeSkin`  | Burns caller-balance ÷ 1000, updates name/symbol/imageURI, global 120s cooldown |
| Limits        | name 1–32 bytes · symbol 1–10 bytes · imageURI 1–200 bytes            |
| Events        | `SkinChanged(changer, name, symbol, imageURI, burned, timestamp)` + `ContractURIUpdated()` |
| Reverts       | `"cooldown"` · `"no balance"` · `"balance too low"` · length messages |

Tests: `forge test -vvv` (13 tests, incl. fuzzed burn math and cooldown enforcement, and
a two-holder proof that the cooldown is **global**). `forge coverage` reports 100%
lines/branches/functions on `Chameleon.sol`.
