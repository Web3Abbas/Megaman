'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePublicClient, useWatchContractEvent } from 'wagmi';
import { activeChain } from '@/app/wagmi';
import {
  chameleonAbi,
  CONTRACT_ADDRESS,
  contractConfigured,
  DEPLOY_BLOCK,
} from '@/lib/contract';
import { ipfsToHttp } from '@/lib/ipfs';
import { formatTokenAmount, relativeTime, shortAddress } from '@/lib/format';

const explorerBase = activeChain.blockExplorers?.default.url ?? '';

/** One rendered SkinChanged entry. */
interface SkinChange {
  key: string; // txHash-logIndex
  changer: string;
  name: string;
  symbol: string;
  imageURI: string;
  burned: bigint;
  timestamp: bigint;
  txHash: string;
  blockNumber: bigint;
}

// Robinhood Chain mints blocks fast (sub-second when busy), and public RPCs cap
// eth_getLogs ranges — scan backwards in bounded chunks per "load more" click.
const CHUNK_BLOCKS = 9_000n;
const CHUNKS_PER_LOAD = 20;
const PAGE_TARGET = 10;

/**
 * "Latest changes" feed: seeded from historical SkinChanged logs (viem getLogs
 * via the wagmi public client), kept live with useWatchContractEvent.
 */
export function ChangesFeed() {
  const client = usePublicClient({ chainId: activeChain.id });
  const [items, setItems] = useState<SkinChange[]>([]);
  const [oldestScanned, setOldestScanned] = useState<bigint | null>(null);
  const [loading, setLoading] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const seen = useRef(new Set<string>());

  const addItems = useCallback((incoming: SkinChange[], prepend: boolean) => {
    setItems((prev) => {
      const fresh = incoming.filter((i) => {
        if (seen.current.has(i.key)) return false;
        seen.current.add(i.key);
        return true;
      });
      if (fresh.length === 0) return prev;
      const next = prepend ? [...fresh, ...prev] : [...prev, ...fresh];
      return next.sort((a, b) =>
        a.blockNumber === b.blockNumber ? 0 : a.blockNumber > b.blockNumber ? -1 : 1,
      );
    });
  }, []);

  /** Scan older history: walks backwards chunk by chunk until it has a page. */
  const loadOlder = useCallback(async () => {
    if (!client || loading || exhausted || !contractConfigured) return;
    setLoading(true);
    try {
      let to = oldestScanned !== null ? oldestScanned - 1n : await client.getBlockNumber();
      const collected: SkinChange[] = [];
      let chunksUsed = 0;

      while (to >= DEPLOY_BLOCK && chunksUsed < CHUNKS_PER_LOAD && collected.length < PAGE_TARGET) {
        const from = to > CHUNK_BLOCKS + DEPLOY_BLOCK ? to - CHUNK_BLOCKS : DEPLOY_BLOCK;
        const logs = await client.getContractEvents({
          address: CONTRACT_ADDRESS,
          abi: chameleonAbi,
          eventName: 'SkinChanged',
          fromBlock: from,
          toBlock: to,
        });
        for (const log of logs) {
          const { changer, name, symbol, imageURI, burned, timestamp } = log.args;
          if (!changer || !name || !symbol || !imageURI) continue;
          collected.push({
            key: `${log.transactionHash}-${log.logIndex}`,
            changer,
            name,
            symbol,
            imageURI,
            burned: burned ?? 0n,
            timestamp: timestamp ?? 0n,
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
          });
        }
        setOldestScanned(from);
        if (from === DEPLOY_BLOCK || from === 0n) {
          setExhausted(true);
          break;
        }
        to = from - 1n;
        chunksUsed++;
      }

      addItems(collected, false);
    } catch {
      // RPC hiccup — leave the feed as-is; the user can retry with "load more".
    } finally {
      setLoading(false);
    }
  }, [client, loading, exhausted, oldestScanned, addItems]);

  // Initial history load.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (bootstrapped.current || !client) return;
    bootstrapped.current = true;
    void loadOlder();
  }, [client, loadOlder]);

  // Live updates: prepend new SkinChanged events as they land.
  useWatchContractEvent({
    address: CONTRACT_ADDRESS,
    abi: chameleonAbi,
    eventName: 'SkinChanged',
    chainId: activeChain.id,
    enabled: contractConfigured,
    poll: true,
    pollingInterval: 4000,
    onLogs(logs) {
      const mapped = logs.flatMap((log): SkinChange[] => {
        const { changer, name, symbol, imageURI, burned, timestamp } = log.args;
        if (!changer || !name || !symbol || !imageURI || log.blockNumber === null) return [];
        return [
          {
            key: `${log.transactionHash}-${log.logIndex}`,
            changer,
            name,
            symbol,
            imageURI,
            burned: burned ?? 0n,
            timestamp: timestamp ?? 0n,
            txHash: log.transactionHash ?? '',
            blockNumber: log.blockNumber,
          },
        ];
      });
      addItems(mapped, true);
    },
  });

  return (
    <section id="changes">
      <h2>Latest changes</h2>
      <div className="feed">
        {items.length === 0 && (
          <div className="card feed-empty">
            {contractConfigured
              ? loading
                ? 'Scanning the chain for skin changes…'
                : 'No skin changes found yet. Be the first. 🦎'
              : 'The feed lights up once the token is deployed.'}
          </div>
        )}
        {items.map((item) => (
          <div className="feed-item" key={item.key}>
            {item.imageURI ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ipfsToHttp(item.imageURI)} alt={item.name} loading="lazy" />
            ) : (
              <div className="thumb-fallback">🦎</div>
            )}
            <div className="meta">
              <div className="title">
                {item.name} <span className="sym">${item.symbol}</span>
              </div>
              <div className="sub">
                <span>
                  by{' '}
                  <a
                    href={`${explorerBase}/address/${item.changer}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {shortAddress(item.changer)}
                  </a>
                </span>
                <span>burned {formatTokenAmount(item.burned)}</span>
                <span>{relativeTime(item.timestamp)}</span>
                <a href={`${explorerBase}/tx/${item.txHash}`} target="_blank" rel="noreferrer">
                  tx ↗
                </a>
              </div>
            </div>
          </div>
        ))}
        {items.length > 0 && !exhausted && (
          <button className="secondary" onClick={() => void loadOlder()} disabled={loading}>
            {loading ? 'Loading…' : 'Load older changes'}
          </button>
        )}
      </div>
    </section>
  );
}
