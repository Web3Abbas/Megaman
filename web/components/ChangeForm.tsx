'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  useAccount,
  useReadContracts,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from 'wagmi';
import { activeChain } from '@/app/wagmi';
import { chameleonAbi, CONTRACT_ADDRESS, contractConfigured } from '@/lib/contract';
import { formatCountdown, formatTokenAmount } from '@/lib/format';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // keep in sync with /api/upload

const explorerBase = activeChain.blockExplorers?.default.url ?? '';

type Phase =
  | { kind: 'idle' }
  | { kind: 'uploading' }
  | { kind: 'confirming' } // waiting for wallet signature
  | { kind: 'pending'; hash: `0x${string}` }
  | { kind: 'success'; hash: `0x${string}` }
  | { kind: 'error'; message: string };

/**
 * The "Change the token" form: name + ticker + image upload, gated behind
 * wallet connect, with a live global-cooldown countdown and an exact
 * 0.1% burn preview for the connected wallet.
 */
export function ChangeForm() {
  const { address, isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const wrongNetwork = isConnected && chainId !== activeChain.id;

  const [newName, setNewName] = useState('');
  const [newTicker, setNewTicker] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- live chain state: cooldown + caller balance -------------------------
  const { data: reads, refetch } = useReadContracts({
    contracts: [
      {
        address: CONTRACT_ADDRESS,
        abi: chameleonAbi,
        functionName: 'timeUntilNextChange',
        chainId: activeChain.id,
      },
      {
        address: CONTRACT_ADDRESS,
        abi: chameleonAbi,
        functionName: 'balanceOf',
        args: [address ?? '0x0000000000000000000000000000000000000000'],
        chainId: activeChain.id,
      },
    ],
    query: { enabled: contractConfigured, refetchInterval: 5000 },
  });

  const chainSecondsLeft = Number((reads?.[0]?.result as bigint | undefined) ?? 0n);
  const balance = (reads?.[1]?.result as bigint | undefined) ?? 0n;
  const burnAmount = balance / 1000n;

  // Local ticking countdown, re-synced whenever the chain value refetches.
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    setSecondsLeft(chainSecondsLeft);
  }, [chainSecondsLeft]);
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [secondsLeft > 0]);

  const coolingDown = secondsLeft > 0;

  // --- image preview -------------------------------------------------------
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // --- write path ----------------------------------------------------------
  const { writeContractAsync } = useWriteContract();
  const pendingHash = phase.kind === 'pending' ? phase.hash : undefined;
  const { data: receipt, isError: receiptError } = useWaitForTransactionReceipt({
    hash: pendingHash,
    chainId: activeChain.id,
  });

  useEffect(() => {
    if (!pendingHash) return;
    if (receipt?.status === 'success') {
      setPhase({ kind: 'success', hash: pendingHash });
      setNewName('');
      setNewTicker('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      refetch();
    } else if (receipt?.status === 'reverted') {
      setPhase({ kind: 'error', message: 'Transaction reverted on-chain (was the cooldown still running?).' });
      refetch();
    } else if (receiptError) {
      setPhase({ kind: 'error', message: 'Failed to fetch the transaction receipt. Check the explorer.' });
    }
  }, [receipt, receiptError, pendingHash, refetch]);

  const validation = useMemo(() => {
    if (!newName || new TextEncoder().encode(newName).length > 32)
      return 'Name must be 1–32 bytes.';
    if (!newTicker || new TextEncoder().encode(newTicker).length > 10)
      return 'Ticker must be 1–10 bytes.';
    if (!file) return 'Pick an image.';
    if (!file.type.startsWith('image/')) return 'File must be an image.';
    if (file.size > MAX_IMAGE_BYTES) return 'Image must be 5 MB or smaller.';
    if (balance === 0n) return 'You need to hold the token to change it.';
    if (burnAmount === 0n) return 'Balance too low — 0.1% of it rounds to zero.';
    return null;
  }, [newName, newTicker, file, balance, burnAmount]);

  const busy =
    phase.kind === 'uploading' || phase.kind === 'confirming' || phase.kind === 'pending';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (validation || busy || coolingDown || !file) return;

    try {
      setPhase({ kind: 'uploading' });
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body });
      const json = (await res.json()) as { uri?: string; error?: string };
      if (!res.ok || !json.uri) {
        throw new Error(json.error ?? `Image upload failed (HTTP ${res.status}).`);
      }

      setPhase({ kind: 'confirming' });
      const hash = await writeContractAsync({
        address: CONTRACT_ADDRESS,
        abi: chameleonAbi,
        functionName: 'changeSkin',
        args: [newName.trim(), newTicker.trim().toUpperCase(), json.uri],
        chainId: activeChain.id,
      });
      setPhase({ kind: 'pending', hash });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message.split('\n')[0].slice(0, 240)
          : 'Something went wrong.';
      setPhase({ kind: 'error', message });
    }
  }

  return (
    <section id="change">
      <h2>Change the token</h2>
      <div className="card">
        <div className="connect-row">
          <ConnectButton showBalance={false} />
          {wrongNetwork && (
            <button
              className="secondary"
              onClick={() => switchChain({ chainId: activeChain.id })}
              disabled={switching}
            >
              {switching ? 'Switching…' : `Switch to ${activeChain.name}`}
            </button>
          )}
        </div>

        <div className={`cooldown-banner${coolingDown ? '' : ' ready'}`}>
          <span className="clock">
            {coolingDown ? formatCountdown(secondsLeft) : 'Ready'}
          </span>
          <span>
            {coolingDown
              ? 'Global cooldown — nobody can change the skin right now.'
              : 'The chameleon is ready to change its skin.'}
          </span>
        </div>

        {isConnected && !wrongNetwork ? (
          <form className="form-grid" onSubmit={onSubmit} style={{ marginTop: 16 }}>
            <div className="field">
              <label htmlFor="new-name">New name</label>
              <input
                id="new-name"
                type="text"
                maxLength={32}
                placeholder="e.g. Iguana"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <div className="hint">1–32 characters.</div>
            </div>

            <div className="field">
              <label htmlFor="new-ticker">New ticker</label>
              <input
                id="new-ticker"
                type="text"
                maxLength={10}
                placeholder="e.g. IGUA"
                value={newTicker}
                onChange={(e) => setNewTicker(e.target.value)}
              />
              <div className="hint">1–10 characters.</div>
            </div>

            <div className="field">
              <label htmlFor="new-image">New image</label>
              <input
                id="new-image"
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <div className="hint">PNG / JPEG / GIF / WebP / SVG, up to 5 MB. Pinned to IPFS.</div>
              {previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="preview-thumb" src={previewUrl} alt="New image preview" />
              )}
            </div>

            <p className="burn-note">
              {balance > 0n ? (
                <>
                  This change burns <strong>{formatTokenAmount(burnAmount)}</strong> tokens
                  (0.1% of your {formatTokenAmount(balance)}) — permanently.
                </>
              ) : (
                <>Hold the token to change it — the change costs 0.1% of your balance.</>
              )}
            </p>

            <button
              className="primary"
              type="submit"
              disabled={busy || coolingDown || !!validation}
            >
              {phase.kind === 'uploading'
                ? 'Uploading image to IPFS…'
                : phase.kind === 'confirming'
                  ? 'Confirm in wallet…'
                  : phase.kind === 'pending'
                    ? 'Changing skin…'
                    : coolingDown
                      ? `Cooldown — ${formatCountdown(secondsLeft)}`
                      : 'Burn 0.1% & change the skin'}
            </button>

            {validation && phase.kind === 'idle' && (newName || newTicker || file) && (
              <div className="status info">{validation}</div>
            )}

            {phase.kind === 'pending' && (
              <div className="status info">
                Transaction pending…{' '}
                <a href={`${explorerBase}/tx/${phase.hash}`} target="_blank" rel="noreferrer">
                  view on Blockscout
                </a>
              </div>
            )}
            {phase.kind === 'success' && (
              <div className="status success">
                Skin changed! 🦎{' '}
                <a href={`${explorerBase}/tx/${phase.hash}`} target="_blank" rel="noreferrer">
                  view the transaction
                </a>
              </div>
            )}
            {phase.kind === 'error' && (
              <div className="status error">{phase.message}</div>
            )}
          </form>
        ) : (
          <p className="burn-note" style={{ marginTop: 16 }}>
            {wrongNetwork
              ? `You're connected to the wrong network — switch to ${activeChain.name} (chain id ${activeChain.id}).`
              : 'Connect your wallet to change the token.'}
          </p>
        )}
      </div>
    </section>
  );
}
