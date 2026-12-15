/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
/* Validate only public structural PSF/PLK3 dimensions. Never decrypt, inspect
 * encrypted metadata, or pretend ciphertext authentication is possible here.
 * Authentication happens only in the receiving browser with the share secret. */
const fs = require('node:fs');
const HEADER = 24;
const PREFIX = Buffer.from('PSF\0', 'binary');
const MAGIC = Buffer.from('PLK3', 'ascii');
const CHUNKS = new Set([1048576]);
function validHeader(header, totalBytes) {
  if (!Buffer.isBuffer(header) || header.length !== HEADER + 4 ||
      !header.subarray(0,4).equals(PREFIX) ||
      !header.subarray(4,8).equals(MAGIC) ||
      !Number.isSafeInteger(totalBytes) || totalBytes !== Math.floor(totalBytes) || totalBytes < 4+24+17)
    return false;
  const chunkSize = header.readUInt32BE(8);
  const metadataLength = header.readUInt32BE(12);
  const chunks = header.readUInt32BE(24);
  if (!CHUNKS.has(chunkSize) || metadataLength !== 4112 || chunks < 1 || chunks > 2048)
    return false;
  const afterHeader = totalBytes - (4+HEADER+metadataLength);
  const padded = afterHeader - 16 * chunks;
  if (padded < 262144 || padded > 2147483648 || require('./size-policy').paddedSize(padded) !== padded) return false;
  // Each record has a 16-byte AES-GCM tag. All records except the last have
  // exactly chunkSize plaintext bytes. The last must contain at least one byte.
  const min = (chunks-1)*chunkSize + 1 + 16*chunks;
  const max = chunks*chunkSize + 16*chunks;
  return afterHeader >= min && afterHeader <= max;
}
function validateFile(filePath) {
  const st=fs.lstatSync(filePath);
  if (!st.isFile() || st.isSymbolicLink()) return false;
  const fd=fs.openSync(filePath, 'r');
  try {
    const first=Buffer.alloc(28);
    if (fs.readSync(fd, first, 0, first.length, 0) !== first.length) return false;
    return validHeader(first, st.size);
  } finally { fs.closeSync(fd); }
}
module.exports={validHeader,validateFile};
