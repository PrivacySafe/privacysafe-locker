/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Local ASN-to-prefix data for administrator ASN blocks. The dataset is a file the administrator
 * installs (or a scheduled update fetches, independently of any visitor); a visitor's address is
 * never looked up anywhere. Accepted formats, detected per file:
 *   - ip2asn TSV (iptoasn.com, from RouteViews): start  end  ASN  country  name
 *   - range CSV (ip-location-db asn-ipv4.csv / asn-ipv6.csv, from RouteViews and DB-IP):
 *     start,end,ASN,organization
 *   - RIPE RIS riswhois dumps: ASN  prefix  seen-by   ('%' comments)
 *   - CAIDA RouteViews pfx2as: address  length  ASN   (ASN may be a multi-origin list 1_2 or set 1,2)
 *   - plain: prefix ASN   (one per line, '#' comments)
 * Validation is all or nothing: a file that is too big, has too many bad lines or too few
 * prefixes is refused and the last usable dataset stays in force.
 *
 * Kept compactly (a full routing table, about 500,000 ranges, takes about 10 MB): per address
 * family, typed arrays of range starts, ends and first origin ASN, sorted by start, plus an index
 * by ASN and a small table for the rare multi-origin entries. Organization names are not kept. */
'use strict';
const N = require('./net-addr');
const ASN_RE = /^(?:AS)?([0-9]{1,10})$/i;
const LIMITS = {maxBytes: 256 * 1048576, maxEntries: 4000000, maxBadRatio: 0.001};
const MAGIC = 'PSLASN2\n';
const M64 = (1n << 64n) - 1n;

function reserved(n) { return n === 0 || n === 23456 || (n >= 64512 && n <= 65535) || n >= 4200000000; }
// "AS64496" or "64496" -> 64496; refuses 0, AS_TRANS, private-use and reserved numbers.
function asnOf(text) {
  const m = ASN_RE.exec(String(text || '').trim());
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n <= 4294967295 && !reserved(n) ? n : null;
}

// The compact dataset. v4: Uint32Array lo, hi, asn. v6: BigUint64Array lo/hi as two halves each
// (lh, ll, hh, hl), Uint32Array asn. multi: Map "fam:index" -> [asn, ...] for multi-origin entries.
class Dataset {
  constructor(v4, v6, multi) {
    this.v4 = v4; this.v6 = v6; this.multi = multi || new Map();
    this.count = v4.lo.length + v6.asn.length; this.ipv4 = v4.lo.length; this.ipv6 = v6.asn.length;
    this._index = null;
  }
  lo(fam, i) { return fam === 4 ? BigInt(this.v4.lo[i]) : (this.v6.lh[i] << 64n) | this.v6.ll[i]; }
  hi(fam, i) { return fam === 4 ? BigInt(this.v4.hi[i]) : (this.v6.hh[i] << 64n) | this.v6.hl[i]; }
  asns(fam, i) { return this.multi.get(fam + ':' + i) || [(fam === 4 ? this.v4 : this.v6).asn[i]]; }
  size(fam) { return fam === 4 ? this.v4.lo.length : this.v6.asn.length; }
  // Entries of one ASN: [{fam, i}], from an index built on first use (counting sort by ASN).
  of(asn) {
    if (!this._index) {
      const counts = new Map(), add = (a) => counts.set(a, (counts.get(a) || 0) + 1);
      for (const fam of [4, 6]) for (let i = 0; i < this.size(fam); i++) for (const a of this.asns(fam, i)) add(a);
      const start = new Map(); let off = 0;
      for (const [a, c] of counts) { start.set(a, [off, 0]); off += c; }
      const famArr = new Uint8Array(off), idx = new Uint32Array(off);
      for (const fam of [4, 6]) for (let i = 0; i < this.size(fam); i++) for (const a of this.asns(fam, i)) { const s = start.get(a); famArr[s[0] + s[1]] = fam; idx[s[0] + s[1]] = i; s[1]++; }
      this._index = {start, famArr, idx};
    }
    const s = this._index.start.get(asn); if (!s) return [];
    const out = []; for (let k = s[0]; k < s[0] + s[1]; k++) out.push({fam: this._index.famArr[k], i: this._index.idx[k]});
    return out;
  }
  // First index whose start is >= v (bisection; starts are sorted).
  firstFrom(fam, v) {
    let lo = 0, hi = this.size(fam);
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.lo(fam, mid) < v) lo = mid + 1; else hi = mid; }
    return lo;
  }
}

