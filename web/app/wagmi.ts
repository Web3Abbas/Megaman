import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { http } from 'wagmi';
import { robinhood, robinhoodTestnet } from 'viem/chains';

/**
 * Robinhood Chain (Arbitrum Orbit L2).
 *  - mainnet: chain id 4663
 *  - testnet: chain id 46630
 *
 * viem >= 2.55.0 ships both chain definitions built in. Transports are pinned
 * to the Alchemy RPC (recommended provider) via env so we never lean on the
 * rate-limited public RPC in production; the public RPC is the fallback.
 */
export const USE_TESTNET = process.env.NEXT_PUBLIC_USE_TESTNET === 'true';

export const activeChain = USE_TESTNET ? robinhoodTestnet : robinhood;

const rpcUrl =
  process.env.NEXT_PUBLIC_ALCHEMY_RPC ??
  (USE_TESTNET
    ? 'https://rpc.testnet.chain.robinhood.com'
    : 'https://rpc.mainnet.chain.robinhood.com');

export const wagmiConfig = getDefaultConfig({
  appName: 'Chameleon',
  projectId:
    process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ??
    'MISSING_WALLETCONNECT_PROJECT_ID',
  chains: USE_TESTNET ? [robinhoodTestnet] : [robinhood],
  transports: {
    [robinhood.id]: http(
      USE_TESTNET ? 'https://rpc.mainnet.chain.robinhood.com' : rpcUrl,
    ),
    [robinhoodTestnet.id]: http(
      USE_TESTNET ? rpcUrl : 'https://rpc.testnet.chain.robinhood.com',
    ),
  },
  ssr: true,
});
