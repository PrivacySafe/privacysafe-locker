// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Community market-update formatter. Reads only the public market file (a path or
// stdin), needs no key, makes no network request and posts nothing. Prints the text
// for a person to review and post themselves. Missing metrics say "unavailable";
// pool-specific or locally calculated changes say so.
//   node format-update.mjs /opt/privacysafe-locker/public-data/market-prices.json
import {fileURLToPath} from 'node:url';
import {realpathSync, readFileSync} from 'node:fs';
import {readPrices} from '../../client/payments/src/prices.mjs';

export const TEMPLATE = "🕵️ #Crypto Coin Fan Community Update\n\n$CIA Price: {{price_usd}} USD\n\n1 Hour Change: {{change_1h}}\n6 Hour Change: {{change_6h}}\n24 Hour Change: {{change_24h}}\n\n$CIA Market Cap: {{market_cap_usd}} USD\nLiquidity: {{liquidity_usd}} USD\n\n2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump\n\nMarket data updated: {{updated_at}}\n\nData by CoinGecko API\n\n#Solana #blockchain #cryptocurrency\n\n⚠️ Disclaimer: This coin was named after @JohnKiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.";

const NA = 'unavailable';
const pct = (v, scope) => v === undefined ? NA : (v > 0 ? '+' : '') + v.toFixed(2) + '%' + (scope === 'pool' ? ' (top pool)' : scope === 'local' ? ' (calculated from recorded prices)' : '');
const usd = v => v === undefined ? NA : Math.round(v).toLocaleString('en-US');
const when = t => new Date(t * 1000).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

export function formatUpdate(fileText, id = 'cia-sol') {
  const d = readPrices(fileText); if (!d) throw Error('Not a valid market-prices.json');
  const a = d.assets[id] || {};
  const values = {price_usd: a.p && a.p.usd || NA, change_1h: pct(a.c1, a.c1s), change_6h: pct(a.c6, a.c6s), change_24h: pct(a.c24),
    market_cap_usd: usd(a.mc), liquidity_usd: usd(a.liq), updated_at: a.t ? when(a.t) : NA};
  return TEMPLATE.replace(/\{\{(\w+)\}\}/g, (_, k) => values[k]);
}
if (isMain()) process.stdout.write(formatUpdate(readFileSync(process.argv[2] || 0, 'utf8')) + '\n');

// True when this file was run directly (works with spaces and symbolic links in the path).
function isMain() { try { return !!process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); } catch { return false; } }