// Build a Dataset from parsed rows (arrays of numbers / BigInts), sorted by start.
function build(r4, r6) {
  const o4 = Array.from({length: r4.lo.length}, (_, i) => i).sort((a, b) => r4.lo[a] - r4.lo[b] || r4.hi[b] - r4.hi[a]);
  const o6 = Array.from({length: r6.lo.length}, (_, i) => i).sort((a, b) => (r6.lo[a] < r6.lo[b] ? -1 : r6.lo[a] > r6.lo[b] ? 1 : r6.hi[a] > r6.hi[b] ? -1 : r6.hi[a] < r6.hi[b] ? 1 : 0));
  const v4 = {lo: Uint32Array.from(o4, (i) => r4.lo[i]), hi: Uint32Array.from(o4, (i) => r4.hi[i]), asn: Uint32Array.from(o4, (i) => r4.asns[i][0])};
  const v6 = {lh: BigUint64Array.from(o6, (i) => r6.lo[i] >> 64n), ll: BigUint64Array.from(o6, (i) => r6.lo[i] & M64),
    hh: BigUint64Array.from(o6, (i) => r6.hi[i] >> 64n), hl: BigUint64Array.from(o6, (i) => r6.hi[i] & M64), asn: Uint32Array.from(o6, (i) => r6.asns[i][0])};
  const multi = new Map();
  o4.forEach((src, i) => { if (r4.asns[src].length > 1) multi.set('4:' + i, r4.asns[src]); });
  o6.forEach((src, i) => { if (r6.asns[src].length > 1) multi.set('6:' + i, r6.asns[src]); });
  return new Dataset(v4, v6, multi);
}

