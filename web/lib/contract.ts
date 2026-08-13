import type { Abi, Address } from 'viem';

/** Deployed Chameleon token address (set NEXT_PUBLIC_CONTRACT_ADDRESS after deploy). */
export const CONTRACT_ADDRESS = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ??
  '0x0000000000000000000000000000000000000000') as Address;

export const contractConfigured =
  CONTRACT_ADDRESS !== '0x0000000000000000000000000000000000000000';

/**
 * Optional: the block the contract was deployed at. Lets the "Latest changes"
 * feed stop scanning once it reaches the beginning of the token's history.
 */
export const DEPLOY_BLOCK = process.env.NEXT_PUBLIC_DEPLOY_BLOCK
  ? BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK)
  : 0n;

/** Minimal ABI covering everything the site reads, writes, and watches. */
export const chameleonAbi = [
  {
    type: 'function',
    name: 'name',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'symbol',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'imageURI',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'lastChangeAt',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'timeUntilNextChange',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'balanceOf',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'changeSkin',
    inputs: [
      { name: 'newName', type: 'string' },
      { name: 'newSymbol', type: 'string' },
      { name: 'newImageURI', type: 'string' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    name: 'SkinChanged',
    inputs: [
      { name: 'changer', type: 'address', indexed: true },
      { name: 'name', type: 'string', indexed: false },
      { name: 'symbol', type: 'string', indexed: false },
      { name: 'imageURI', type: 'string', indexed: false },
      { name: 'burned', type: 'uint256', indexed: false },
      { name: 'timestamp', type: 'uint256', indexed: false },
    ],
    anonymous: false,
  },
] as const satisfies Abi;

export const skinChangedEvent = chameleonAbi.find(
  (item) => item.type === 'event' && item.name === 'SkinChanged',
)!;
