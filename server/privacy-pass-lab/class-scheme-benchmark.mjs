// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-069 synthetic benchmark: compares authorization class schemes. No customer or
// production data. Size distribution is log-uniform and illustrative only.
//   node class-scheme-benchmark.mjs [ceilingMB]
import {performance} from 'node:perf_hooks';
import {classes, container} from './policy.mjs';
import size from '../size-policy.js';

const ceilingMB = Number(process.argv[2] || 100);
const ceiling = size.limits(ceilingMB, 'MB').maxCipher, maxPlain = size.limits(ceilingMB, 'MB').maxPlain;
const legacy = [...new Set([1,4,16,64,256,1024,2048].map(n => Math.min(n * 1048576, ceiling)))];
const cipherOf = plain => container(size.paddedSize(plain));
const files = Array.from({length: 10000}, (_, i) => cipherOf(Math.floor(Math.exp(Math.log(maxPlain) * i / 9999))));
const first = (list, c) => list.find(x => x >= c);

// Real upstream key generation cost (one RSA-4096 PSS key per class per epoch).
const {publicVerif: p} = await import('./vendor/privacypass-ts-0.9.0/lib/src/index.js');
let t = performance.now();
for (let i = 0; i < 5; i++) await p.Issuer.generateKey(p.BlindRSAMode.PSS, {modulusLength: 4096, publicExponent: new Uint8Array([1,0,1])});
const keygenMs = (performance.now() - t) / 5;

function measure(name, list, straddle) {
  const debits = files.map(c => first(list, c));
  const ratio = files.map((c, i) => debits[i] / c);
  // Entitlement sweep: 300 custom limits; every file valid under direct authorization
  // (cipher <= L) must stay authorizable.
  let blocked = 0, checked = 0, overGrant = 1;
  for (let k = 0; k < 300; k++) {
    const L = Math.floor(Math.exp(Math.log(300000) + (Math.log(ceiling) - Math.log(300000)) * k / 299));
    for (const c of files) {
      if (c > L) continue; checked++;
      const cap = first(list, c), i = list.indexOf(cap), prev = i > 0 ? list[i - 1] : 0;
      const allowed = cap <= L || (straddle && prev < L);
      if (!allowed) blocked++; else overGrant = Math.max(overGrant, cap / L);
    }
  }
  // Issuance anonymity: who could have requested this class in the same epoch.
  const counts = new Map(); debits.forEach(d => counts.set(d, (counts.get(d) || 0) + 1));
  const probs = [...counts.values()].map(n => n / files.length);
  const H = -probs.reduce((s, q) => s + q * Math.log2(q), 0), collide = probs.reduce((s, q) => s + q * q, 0);
  const set = N => Number((1 + (N - 1) * collide).toFixed(1));
  return {scheme: name, classes: list.length, manifestBytes: list.length * (392 + 12),
    keygenSecondsPerEpoch: Number((list.length * keygenMs / 1000).toFixed(2)),
    aggregateDebitToCipher: Number((debits.reduce((a, b) => a + b, 0) / files.reduce((a, b) => a + b, 0)).toFixed(3)),
    worstDebitToCipher: Number(Math.max(...ratio).toFixed(3)),
    entitlementBlocked: blocked, entitlementChecked: checked, maxOverGrantOfLimit: Number(overGrant.toFixed(3)),
    effectiveClasses: Number((2 ** H).toFixed(1)),
    sameClassIssuancesPerEpoch: {N20: set(20), N100: set(100), N1000: set(1000)}};
}
const rows = [measure('legacy powers of four (strict)', legacy, false)];
for (const g of [1, 2, 4, 8]) rows.push(measure(g + ' per doubling (straddle)', classes(ceiling, g), true));
console.log(JSON.stringify({ceilingMB, ceilingBytes: ceiling, keygenMsPerKey: Math.round(keygenMs),
  note: 'Synthetic log-uniform sizes; signing cost per issuance is one RSA-4096 blind signature in every scheme.', rows}, null, 1));