// Parse one dataset text. Returns {data, entries (count), bad, lines, format}.
function parse(text, opts) {
  const o = Object.assign({}, LIMITS, opts || {});
  if (typeof text !== 'string') throw Error('Dataset must be text');
  if (Buffer.byteLength(text) > o.maxBytes) throw Error('Dataset is larger than ' + Math.round(o.maxBytes / 1048576) + ' MB');
  const r4 = {lo: [], hi: [], asns: []}, r6 = {lo: [], hi: [], asns: []};
  let bad = 0, lines = 0, format = null, pos = 0;
  const push = (fam, lo, hi, asns) => { const r = fam === 4 ? r4 : r6; r.lo.push(fam === 4 ? Number(lo) : lo); r.hi.push(fam === 4 ? Number(hi) : hi); r.asns.push(asns); };
  while (pos < text.length) {
    let end = text.indexOf('\n', pos); if (end < 0) end = text.length;
    const line = text.slice(pos, end).replace(/\r$/, ''); pos = end + 1;
    if (!line.trim() || /^\s*[#%]/.test(line)) continue;
    lines++;
    if (lines > o.maxEntries) throw Error('Dataset has more than ' + o.maxEntries + ' entries');
    let e = null;
    try {
      const c = line.indexOf(',') > 0 && !/\s/.test(line.slice(0, line.indexOf(','))) ? line.split(',', 3) : null;
      const f = c ? null : line.trim().split(/\s+/);
      if (c && c.length === 3 && N.address(c[0]) && N.address(c[1]) && /^\d+$/.test(c[2])) {      // range CSV
        format = format || 'csv-range';
        const a = N.address(c[0]), b = N.address(c[1]), n = Number(c[2]);
        if (a.fam === b.fam && a.n <= b.n) e = n === 0 ? 'skip' : [a.fam, a.n, b.n, [n]];
      } else if (f && f.length >= 3 && N.address(f[0]) && N.address(f[1]) && /^\d+$/.test(f[2])) {  // ip2asn
        format = format || 'ip2asn';
        const a = N.address(f[0]), b = N.address(f[1]), n = Number(f[2]);
        if (a.fam === b.fam && a.n <= b.n) e = n === 0 ? 'skip' : [a.fam, a.n, b.n, [n]];
      } else if (f && f.length >= 2 && /^(AS)?\d+$/i.test(f[0]) && N.network(f[1], true)) {        // riswhois
        format = format || 'riswhois';
        const r = N.network(f[1], true); e = [r.fam, r.lo, r.hi, [Number(f[0].replace(/^AS/i, ''))]];
      } else if (f && f.length >= 3 && N.address(f[0]) && /^\d{1,3}$/.test(f[1])) {                // pfx2as
        format = format || 'pfx2as';
        const r = N.network(f[0] + '/' + f[1], true);
        if (f[2].includes(',')) e = 'skip';   // an AS set does not name one origin: not usable for blocking
        else if (r) e = [r.fam, r.lo, r.hi, f[2].split('_').map(Number)];
      } else if (f && f.length >= 2 && N.network(f[0], true) && ASN_RE.test(f[1])) {              // plain
        format = format || 'plain';
        const r = N.network(f[0], true); e = [r.fam, r.lo, r.hi, [Number(f[1].replace(/^AS/i, ''))]];
      } else if (f && f.length >= 2 && /^\{/.test(f[0])) e = 'skip';   // riswhois AS sets
    } catch (_) { e = null; }
    if (e === 'skip') continue;
    if (!e || !e[3].length || !e[3].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 4294967295)) { bad++; continue; }
    push(e[0], e[1], e[2], e[3]);
  }
  const data = build(r4, r6);
  return {data, entries: data.count, bad, lines, format};
}
// Accept or refuse a parsed dataset as a whole.
function validate(parsed, opts) {
  const o = Object.assign({minEntries: 1000}, LIMITS, opts || {});
  const d = parsed.data;
  if (!d.count) throw Error('Dataset has no usable prefixes');
  if (d.count < o.minEntries) throw Error('Dataset has only ' + d.count + ' usable prefixes (at least ' + o.minEntries + ' expected); refused');
  if (parsed.bad > Math.max(10, parsed.lines * o.maxBadRatio)) throw Error(parsed.bad + ' of ' + parsed.lines + ' lines could not be read; refused');
  if (!d.ipv4) throw Error('Dataset has no IPv4 prefixes; refused');
  return {entries: d.count, ipv4: d.ipv4, ipv6: d.ipv6, format: parsed.format, bad: parsed.bad};
}
// The installed copy: a header line and the typed arrays, as they are in memory.
function serialize(d) {
  const multi = [...d.multi.entries()];
  const head = Buffer.from(MAGIC + JSON.stringify({n4: d.ipv4, n6: d.ipv6, multi}) + '\n');
  const parts = [head, d.v4.lo, d.v4.hi, d.v4.asn, d.v6.lh, d.v6.ll, d.v6.hh, d.v6.hl, d.v6.asn].map((x) => Buffer.isBuffer(x) ? x : Buffer.from(x.buffer, x.byteOffset, x.byteLength));
  return Buffer.concat(parts);
}
function load(buf) {
  if (!Buffer.isBuffer(buf) || buf.toString('latin1', 0, MAGIC.length) !== MAGIC) throw Error('Installed dataset is damaged or from an older release: install it again');
  const nl = buf.indexOf(10, MAGIC.length);
  const h = JSON.parse(buf.toString('utf8', MAGIC.length, nl));
  let off = nl + 1;
  const take = (T, n) => { const bytes = n * T.BYTES_PER_ELEMENT; if (off + bytes > buf.length) throw Error('Installed dataset is damaged'); const copy = new T(n); Buffer.from(copy.buffer).set(buf.subarray(off, off + bytes)); off += bytes; return copy; };
  if (!Number.isSafeInteger(h.n4) || !Number.isSafeInteger(h.n6) || h.n4 < 0 || h.n6 < 0) throw Error('Installed dataset is damaged');
  const v4 = {lo: take(Uint32Array, h.n4), hi: take(Uint32Array, h.n4), asn: take(Uint32Array, h.n4)};
  const v6 = {lh: take(BigUint64Array, h.n6), ll: take(BigUint64Array, h.n6), hh: take(BigUint64Array, h.n6), hl: take(BigUint64Array, h.n6), asn: take(Uint32Array, h.n6)};
  if (off !== buf.length) throw Error('Installed dataset is damaged');
  for (let i = 0; i < h.n4; i++) if (v4.lo[i] > v4.hi[i]) throw Error('Installed dataset is damaged');
  return new Dataset(v4, v6, new Map(h.multi || []));
}
// The address space an ASN originates, honoring longest-prefix routing: a more specific
// announcement by another origin inside one of this ASN's prefixes is not this ASN's, so it is
// left out. A prefix announced by several origins (including this one) is included and reported.
function resolve(d, asn) {
  const own = d.of(asn).map(({fam, i}) => ({fam, i, lo: d.lo(fam, i), hi: d.hi(fam, i)}));
  if (!own.length) return {ranges: [], prefixes: {4: 0, 6: 0}, excluded: 0, multiOrigin: 0};
  const holes = []; let excluded = 0;
  for (const o of own) {
    // Entries inside o start at or after o.lo and no later than o.hi: one contiguous run.
    for (let j = d.firstFrom(o.fam, o.lo); j < d.size(o.fam); j++) {
      const lo = d.lo(o.fam, j); if (lo > o.hi) break;
      if (j === o.i) continue;
      const hi = d.hi(o.fam, j);
      if (hi > o.hi || hi - lo >= o.hi - o.lo || d.asns(o.fam, j).includes(asn)) continue;
      holes.push({fam: o.fam, lo, hi}); excluded++;
    }
  }
  // A more specific announcement by this ASN inside another origin's hole is its own again.
  const ownSpecific = [];
  if (holes.length) for (const o of own) for (const h of holes) if (o.fam === h.fam && o.hi - o.lo < h.hi - h.lo && o.lo >= h.lo && o.hi <= h.hi) ownSpecific.push(o);
  const ranges = N.merge(N.subtract(own, holes).concat(ownSpecific));
  return {ranges, prefixes: {4: own.filter((e) => e.fam === 4).length, 6: own.filter((e) => e.fam === 6).length},
    excluded, multiOrigin: own.filter((e) => d.asns(e.fam, e.i).length > 1).length};
}
// What an ASN block would cover, for the administrator to review before applying it.
function preview(d, asn, trusted, ageDays) {
  const r = resolve(d, asn);
  const blocks = r.ranges.flatMap(N.cidrs);
  return {asn: 'AS' + asn, ipv4_prefixes: r.prefixes[4], ipv6_prefixes: r.prefixes[6],
    ipv4_addresses: N.count(r.ranges, 4).toString(), ipv6_blocks: blocks.filter((b) => b.fam === 6).length,
    excluded_more_specific: r.excluded, multi_origin_prefixes: r.multiOrigin,
    dataset_age_days: ageDays === undefined ? null : Math.floor(ageDays),
    trusted_conflicts: (trusted || []).filter((t) => r.ranges.some((x) => N.overlaps(x, t))).map((t) => t.text)};
}
module.exports = {parse, validate, serialize, load, resolve, preview, asnOf, reserved, LIMITS, Dataset};
