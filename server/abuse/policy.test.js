/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const P = require('./policy'), N = require('./net-addr');
test('abuse.conf: defaults are safe, and settings that would keep data do not exist', () => {
  const c = P.settings({});
  assert.equal(c.backend, 'nftables'); assert.equal(c.scope, 'locker'); assert.equal(c.automatic_blocking, true);
  assert.ok(c.levels_seconds.every((x) => x <= 86400), 'no automatic block can last more than 24 hours');
  assert.equal(P.settings({scope: 'locker-ports'}).scope, 'locker', 'the name used before 14h still works');
  assert.deepEqual(P.settings({kernel: {escalate_per_second: 5, escalate_burst: 9}}).kernel.new_connections_per_second, 30, 'retired settings of 14g are accepted and ignored');
  assert.deepEqual(P.settings({destination_addresses: ['192.0.2.1', '2001:db8::1']}).destination_addresses, ['192.0.2.1', '2001:db8::1']);
  for (const bad of [{retain_expired_ips: true}, {persistent_automatic_blocks: true}, {log_visitor_ips: true}, {automatic_asn_blocking: true}, {automatic_network_blocking: true},
    {levels_seconds: [3600, 3600, 3600, 86400, 86401]}, {levels_seconds: [600, 300, 900, 900, 900]}, {destination_addresses: ['127.0.0.1']}, {destination_addresses: ['nope']}, {kernel: {made_up: 1}}, {policy_dir: 'rel'}, {backend: 'cloud'}, {scope: 'world'}, {ports: []},
    {thresholds: {'request-flood': {events: 1}}}, {thresholds: {'made-up': {}}}, {events_socket: 'relative.sock'}, {state_dir: '/var/../etc'}, {asn_update_url: 'http://x'}])
    assert.throws(() => P.settings(bad), JSON.stringify(bad));
});
test('addresses: strict parsing, mapped IPv6, ranges', () => {
  assert.equal(N.address('::ffff:192.0.2.1').text, '192.0.2.1');
  for (const bad of ['192.0.2.01', '192.0.2', '1.2.3.4/24', 'fe80::1%eth0', '2001:db8::g', '', '192.0.2.1, 198.51.100.1']) assert.equal(N.address(bad), null, bad);
  assert.equal(N.network('192.0.2.1/24'), null); assert.equal(N.network('192.0.2.0/24').text, '192.0.2.0/24');
  assert.deepEqual(N.subtract([N.network('198.51.100.0/24')], [N.network('198.51.100.128/25')]).flatMap(N.cidrs).map((x) => x.text), ['198.51.100.0/25']);
  assert.ok(N.special(N.network('127.0.0.0/8')) && N.special(N.network('::1')) && !N.special(N.network('192.0.2.0/24')));
});
