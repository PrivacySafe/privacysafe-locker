/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * IP addresses and ranges for abuse protection: strict parsing, IPv4-mapped IPv6 folded to IPv4,
 * range arithmetic (merge, subtract, split into CIDR blocks) with BigInt. No lookups, no I/O. */
'use strict';
const net = require('net');
const BITS = {4: 32, 6: 128};
const MAX = {4: (1n << 32n) - 1n, 6: (1n << 128n) - 1n};

function v4int(s) { return s.split('.').reduce((a, o) => (a << 8n) + BigInt(Number(o)), 0n); }
function v6int(s) {
  // Expand '::' and an embedded IPv4 tail; net.isIPv6 has already validated the text.
  const m = s.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (m) { const n = v4int(m[2]); s = m[1] + ((n >> 16n).toString(16)) + ':' + ((n & 0xffffn).toString(16)); }
  let [head, rest] = s.split('::');
  const h = head ? head.split(':') : [], r = rest !== undefined ? (rest ? rest.split(':') : []) : null;
  const parts = r === null ? h : h.concat(Array(8 - h.length - r.length).fill('0'), r);
  if (parts.length !== 8) throw Error('bad IPv6');
  if (parts.some((p) => !/^[0-9a-f]{1,4}$/.test(p))) throw Error('bad IPv6');
  return parts.reduce((a, p) => (a << 16n) + BigInt(parseInt(p, 16)), 0n);
}
function toText(fam, n) {
  if (fam === 4) return [24n, 16n, 8n, 0n].map((sh) => String((n >> sh) & 255n)).join('.');
  const groups = []; for (let i = 7; i >= 0; i--) groups.push(((n >> BigInt(i * 16)) & 0xffffn).toString(16));
  // Compress the longest run of zero groups (RFC 5952).
  let best = -1, len = 0;
  for (let i = 0; i < 8;) { if (groups[i] !== '0') { i++; continue; } let j = i; while (j < 8 && groups[j] === '0') j++; if (j - i > len && j - i > 1) { best = i; len = j - i; } i = j; }
  if (best < 0) return groups.join(':');
  return groups.slice(0, best).join(':') + '::' + groups.slice(best + len).join(':');
}

// One address: {fam, n, text}. IPv4-mapped IPv6 (::ffff:a.b.c.d) becomes IPv4; zone ids are refused.
function address(text) {
  const s = String(text || '').trim();
  if (s.length > 64 || /[%\s]/.test(s)) return null;
  const k = net.isIP(s);
  if (k === 4) { if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(s) || s.split('.').some((o) => Number(o) > 255 || (o.length > 1 && o[0] === '0'))) return null; const n = v4int(s); return {fam: 4, n, text: toText(4, n)}; }
  if (k === 6) {
    let n; try { n = v6int(s.toLowerCase()); } catch (_) { return null; }
    if ((n >> 32n) === 0xffffn) { const v = n & MAX[4]; return {fam: 4, n: v, text: toText(4, v)}; }
    return {fam: 6, n, text: toText(6, n)};
  }
  return null;
}
// One address or CIDR range: {fam, lo, hi, len, text}. Host bits must be zero (strict) unless loose.
function network(text, loose) {
  const s = String(text || '').trim();
  const slash = s.indexOf('/');
  const a = address(slash < 0 ? s : s.slice(0, slash));
  if (!a) return null;
  const bits = BITS[a.fam];
  let len = bits;
  if (slash >= 0) {
    const p = s.slice(slash + 1);
    if (!/^\d{1,3}$/.test(p)) return null;
    len = Number(p);
    // An IPv4-mapped IPv6 prefix (::ffff:a.b.c.d/104) maps onto an IPv4 prefix.
    if (a.fam === 4 && net.isIP(s.slice(0, slash)) === 6) { if (len < 96) return null; len -= 96; }
    if (len > bits) return null;
  }
  const mask = len === 0 ? 0n : (MAX[a.fam] >> BigInt(bits - len)) << BigInt(bits - len);
  if (!loose && (a.n & ~mask & MAX[a.fam]) !== 0n) return null;
  const lo = a.n & mask, hi = lo | (MAX[a.fam] >> BigInt(len));
  return {fam: a.fam, lo, hi, len, text: len === bits ? toText(a.fam, lo) : toText(a.fam, lo) + '/' + len};
}
function special(r) {
  // Loopback, unspecified and link-local ranges carry local service traffic: never blocked.
  const blocks = r.fam === 4 ? ['127.0.0.0/8', '0.0.0.0/8', '169.254.0.0/16'] : ['::1/128', '::/128', 'fe80::/10'];
  return blocks.some((b) => overlaps(r, network(b)));
}
function overlaps(a, b) { return a.fam === b.fam && a.lo <= b.hi && b.lo <= a.hi; }
function contains(a, b) { return a.fam === b.fam && a.lo <= b.lo && b.hi <= a.hi; }
// Ranges: arrays of {fam, lo, hi}; merged and sorted per family.
function merge(ranges) {
  const out = [];
  for (const fam of [4, 6]) {
    const r = ranges.filter((x) => x.fam === fam).map((x) => ({fam, lo: x.lo, hi: x.hi})).sort((a, b) => (a.lo < b.lo ? -1 : a.lo > b.lo ? 1 : 0));
    for (const x of r) { const last = out.length && out[out.length - 1]; if (last && last.fam === fam && x.lo <= last.hi + 1n) { if (x.hi > last.hi) last.hi = x.hi; } else out.push({...x}); }
  }
  return out;
}
function subtract(ranges, holes) {
  let cur = merge(ranges); const h = merge(holes);
  for (const x of h) {
    const next = [];
    for (const r of cur) {
      if (r.fam !== x.fam || x.hi < r.lo || x.lo > r.hi) { next.push(r); continue; }
      if (x.lo > r.lo) next.push({fam: r.fam, lo: r.lo, hi: x.lo - 1n});
      if (x.hi < r.hi) next.push({fam: r.fam, lo: x.hi + 1n, hi: r.hi});
    }
    cur = next;
  }
  return cur;
}
// The smallest list of CIDR blocks covering exactly lo..hi.
function cidrs(r) {
  const bits = BITS[r.fam], out = [];
  let lo = r.lo;
  while (lo <= r.hi) {
    let size = 0;
    while (size < bits) {
      const s = BigInt(size + 1);
      if ((lo & ((1n << s) - 1n)) !== 0n || lo + (1n << s) - 1n > r.hi) break;
      size++;
    }
    out.push({fam: r.fam, lo, hi: lo + (1n << BigInt(size)) - 1n, len: bits - size, text: toText(r.fam, lo) + (size ? '/' + (bits - size) : '')});
    lo += 1n << BigInt(size);
    if (lo > MAX[r.fam]) break;
  }
  return out;
}
function count(ranges, fam) { return ranges.filter((r) => r.fam === fam).reduce((a, r) => a + (r.hi - r.lo + 1n), 0n); }
function rangeText(r) { return r.lo === r.hi ? toText(r.fam, r.lo) : toText(r.fam, r.lo) + '-' + toText(r.fam, r.hi); }
module.exports = {address, network, special, overlaps, contains, merge, subtract, cidrs, count, toText, rangeText, BITS, MAX};
