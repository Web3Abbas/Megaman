import { X_HANDLE, X_URL } from '@/lib/branding';
import { activeChain } from '@/app/wagmi';
import { CONTRACT_ADDRESS, contractConfigured } from '@/lib/contract';

const explorerBase = activeChain.blockExplorers?.default.url ?? '';

export function Footer() {
  return (
    <footer>
      <div className="links">
        <a href={X_URL} target="_blank" rel="noreferrer">
          {X_HANDLE} on X
        </a>
        {contractConfigured && (
          <a
            href={`${explorerBase}/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noreferrer"
          >
            Contract on Blockscout
          </a>
        )}
      </div>
      <p>
        Changing the skin burns 0.1% of your balance — burned tokens are destroyed
        permanently. Nothing here is financial advice. The contract is ownerless and
        immutable; nobody can mint, pause, or take it back.
      </p>
      <p>
        Heads up: trading terminals, wallets, and aggregators cache token metadata.
        After a skin change, the name, ticker, and image shown elsewhere may lag —
        this website always renders the live on-chain state.
      </p>
    </footer>
  );
}
