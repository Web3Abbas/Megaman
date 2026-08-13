import { formatUnits } from 'viem';

/** 0x1234…abcd */
export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Human-friendly token amount: trims to at most 4 decimal places, adds thousands separators. */
export function formatTokenAmount(amount: bigint, decimals = 18): string {
  const raw = formatUnits(amount, decimals);
  const [whole, frac = ''] = raw.split('.');
  const wholeFmt = BigInt(whole).toLocaleString('en-US');
  const fracTrimmed = frac.slice(0, 4).replace(/0+$/, '');
  return fracTrimmed ? `${wholeFmt}.${fracTrimmed}` : wholeFmt;
}

/** "3m ago" style relative time from a unix-seconds timestamp. */
export function relativeTime(unixSeconds: number | bigint): string {
  const then = Number(unixSeconds) * 1000;
  const diff = Date.now() - then;
  const s = Math.max(0, Math.floor(diff / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

/** mm:ss for the cooldown countdown. */
export function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
