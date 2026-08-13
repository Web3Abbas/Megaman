'use client';

import { useReadContracts } from 'wagmi';
import { activeChain } from '@/app/wagmi';
import { chameleonAbi, CONTRACT_ADDRESS, contractConfigured } from '@/lib/contract';
import { ipfsToHttp } from '@/lib/ipfs';
import {
  TAGLINE,
  TOKEN_NAME_AT_LAUNCH,
  TOKEN_TICKER_AT_LAUNCH,
} from '@/lib/branding';

/**
 * Live token identity: current on-chain name, symbol, and image.
 * Reads via multicall (useReadContracts) and refetches every ~5s so the
 * header updates moments after anyone changes the skin.
 */
export function Header() {
  const { data } = useReadContracts({
    contracts: [
      { address: CONTRACT_ADDRESS, abi: chameleonAbi, functionName: 'name', chainId: activeChain.id },
      { address: CONTRACT_ADDRESS, abi: chameleonAbi, functionName: 'symbol', chainId: activeChain.id },
      { address: CONTRACT_ADDRESS, abi: chameleonAbi, functionName: 'imageURI', chainId: activeChain.id },
    ],
    query: {
      enabled: contractConfigured,
      refetchInterval: 5000,
    },
  });

  const name = (data?.[0]?.result as string | undefined) ?? TOKEN_NAME_AT_LAUNCH;
  const symbol = (data?.[1]?.result as string | undefined) ?? TOKEN_TICKER_AT_LAUNCH;
  const imageURI = data?.[2]?.result as string | undefined;

  return (
    <div className="hero">
      {imageURI ? (
        // The image is holder-supplied and changes at any time; a plain <img>
        // avoids next/image domain allow-listing for arbitrary IPFS gateways.
        // eslint-disable-next-line @next/next/no-img-element
        <img className="token-image" src={ipfsToHttp(imageURI)} alt={`${name} token image`} />
      ) : (
        <div className="token-image placeholder" aria-hidden>
          🦎
        </div>
      )}
      <h1>{name}</h1>
      <div className="ticker">${symbol}</div>
      <p className="tagline">{TAGLINE}</p>
      {!contractConfigured && (
        <p className="status info">
          Token not deployed yet — set <code>NEXT_PUBLIC_CONTRACT_ADDRESS</code> to go live.
        </p>
      )}
    </div>
  );
}
