/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * ASN datasets: every accepted format, the compact installed copy (round trip and damage), and
 * longest-prefix resolution (more-specific routes of other origins, multi-origin prefixes).
 * Synthetic documentation prefixes and private-use-free example ASNs only. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const ASN = require('./asn'), N = require('./net-addr');
test('formats: range CSV (with quoted names), ip2asn, riswhois, pfx2as, plain', () => {
  const csv = ASN.parse('192.0.2.0,192.0.2.255,64496,"Example, Inc."\n198.51.100.0,198.51.100.127,64497,Other\n2001:db8::,2001:db8::ffff,64496,"Example, Inc."\n');
  assert.equal(csv.format, 'csv-range'); assert.equal(csv.entries, 3); assert.equal(csv.data.ipv6, 1);
  assert.equal(ASN.parse('192.0.2.0\t192.0.2.255\t64496\tUS\tExample\n').format, 'ip2asn');
  assert.equal(ASN.parse('% c\n64496\t192.0.2.0/24\t50\n').format, 'riswhois');
  const p = ASN.parse('192.0.2.0\t24\t64496_64497\n198.51.100.0\t24\t64498,64499\n');
  assert.equal(p.format, 'pfx2as'); assert.equal(p.entries, 1, 'an AS set is skipped'); assert.deepEqual(p.data.asns(4, 0), [64496, 64497]);
  assert.equal(ASN.parse('# x\n192.0.2.0/24 AS64496\n').format, 'plain');
});
test('the installed copy: compact, exact round trip, damage refused', () => {
  const text = ['% s', '64496\t198.51.100.0/22\t50', '64497\t198.51.101.0/24\t40', '64496\t2001:db8::/32\t30', '64499\t203.0.113.0/24\t10'].join('\n');
  const d = ASN.parse(text).data, buf = ASN.serialize(d), back = ASN.load(buf);
  assert.equal(back.count, 4); assert.deepEqual(ASN.resolve(back, 64496).ranges, ASN.resolve(d, 64496).ranges);
  assert.ok(buf.length < 200);
  assert.throws(() => ASN.load(buf.subarray(0, buf.length - 3)), /damaged/);
  assert.throws(() => ASN.load(Buffer.from('4 c0000200 c00002ff 64496\n')), /damaged|older release/);
});
test('resolution: other origins\' more-specific routes left out; own more-specific inside them kept', () => {
  const d = ASN.parse(['64496\t198.51.100.0/22\t9', '64497\t198.51.101.0/24\t9', '64496\t198.51.101.128/25\t9', '64498\t203.0.113.0/24\t9'].join('\n')).data;
  const r = ASN.resolve(d, 64496);
  const blocks = r.ranges.flatMap(N.cidrs).map((b) => b.text);
  assert.deepEqual(blocks, ['198.51.100.0/24', '198.51.101.128/25', '198.51.102.0/23']);
  assert.equal(r.excluded, 1); assert.deepEqual(ASN.resolve(d, 64499).ranges, []);
});
