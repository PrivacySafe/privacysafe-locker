// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-070: the only thing the issuer shares with the upload service. Public data
// only: issuer and origin names, the shared challenge context, the validity window
// and the public keys per class. Canonical bytes, so every client and the upload
// service can compare one SHA-256 digest; a per-client manifest would not match.
import {createHash, randomBytes} from 'node:crypto';
import {readFileSync, writeFileSync, renameSync, mkdirSync, openSync, fsyncSync, closeSync} from 'node:fs';
import {join} from 'node:path';
import {publicKey, challenge, MAX_CLASSES, TTL} from './policy.mjs';
const FIELDS = ['v', 'issuer', 'origin', 'context', 'not_before', 'not_after', 'classes'];
export const FILE = 'epoch-manifest.json';

export function canonical(m) {
  return Buffer.from(JSON.stringify({v: 1, issuer: m.issuer, origin: m.origin, context: m.context,
    not_before: m.not_before, not_after: m.not_after, classes: m.classes.map(c => ({cap: c.cap, key: c.key}))}));
}
export const digest = m => createHash('sha256').update(canonical(m)).digest('base64url');

// Strict parse: any extra field (for example anything resembling private key material)
// makes the manifest invalid. Fail closed.
export function parse(bytes) {
  let m; try { m = JSON.parse(bytes.toString('utf8')); } catch { throw Error('Invalid manifest'); }
  if (!m || typeof m !== 'object' || Object.keys(m).join() !== FIELDS.join() || m.v !== 1) throw Error('Invalid manifest');
  if (!Number.isSafeInteger(m.not_before) || !Number.isSafeInteger(m.not_after) || m.not_after <= m.not_before || m.not_after - m.not_before > TTL) throw Error('Invalid window');
  const context = Buffer.from(m.context || '', 'base64url'); challenge(m.issuer, m.origin, context);
  if (!Array.isArray(m.classes) || m.classes.length < 1 || m.classes.length > MAX_CLASSES) throw Error('Invalid classes');
  let prev = 0;
  for (const c of m.classes) {
    if (!c || Object.keys(c).join() !== 'cap,key' || !Number.isSafeInteger(c.cap) || c.cap <= prev) throw Error('Invalid class');
    publicKey(Buffer.from(c.key, 'base64url')); prev = c.cap;
  }
  if (!canonical(m).equals(bytes)) throw Error('Non-canonical manifest');
  return m;
}

// The context is read back from the epoch's own challenge bytes (RFC 9577 layout).
export function fromIssuer(lab, {issuer, origin, notBefore = Date.now(), ttl = TTL}) {
  const c = lab.redemption.challenge(), at = 4 + Buffer.byteLength(issuer, 'ascii');
  if (c[at] !== 32) throw Error('Invalid challenge');
  const context = c.subarray(at + 1, at + 33);
  return {v: 1, issuer, origin, context: Buffer.from(context).toString('base64url'), not_before: notBefore, not_after: notBefore + ttl,
    classes: lab.redemption.directory().map(({cap, spki}) => ({cap, key: spki.toString('base64url')}))};
}

// Atomic publish: write, fsync, rename. Readable by the upload service, writable only by the issuer.
export function publish(dir, m) {
  mkdirSync(dir, {recursive: true, mode: 0o755});
  const tmp = join(dir, '.' + FILE + '.' + randomBytes(6).toString('hex')), bytes = canonical(m);
  writeFileSync(tmp, bytes, {mode: 0o644}); const fd = openSync(tmp, 'r'); fsyncSync(fd); closeSync(fd);
  renameSync(tmp, join(dir, FILE));
  const d = openSync(dir, 'r'); try { fsyncSync(d); } finally { closeSync(d); }
  return digest(m);
}
export const load = dir => parse(readFileSync(join(dir, FILE)));
