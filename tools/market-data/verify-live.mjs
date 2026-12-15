#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// For the owner, run by hand before launch: checks the CoinGecko subscription and
// compares the registry's token facts with CoinGecko's listing. CoinGecko and the
// registry are the only sources; nothing else is contacted. Reads the key from a
// file you name (never type the key on the command line), uses only the fixed
// request catalog in coingecko.mjs, writes nothing and never prints the key.
//   node verify-live.mjs /etc/privacysafe-locker/coingecko.key
//
// Exit status: 0 when everything matches; 1 when anything material differs or
// can't be confirmed (decimals, mint, a missing listing, a failed request); 2 for
// usage errors. A match means CoinGecko's metadata agrees with the registry. It is
// not a safety guarantee: it doesn't show that a token is legitimate, that its
// issuer stands behind it, or that a payment to it is safe.
import {readFileSync, statSync} from 'node:fs';
import {createClient, SOL_MINTS} from './coingecko.mjs';
import {decimalText} from './normalize.mjs';
import {ASSETS} from '../../client/payments/src/registry.mjs';

const file = process.argv[2];
if (!file) { console.error('Usage: node verify-live.mjs <key file>'); process.exit(2); }
let st; try { st = statSync(file); } catch { console.error('Key file not found.'); process.exit(2); }
if (st.mode & 0o077) { console.error('The key file must be mode 0400 or 0600.'); process.exit(2); }
const key = readFileSync(file, 'utf8').trim();
let c; try { c = createClient({transport: 'subscription', key}); } catch { console.error('The key file does not hold a usable key.'); process.exit(2); }
const v = x => x && typeof x === 'object' && 'n' in x ? x.n : x;
let material = 0;
// f returns {ok: true|false, text}; a thrown error counts as "could not confirm".
const step = async (name, f) => {
  try { const r = await f(); if (!r.ok) material++; console.log((r.ok ? 'match    ' : 'MISMATCH ') + name + ': ' + r.text); }
  catch (e) { material++; console.log('UNCHECKED ' + name + ': ' + (e && e.message || 'error')); }
};

await step('subscription (/key)', async () => {
  const k = await c.request('key');
  return {ok: true, text: 'plan ' + k.plan + ', ' + v(k.current_remaining_monthly_calls) + ' of ' + v(k.monthly_call_credit) + ' credits left, ' + v(k.rate_limit_request_per_minute) + ' per minute'};
});
await step('prices (/simple/price, the service\'s own request)', async () => {
  const r = await c.request('simplePrice');
  const missing = Object.keys(r).length ? ASSETS.filter(a => a.cg && !(r[a.cg] && decimalText(r[a.cg].usd))).map(a => a.cg) : ['all'];
  return {ok: !missing.length, text: missing.length ? 'no USD price for ' + [...new Set(missing)].join(', ') : 'a USD price for every registry coin'};
});
// Solana tokens with no CoinGecko coin id: decimals from the on-chain token record.
for (const a of ASSETS.filter(x => x.chain === 'sol' && x.mint && SOL_MINTS.includes(x.mint))) {
  await step(a.symbol + ' token record (/onchain/.../info)', async () => {
    const r = (await c.request('tokenInfo', a.mint)).data.attributes;
    const d = Number(v(r.decimals)), same = d === a.decimals && r.address === a.mint;
    return {ok: same, text: 'mint ' + r.address + ', decimals ' + d + (same ? ', as in the registry' : ' (registry: ' + a.mint + ', ' + a.decimals + ')') +
      '; mint authority ' + (r.mint_authority || 'none') + ', freeze authority ' + (r.freeze_authority || 'none')};
  });
}
// Registry coins on Solana: CoinGecko's Solana listing must name the same mint and decimals.
for (const a of ASSETS.filter(x => x.chain === 'sol' && x.cg && x.cg !== 'solana')) {
  await step(a.symbol + ' Solana listing (/coins/' + a.cg + ')', async () => {
    const r = await c.request('coinDetail', a.cg);
    const p = r.detail_platforms && r.detail_platforms.solana;
    if (!p) return {ok: false, text: 'CoinGecko lists no Solana mint for this coin'};
    const m = p.contract_address, d = Number(v(p.decimal_place)), same = m === a.mint && d === a.decimals;
    return {ok: same, text: 'mint ' + m + ', decimals ' + d + (same ? ', as in the registry' : ' (registry: ' + (a.mint || 'none') + ', ' + a.decimals + ')')};
  });
}
console.log(material ? material + ' item(s) differ or could not be confirmed. Fix the registry or investigate before launch.'
  : 'All checked items match CoinGecko\'s metadata. This is a metadata comparison, not a safety guarantee; "verified" in the registry stays the owner\'s decision.');
process.exitCode = material ? 1 : 0;
