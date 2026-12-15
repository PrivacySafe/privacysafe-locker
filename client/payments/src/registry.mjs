// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The local asset registry. Nothing here is fetched: every id was checked by hand
// against the CoinGecko API specification (pro-api.json) and the network's own
// documentation. The ids are kept apart on purpose, because they differ:
//   cg       CoinGecko coin id (/simple/price, /coins/markets)
//   cgPlat   CoinGecko asset platform id (/simple/token_price/{id})
//   gt       GeckoTerminal network id (/onchain/...)
//   caip2    CAIP-2 chain id, or null where no namespace is registered
//   mint     token mint or contract, or null for a native coin
//   decimals smallest-unit exponent
//   verified false = the mint or decimals still need the owner's live check
//            (tools/market-data/verify-live.mjs); payment links with an amount
//            stay off until it is true.
// No entry carries a receiving address. Addresses come only from the person
// filling in their own card.

export const CIA_DISCLAIMER = '⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.';
export const CIA_PROFILE = 'https://privacysafe.social/@JohnKiriakou';

const CAIP = {
  btc: 'bip122:000000000019d6689c085ae165831e93',
  ltc: 'bip122:12a765e31ffd4059bada1e25190f6e98',
  doge: 'bip122:1a91e3dace36e2be3bf030a65679fe82',
  bch: 'bip122:000000000000000000651ef99cb9fcbe',
  eth: 'eip155:1',
  sol: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
  xrp: 'xrpl:0',
  ada: 'cip34:1-764824073'
};

