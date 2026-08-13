/**
 * Launch branding — defined once, used everywhere.
 * The on-chain name/symbol/image are mutable after launch; these are the
 * values the token launches with, plus the site's fixed identity.
 */
export const TOKEN_NAME_AT_LAUNCH = 'Chameleon';
export const TOKEN_TICKER_AT_LAUNCH = 'CHMLN';
export const INITIAL_IMAGE = 'ipfs://<FILL_INITIAL_IMAGE_CID>';
export const TOTAL_SUPPLY = 1_000_000_000n * 10n ** 18n;
export const DOMAIN = 'chameleon.example';
export const X_HANDLE = '@yourhandle';
export const X_URL = `https://x.com/${X_HANDLE.replace(/^@/, '')}`;
export const TAGLINE =
  'The coin that changes its skin. Only this website never changes.';
