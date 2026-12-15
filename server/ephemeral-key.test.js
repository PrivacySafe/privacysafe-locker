/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const E = require('./ephemeral-key');

test('addresses become short opaque fingerprints, never the address itself', () => {
  const now = Date.now(), a = E.opaque('203.0.113.7', now), b = E.opaque('203.0.113.8', now);
  assert.strictEqual(a, E.opaque('203.0.113.7', now), 'stable within the hour');
  assert.notStrictEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]{22}$/);
  for (const v of [a, b]) assert.ok(!/203|113|\./.test(v));
  assert.ok(!E.opaque('2001:db8::1', now).includes('2001'));
});
test('the key is replaced every hour, so old fingerprints no longer match', () => {
  const t0 = Date.now(), before = E.opaque('198.51.100.4', t0);
  const after = E.opaque('198.51.100.4', t0 + E.ROTATE_MS + 1);
  assert.notStrictEqual(before, after);
});
test('sweep removes expired entries on a timer', async () => {
  const m = new Map([['old', {until: 0}], ['live', {until: Date.now() + 60000}]]);
  const t = E.sweep(m, (v, now) => v.until <= now, 20);
  await new Promise((r) => setTimeout(r, 60)); clearInterval(t);
  assert.deepStrictEqual([...m.keys()], ['live']);
});