// kind: the address family checked by validate.mjs.
// scheme: the payment link family built by uri.mjs (null = copy only).
export const ASSETS = [
  {id: 'btc', name: 'Bitcoin', symbol: 'BTC', kind: 'btc', scheme: 'bip21', cg: 'bitcoin', caip2: CAIP.btc, decimals: 8, color: '#F7931A'},
  {id: 'lightning', name: 'Lightning', symbol: 'BTC', kind: 'lightning', scheme: 'lightning', cg: 'bitcoin', caip2: null, decimals: 11, color: '#792EE5',
    note: 'Use a Lightning address (name@domain) or a single-use BOLT11 invoice.'},
  {id: 'bch', name: 'Bitcoin Cash', symbol: 'BCH', kind: 'bch', scheme: 'bip21', cg: 'bitcoin-cash', caip2: CAIP.bch, decimals: 8, color: '#0AC18E'},
  {id: 'xmr', name: 'Monero', symbol: 'XMR', kind: 'xmr', scheme: 'monero', cg: 'monero', caip2: null, decimals: 12, color: '#FF6600'},
  {id: 'zec', name: 'Zcash (shielded)', symbol: 'ZEC', kind: 'zec-shielded', scheme: 'zcash', cg: 'zcash', caip2: null, decimals: 8, color: '#F4B728'},
  {id: 'zec-t', name: 'Zcash (transparent)', symbol: 'ZEC', kind: 'zec-transparent', scheme: 'zcash', cg: 'zcash', caip2: null, decimals: 8, color: '#F4B728',
    note: 'Transparent Zcash payments are public, like Bitcoin. Shielded addresses offer more privacy.'},
  {id: 'ltc', name: 'Litecoin', symbol: 'LTC', kind: 'ltc', scheme: 'bip21', cg: 'litecoin', caip2: CAIP.ltc, decimals: 8, color: '#345D9D'},
  {id: 'doge', name: 'Dogecoin', symbol: 'DOGE', kind: 'doge', scheme: 'bip21', cg: 'dogecoin', caip2: CAIP.doge, decimals: 8, color: '#C2A633'},
  {id: 'eth', name: 'Ethereum', symbol: 'ETH', kind: 'evm', scheme: 'eip681', cg: 'ethereum', cgPlat: 'ethereum', gt: 'eth', caip2: CAIP.eth, chainId: 1, decimals: 18, color: '#627EEA'},
  {id: 'sol', name: 'Solana', symbol: 'SOL', kind: 'sol', scheme: 'solana', cg: 'solana', cgPlat: 'solana', gt: 'solana', caip2: CAIP.sol, decimals: 9, color: '#9945FF'},
  {id: 'ada', name: 'Cardano', symbol: 'ADA', kind: 'ada', scheme: 'cardano', cg: 'cardano', caip2: CAIP.ada, decimals: 6, color: '#0033AD'},
  {id: 'xrp', name: 'XRP', symbol: 'XRP', kind: 'xrp', scheme: null, cg: 'ripple', caip2: CAIP.xrp, decimals: 6, color: '#23292F'},
  {id: 'usdc-eth', name: 'USDC on Ethereum', symbol: 'USDC', chain: 'eth', kind: 'evm', scheme: 'eip681', cg: 'usd-coin', cgPlat: 'ethereum', gt: 'eth', caip2: CAIP.eth, chainId: 1,
    mint: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, verified: true, color: '#2775CA'},
  {id: 'usdc-sol', name: 'USDC on Solana', symbol: 'USDC', chain: 'sol', kind: 'sol', scheme: 'solana', cg: 'usd-coin', cgPlat: 'solana', gt: 'solana', caip2: CAIP.sol,
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', decimals: 6, verified: true, color: '#2775CA'},
  {id: 'usdt-eth', name: 'USDT on Ethereum', symbol: 'USDT', chain: 'eth', kind: 'evm', scheme: 'eip681', cg: 'tether', cgPlat: 'ethereum', gt: 'eth', caip2: CAIP.eth, chainId: 1,
    mint: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6, verified: true, color: '#26A17B'},
  {id: 'usdt-sol', name: 'USDT on Solana', symbol: 'USDT', chain: 'sol', kind: 'sol', scheme: 'solana', cg: 'tether', cgPlat: 'solana', gt: 'solana', caip2: CAIP.sol,
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', decimals: 6, verified: true, color: '#26A17B'},
  // AUDD: mint confirmed from PrivacySafe Payments (server.js, used in production
  // there, which reads decimals on chain). Decimals 6 is expected; verified stays
  // false until verify-live.mjs reads them on chain, so links carry no amount yet.
  {id: 'audd-sol', name: 'AUDD on Solana', symbol: 'AUDD', chain: 'sol', kind: 'sol', scheme: 'solana', cg: 'novatti-australian-digital-dollar', cgPlat: 'solana', gt: 'solana', caip2: CAIP.sol,
    mint: 'AUDDttiEpCydTm7joUMbYddm72jAWXZnCpPZtDoxqBSw', decimals: 6, verified: false, color: '#00843D'},
  // CIA: mint confirmed by the owner. Decimals 6 is the standard for tokens from its
  // launch platform; verified stays false until verify-live.mjs reads it on chain.
  {id: 'cia-sol', name: 'CIA (John Kiriakou Fan Community)', symbol: 'CIA', chain: 'sol', kind: 'sol', scheme: 'solana', cg: null, cgPlat: 'solana', gt: 'solana', caip2: CAIP.sol,
    mint: '2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump', decimals: 6, verified: false, color: '#1B2A41',
    disclaimer: CIA_DISCLAIMER, profile: CIA_PROFILE},
  {id: 'spl', name: 'Other Solana token', symbol: '', chain: 'sol', kind: 'sol', scheme: 'solana', cg: null, cgPlat: 'solana', gt: 'solana', caip2: CAIP.sol,
    mint: null, decimals: null, custom: true, color: '#14F195',
    note: 'Only add tokens you trust. Anyone can create a token with any name.'},
  {id: 'x402', name: 'x402 payment request', symbol: '', kind: 'x402', scheme: null, cg: null, caip2: null, decimals: null, color: '#111827',
    note: 'Share the details of a paid web resource. Locker never signs or pays for it.'},
  {id: 'other', name: 'Other payment method', symbol: '', kind: 'other', scheme: null, cg: null, caip2: null, decimals: null, color: '#6B7280'}
];

export const BY_ID = Object.freeze(Object.fromEntries(ASSETS.map(a => [a.id, Object.freeze(a)])));
export function asset(id) { return Object.prototype.hasOwnProperty.call(BY_ID, id) ? BY_ID[id] : null; }

// Known x402 assets, so a payment request can be shown in whole units.
export const X402_ASSETS = {
  'eip155:8453|0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913': {symbol: 'USDC', decimals: 6, network: 'Base'},
  'eip155:1|0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48': {symbol: 'USDC', decimals: 6, network: 'Ethereum'},
  'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp|EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': {symbol: 'USDC', decimals: 6, network: 'Solana'}
};
