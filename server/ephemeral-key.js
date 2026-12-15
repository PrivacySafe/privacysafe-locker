/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Rate limits need to recognize a repeat visitor for a short time, but must not keep
// their address. opaque(address) returns a keyed fingerprint (HMAC-SHA-256 with a
// random key that lives only in this process's memory and is replaced every hour), so
// the address itself is never stored, not even in memory, and an old fingerprint can't
// be linked to an address once its key is gone. Restarting the server forgets all.
'use strict';
const crypto = require('crypto');
const ROTATE_MS = 60 * 60 * 1000;
let key = crypto.randomBytes(32), born = Date.now();

function opaque(address, now) {
  now = now || Date.now();
  if (now - born >= ROTATE_MS) { key.fill(0); key = crypto.randomBytes(32); born = now; }
  return crypto.createHmac('sha256', key).update(String(address || 'unknown')).digest('base64url').slice(0, 22);
}
// Deletes expired entries from a Map of {..., until} or {start} records every few minutes.
function sweep(map, expired, everyMs) {
  const t = setInterval(() => { const now = Date.now(); for (const [k, v] of map) if (expired(v, now)) map.delete(k); }, everyMs || 5 * 60 * 1000);
  if (t.unref) t.unref();
  return t;
}
module.exports = {opaque, sweep, ROTATE_MS};
