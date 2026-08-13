/**
 * Turn an `ipfs://<CID>[/path]` URI into a fetchable HTTPS gateway URL.
 * Uses the configured gateway (Pinata dedicated gateway recommended) and
 * falls back to the public ipfs.io gateway. Non-IPFS URIs pass through.
 */
const GATEWAY = (
  process.env.NEXT_PUBLIC_IPFS_GATEWAY ?? 'https://ipfs.io/ipfs/'
).replace(/\/?$/, '/');

export function ipfsToHttp(uri: string): string {
  if (!uri) return uri;
  if (uri.startsWith('ipfs://')) {
    return `${GATEWAY}${uri.slice('ipfs://'.length).replace(/^ipfs\//, '')}`;
  }
  return uri;
}
