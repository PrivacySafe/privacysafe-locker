/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The administrator's rules compiled for fast lookups: disjoint ranges sorted per address family,
 * each with its own end time, searched by bisection. Built only when a rule, the trusted networks
 * or the ASN dataset changes (or a timed rule ends), and replaced as a whole. A lookup checks the
 * range's end time itself, so an expired rule never applies, even before the next rebuild.
 * IPv4 uses plain numbers; IPv6 uses BigInt. */
'use strict';
const N = require('./net-addr');

// rules: [{ranges: [{fam, lo, hi}], expires: ms or null}]; trusted: [{fam, lo, hi}] (subtracted).
// Where rules overlap, the longest-lasting wins and permanent beats timed.
function compile(rules, trusted, now) {
  const byExp = new Map();
  for (const r of rules) {
    const e = r.expires === null ? Infinity : r.expires;
    if (e <= now) continue;
    if (!byExp.has(e)) byExp.set(e, []);
    byExp.get(e).push(...r.ranges);
  }
  const parts = []; let taken = N.merge(trusted || []);
  for (const e of [...byExp.keys()].sort((x, y) => y - x)) {
    const own = N.subtract(N.merge(byExp.get(e)), taken);
    taken = N.merge(taken.concat(own));
    for (const x of own) parts.push({fam: x.fam, lo: x.lo, hi: x.hi, expires: e});
  }
  const out = {4: null, 6: null, size: parts.length, built: now};
  for (const fam of [4, 6]) {
    const p = parts.filter((x) => x.fam === fam).sort((a, b) => (a.lo < b.lo ? -1 : a.lo > b.lo ? 1 : 0));
    if (fam === 4) out[4] = {lo: Float64Array.from(p, (x) => Number(x.lo)), hi: Float64Array.from(p, (x) => Number(x.hi)), exp: Float64Array.from(p, (x) => x.expires)};
    else out[6] = {lo: p.map((x) => x.lo), hi: p.map((x) => x.hi), exp: Float64Array.from(p, (x) => x.expires)};
  }
  return out;
}
// Is this address ({fam, n}) inside a range still in force at `now`?
function lookup(table, a, now) {
  const t = table && table[a.fam];
  if (!t || !t.lo.length) return false;
  const v = a.fam === 4 ? Number(a.n) : a.n;
  let lo = 0, hi = t.lo.length - 1, found = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (t.lo[mid] <= v) { found = mid; lo = mid + 1; } else hi = mid - 1; }
  return found >= 0 && v <= t.hi[found] && t.exp[found] > now;
}
// The compiled ranges as kernel elements (CIDR blocks with remaining seconds, 0 = permanent; and
// the end time in ms, null = permanent, for the web server's policy files).
function elements(table, now) {
  const out = [];
  for (const fam of [4, 6]) {
    const t = table[fam];
    for (let i = 0; i < t.lo.length; i++) {
      if (t.exp[i] <= now) continue;
      const timeout = t.exp[i] === Infinity ? 0 : Math.max(1, Math.ceil((t.exp[i] - now) / 1000));
      const end = t.exp[i] === Infinity ? null : t.exp[i];
      for (const b of N.cidrs({fam, lo: BigInt(t.lo[i]), hi: BigInt(t.hi[i])})) out.push({fam, text: b.text, timeout, end});
    }
  }
  return out;
}
module.exports = {compile, lookup, elements};
