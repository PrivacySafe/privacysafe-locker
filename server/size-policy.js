// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
// Binary units (KB = 1,024 bytes, as shown in the interface); all results are inclusive integer-byte limits.
// PLK3: 24 byte header, max 4096 metadata bytes + 16 byte tag,
// and a 16 byte AES-GCM tag for each 1 MiB data chunk.
const UNIT = Object.freeze({B:1, KB:1024, MB:1048576, GB:1073741824});
const CHUNK = 1048576;
const MAX_METADATA_BYTES = 4096;
function paddedSize(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 2147483648) throw Error('Invalid plaintext size');
  if (n <= 262144) return 262144;
  const step = 2 ** (Math.floor(Math.log2(n)) - 3);
  return Math.ceil(n / step) * step;
}
// exact: the advertised size is the plaintext limit itself (TEST deployments: 25 MB means
// 26,214,400 bytes). Otherwise one displayed unit of rounding headroom is allowed, as before.
function limits(value, unit, exact) {
  const scale = UNIT[unit];
  if (!scale || !Number.isSafeInteger(value) || value < 1) throw Error('Invalid displayed size');
  if (exact !== undefined && typeof exact !== 'boolean') throw Error('Invalid exact flag');
  const increment = exact ? 0 : unit === 'GB' ? 107374182 : scale;   // a tenth of a GB, as shown
  const shown = value * scale;
  const maxPlain = shown + increment;
  // Bound the output using the actual maximum PLK3 overhead, not a flat megabyte.
  const padded = paddedSize(maxPlain);
  const overhead = 24 + MAX_METADATA_BYTES + 16 + 16 * Math.ceil(padded / CHUNK);
  const maxCipher = padded + overhead;
  if (![shown, maxPlain, overhead, maxCipher].every(Number.isSafeInteger) || maxCipher > 2147483648)
    throw Error('Configured size exceeds the supported 2 GiB guard');
  return {shown, increment, maxPlain, padded, overhead, maxCipher};
}
// The largest plaintext whose padded, encrypted size fits maxCipher. Padding rounds up to a class, so
// near a class boundary this is well below maxCipher: under the 2 GiB guard it is 1920 MiB, because
// anything larger pads to 2 GiB and its records' overhead takes it just past the guard.
function plainFor(maxCipher) {
  const cipher = (n) => { const p = paddedSize(n); return p + 24 + MAX_METADATA_BYTES + 16 + 16 * Math.ceil(p / CHUNK); };
  if (!Number.isSafeInteger(maxCipher) || maxCipher < cipher(1)) return 0;
  let lo = 1, hi = 2147483648;
  if (cipher(hi) <= maxCipher) return hi;
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (cipher(mid) <= maxCipher) lo = mid; else hi = mid; }
  return lo;
}
// Stored objects are judged against the format's absolute ceiling (the 2 GiB guard plus the 4-byte
// envelope prefix), never against the current upload limit: lowering the limit for new uploads
// (for example switching to a TEST deployment) must not delete or hide existing, valid Lockers.
const STORED_CEILING = 2147483648 + 4;
function storedTooLarge(size) { return !Number.isSafeInteger(size) || size > STORED_CEILING; }
module.exports = {paddedSize, limits, plainFor, storedTooLarge, STORED_CEILING, UNIT, CHUNK};
