/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * ASN data measurements with a real routing dataset (not part of the package's data; pass the
 * files): parse and validate time, entries, installed size, load time, memory, resolution of large
 * ASNs, and lookups against the compiled administrator rules. Prints JSON.
 *   node tests/abuse/asn-bench.js asn-ipv4.csv asn-ipv6.csv */
'use strict';
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', '..', 'server', 'abuse');
const ASN = require(path.join(A, 'asn')), RG = require(path.join(A, 'ranges')), N = require(path.join(A, 'net-addr'));
const mb = (n) => Math.round(n / 1048576);
const t = () => Number(process.hrtime.bigint()) / 1e6;
const out = {files: process.argv.slice(2).map((f) => path.basename(f) + ' (' + mb(fs.statSync(f).size) + ' MB)')};
let t0 = t();
const text = process.argv.slice(2).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const parsed = ASN.parse(text);
out.parse_ms = Math.round(t() - t0);
out.validate = ASN.validate(parsed, {minEntries: 1000});
t0 = t(); const buf = ASN.serialize(parsed.data); out.serialize_ms = Math.round(t() - t0); out.installed_bytes = buf.length;
t0 = t(); const d = ASN.load(buf); out.load_ms = Math.round(t() - t0);
out.rss_mb_after_parse = mb(process.memoryUsage().rss);
const big = [13335, 16509, 8075, 15169, 4134, 3320, 7922];
out.resolve = {};
t0 = t(); d.of(1); out.index_build_ms = Math.round(t() - t0);
let rules = [];
for (const a of big) {
  const t1 = t(); const r = ASN.resolve(d, a);
  out.resolve['AS' + a] = {ms: Math.round(t() - t1), prefixes_v4: r.prefixes[4], prefixes_v6: r.prefixes[6], merged_ranges: r.ranges.length, excluded_more_specific: r.excluded, ipv4_addresses: N.count(r.ranges, 4).toString()};
  rules.push({ranges: r.ranges, expires: null});
}
t0 = t(); const table = RG.compile(rules, [], Date.now()); out.compile_ms = Math.round(t() - t0); out.compiled_ranges = table.size;
t0 = t(); const els = RG.elements(table, Date.now()); out.kernel_elements = els.length; out.elements_ms = Math.round(t() - t0);
let hits = 0; t0 = t();
for (let i = 0; i < 200000; i++) { const a = {fam: 4, n: BigInt((i * 2654435761) >>> 0)}; if (RG.lookup(table, a, Date.now())) hits++; }
out.lookup_microseconds = +((t() - t0) * 1000 / 200000).toFixed(2); out.lookup_hit_share = +(hits / 200000).toFixed(3);
out.peak_rss_mb = mb(process.resourceUsage().maxRSS * 1024);
console.log(JSON.stringify(out, null, 1));
