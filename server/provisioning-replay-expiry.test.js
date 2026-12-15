/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// AUD-044: provisioning authorization is bound to this process (a random epoch, new on every start)
// and to one-time nonces that expire on a monotonic clock; nothing is kept on disk.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const P = require('./provisioning');
test('nonces expire in minutes on a monotonic clock; the epoch is random per process; no wall-clock windows', () => {
  assert.ok(P.NONCE_MS > 0 && P.NONCE_MS <= 300000, 'minutes, not days');
  const src = fs.readFileSync(path.join(__dirname, 'provisioning.js'), 'utf8');
  assert.match(src, /EPOCH = crypto\.randomBytes\(16\)/, 'a random epoch per process');
  assert.match(src, /process\.hrtime\.bigint\(\)/, 'a monotonic clock');
  assert.doesNotMatch(src, /issued_at|STARTED|REPLAY_DAYS|sealReplay/, 'no timestamps from the client, no startup-time boundary, no stored answers');
});
test('the server\'s periodic cleanup still runs the access cleanup; there are no earlier provisioning records to remove', () => {
  const src = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8'), body = src.slice(src.indexOf('function sweep()'), src.indexOf('sweep();', src.indexOf('function sweep()')));
  assert.match(body, /G\.cleanupGrants\(config\)/); assert.doesNotMatch(body, /provisioning/);
});
