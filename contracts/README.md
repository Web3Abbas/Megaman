# Chameleon — contracts

Foundry project for the Chameleon token (`src/Chameleon.sol`): an ownerless,
fixed-supply ERC-20 (OpenZeppelin v5) where any holder burns 0.1% of their balance
to change the token's name, symbol, and image URI, behind a global 120s cooldown.

```bash
forge install     # openzeppelin-contracts v5 + forge-std (git submodules)
forge build
forge test -vvv
forge coverage
```

- `script/Deploy.s.sol` — keystore-based deploy (env overrides: `TOKEN_NAME`,
  `TOKEN_SYMBOL`, `TOKEN_IMAGE_URI`, `INITIAL_HOLDER`).
- `Makefile` — `deploy-testnet` / `verify-testnet` / `deploy-mainnet` / `verify-mainnet`
  targets with the real Robinhood Chain RPCs, chain ids, and Blockscout verify URLs.
- solc 0.8.24, optimizer 200 runs, `evm_version = "cancun"` (fall back to `"paris"`
  if an opcode ever reverts on-chain).

See the [root README](../README.md) for the full testnet → mainnet launch runbook.
