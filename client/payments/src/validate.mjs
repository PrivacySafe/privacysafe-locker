// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Address checks, done on this device with checksums. A valid checksum catches
// typos and most paste mistakes; it can't prove that an address belongs to the
// person on the card. Mainnet only: test networks are refused so nobody pays a
// test address by mistake.
import {bech32, bech32m, base58, base58xrp, base58xmr, createBase58check} from '@scure/base';
import {sha256} from '@noble/hashes/sha256';
import {keccak_256} from '@noble/hashes/sha3';
import {blake2b} from '@noble/hashes/blake2b';
import {ed25519} from '@noble/curves/ed25519';
import {secp256k1} from '@noble/curves/secp256k1';
import {ASSETS} from './registry.mjs';

const b58check = createBase58check(sha256);
const enc = new TextEncoder();
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const tryOr = (f, d = null) => { try { return f(); } catch { return d; } };

// Bitcoin family: base58check versions and bech32 prefixes.
const FAMILY = {
  btc: {b58: {0x00: 'P2PKH', 0x05: 'P2SH'}, hrp: 'bc'},
  ltc: {b58: {0x30: 'P2PKH', 0x32: 'P2SH', 0x05: 'P2SH (legacy)'}, hrp: 'ltc'},
  doge: {b58: {0x1e: 'P2PKH', 0x16: 'P2SH'}, hrp: null}
};
function segwit(addr, hrp) {
  const lower = addr.toLowerCase();
  if (addr !== lower && addr !== addr.toUpperCase()) return null;
  if (!lower.startsWith(hrp + '1')) return null;
  const v0 = tryOr(() => bech32.decode(lower)), v1 = v0 ? null : tryOr(() => bech32m.decode(lower));
  const d = v0 || v1; if (!d || d.prefix !== hrp || !d.words.length) return null;
  const ver = d.words[0], prog = tryOr(() => bech32.fromWords(d.words.slice(1)));
  if (!prog || ver > 16 || prog.length < 2 || prog.length > 40) return null;
  if (ver === 0 && !v0) return null;
  if (ver !== 0 && !v1) return null;
  if (ver === 0 && prog.length !== 20 && prog.length !== 32) return null;
  if (ver === 1 && prog.length !== 32) return null;
  return {value: lower, type: ver === 0 ? (prog.length === 20 ? 'P2WPKH' : 'P2WSH') : ver === 1 ? 'Taproot' : 'SegWit v' + ver};
}
function bitcoinish(kind, s) {
  const f = FAMILY[kind];
  if (f.hrp) { const w = segwit(s, f.hrp); if (w) return w; }
  if (!/^[1-9A-HJ-NP-Za-km-z]{25,35}$/.test(s)) return null;
  const raw = tryOr(() => b58check.decode(s));
  if (!raw || raw.length !== 21 || !(raw[0] in f.b58)) return null;
  return {value: s, type: f.b58[raw[0]]};
}

// Bitcoin Cash CashAddr (bitcoincash: prefix), checksum per the CashAddr spec.
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function cashPolymod(values) {
  let c = 1n;
  const G = [0x98f2bc8e61n, 0x79b76d99e2n, 0xf33e5fb3c4n, 0xae2eabe2a8n, 0x1e4f43e470n];
  for (const d of values) {
    const c0 = c >> 35n;
    c = ((c & 0x07ffffffffn) << 5n) ^ BigInt(d);
    for (let i = 0; i < 5; i++) if ((c0 >> BigInt(i)) & 1n) c ^= G[i];
  }
  return c ^ 1n;
}
function bch(s) {
  let t = s.toLowerCase();
  if (s !== t && s !== s.toUpperCase()) return null;
  if (!t.startsWith('bitcoincash:')) t = 'bitcoincash:' + t;
  const body = t.slice(12);
  if (!/^[qp][qpzry9x8gf2tvdw0s3jn54khce6mua7l]{41}$/.test(body)) return null;
  const words = Array.from(body, ch => CHARSET.indexOf(ch));
  const prefix = Array.from('bitcoincash', ch => ch.charCodeAt(0) & 31);
  if (cashPolymod([...prefix, 0, ...words]) !== 0n) return null;
  const payload = tryOr(() => bech32.fromWords(words.slice(0, -8)));
  if (!payload || payload.length !== 21 || (payload[0] & 7) !== 0 || (payload[0] >> 3) > 1) return null;
  return {value: t, type: payload[0] >> 3 ? 'P2SH' : 'P2PKH'};
}

// Ethereum: EIP-55 mixed-case checksum. All-lowercase input is accepted and
// returned in checksum form; wrong mixed case is a typo and is refused.
export function eip55(addr) {
  const lower = addr.slice(2).toLowerCase(), h = hex(keccak_256(enc.encode(lower)));
  let out = '0x';
  for (let i = 0; i < 40; i++) out += parseInt(h[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  return out;
}
function evm(s) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(s)) return null;
  const body = s.slice(2), sum = eip55(s);
  if (body !== body.toLowerCase() && body !== body.toUpperCase() && s !== sum) return null;
  if (/^0x0{40}$/i.test(s)) return null;
  return {value: sum, type: 'Account'};
}

// Solana (AUD-076): a base58 32-byte key. Locally we can only say the format is right:
// curve membership doesn't prove an account is a wallet, exists, or belongs to anyone.
// Refused, because they can never be someone's receiving wallet: keys off the ed25519
// curve (program-derived addresses, including token accounts), small-order keys, the
// well-known program and sysvar IDs, and every token mint in the registry.
const SOL_NOT_WALLET = new Set([
  '11111111111111111111111111111111', 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL', 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
  'ComputeBudget111111111111111111111111111111', 'Stake11111111111111111111111111111111111111', 'Vote111111111111111111111111111111111111111',
  'Config1111111111111111111111111111111111111', 'BPFLoader2111111111111111111111111111111111', 'BPFLoaderUpgradeab1e11111111111111111111111',
  'SysvarRent111111111111111111111111111111111', 'SysvarC1ock11111111111111111111111111111111', 'Sysvar1nstructions1111111111111111111111111',
  'SysvarRecentB1ockHashes11111111111111111111', 'SysvarStakeHistory1111111111111111111111111', 'SysvarEpochSchedu1e111111111111111111111111',
  'SysvarS1otHashes111111111111111111111111111', 'SysvarFees111111111111111111111111111111111',
  ...ASSETS.filter(a => a.chain === 'sol' && a.mint).map(a => a.mint)
]);
export function solanaKey(s) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return null;
  const raw = tryOr(() => base58.decode(s));
  if (!raw || raw.length !== 32) return null;
  return raw;
}
function sol(s) {
  const raw = solanaKey(s); if (!raw) return null;
  if (SOL_NOT_WALLET.has(s)) return {error: 'notwallet'};
  const pt = tryOr(() => ed25519.ExtendedPoint.fromHex(raw), null);
  if (!pt) return {error: 'offcurve'};
  if (pt.isSmallOrder()) return {error: 'notwallet'};
  return {value: s, type: 'Solana'};
}

// Cardano Shelley payment address on mainnet (CIP-19), bech32 "addr1".
function ada(s) {
  const t = s.toLowerCase();
  if (s !== t || !t.startsWith('addr1') || t.length > 120) return null;
  const d = tryOr(() => bech32.decode(t, 120)); if (!d || d.prefix !== 'addr') return null;
  const raw = tryOr(() => bech32.fromWords(d.words)); if (!raw) return null;
  const type = raw[0] >> 4, net = raw[0] & 15;
  if (net !== 1 || type > 7) return null;
  const want = type < 4 ? 57 : type < 6 ? null : 29;
  if (want && raw.length !== want) return null;
  if (!want && (raw.length < 30 || raw.length > 40)) return null;
  return {value: t, type: type < 4 ? 'Base' : type < 6 ? 'Pointer' : 'Enterprise'};
}

// XRP classic address (r...), base58 with the XRP alphabet and a double-SHA-256 checksum.
function xrp(s) {
  if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(s)) return null;
  const raw = tryOr(() => base58xrp.decode(s));
  if (!raw || raw.length !== 25 || raw[0] !== 0) return null;
  const sum = sha256(sha256(raw.slice(0, 21)));
  for (let i = 0; i < 4; i++) if (sum[i] !== raw[21 + i]) return null;
  return {value: s, type: 'Account'};
}
export function xrpTag(t) {
  if (t === '' || t == null) return '';
  const s = String(t).trim();
  if (!/^\d{1,10}$/.test(s) || Number(s) > 4294967295) return null;
  return String(Number(s));
}

// Monero: standard (4...), subaddress (8...), integrated (4..., 106 characters).
// Checksum: the first 4 bytes of Keccak-256 over the rest.
const XMR = {0x12: ['Standard', 69], 0x2a: ['Subaddress', 69], 0x13: ['Integrated', 77]};
function xmr(s) {
  if (!/^[48][1-9A-HJ-NP-Za-km-z]{94}$/.test(s) && !/^4[1-9A-HJ-NP-Za-km-z]{105}$/.test(s)) return null;
  const raw = tryOr(() => base58xmr.decode(s)); if (!raw) return null;
  const k = XMR[raw[0]]; if (!k || raw.length !== k[1]) return null;
  const sum = keccak_256(raw.slice(0, -4));
  for (let i = 0; i < 4; i++) if (sum[i] !== raw[raw.length - 4 + i]) return null;
  return {value: s, type: k[0]};
}

// Zcash. Transparent t1/t3 (base58check, two-byte prefix). Shielded: Sapling zs1
// (bech32) or a Unified Address u1 (bech32m over F4Jumble, ZIP-316) holding at
// least one shielded receiver.
function zecT(s) {
  if (!/^t[13][1-9A-HJ-NP-Za-km-z]{33}$/.test(s)) return null;
  const raw = tryOr(() => b58check.decode(s));
  if (!raw || raw.length !== 22 || raw[0] !== 0x1c || (raw[1] !== 0xb8 && raw[1] !== 0xbd)) return null;
  return {value: s, type: raw[1] === 0xb8 ? 'Transparent P2PKH' : 'Transparent P2SH'};
}
function personal(tag, i, j) { const p = new Uint8Array(16); p.set(enc.encode(tag)); p[13] = i; p[14] = j & 255; p[15] = j >> 8; return p; }
function H(i, u, len) { return blake2b(u, {dkLen: len, personalization: personal('UA_F4Jumble_H', i, 0)}); }
function G(i, u, len) {
  const out = new Uint8Array(len);
  for (let j = 0; j * 64 < len; j++) out.set(blake2b(u, {dkLen: 64, personalization: personal('UA_F4Jumble_G', i, j)}).slice(0, Math.min(64, len - j * 64)), j * 64);
  return out;
}
const xor = (a, b) => a.map((x, i) => x ^ b[i]);
export function f4jumble(m, inverse = false) {
  const lL = Math.min(64, Math.floor(m.length / 2)), lR = m.length - lL;
  if (!inverse) {
    const a = m.slice(0, lL), b = m.slice(lL);
    const x = xor(b, G(0, a, lR)), y = xor(a, H(0, x, lL)), d = xor(x, G(1, y, lR)), c = xor(y, H(1, d, lL));
    return Uint8Array.from([...c, ...d]);
  }
  const c = m.slice(0, lL), d = m.slice(lL);
  const y = xor(c, H(1, d, lL)), x = xor(d, G(1, y, lR)), a = xor(y, H(0, x, lL)), b = xor(x, G(0, a, lR));
  return Uint8Array.from([...a, ...b]);
}
function compact(raw, at) {
  const f = raw[at];
  if (f < 253) return [f, at + 1];
  if (f === 253 && at + 2 < raw.length) { const v = raw[at + 1] | raw[at + 2] << 8; return v >= 253 ? [v, at + 3] : null; }
  return null;
}
function zecShielded(s) {
  const t = s.toLowerCase(); if (s !== t) return null;
  if (t.startsWith('zs1')) {
    const d = tryOr(() => bech32.decode(t, 90));
    if (!d || d.prefix !== 'zs') return null;
    const raw = tryOr(() => bech32.fromWords(d.words));
    return raw && raw.length === 43 ? {value: t, type: 'Sapling'} : null;
  }
  if (!t.startsWith('u1') || t.length > 1000) return null;
  const d = tryOr(() => bech32m.decode(t, 1000)); if (!d || d.prefix !== 'u') return null;
  const jumbled = tryOr(() => bech32m.fromWords(d.words)); if (!jumbled || jumbled.length < 48) return null;
  const raw = f4jumble(jumbled, true), pad = raw.slice(-16);
  if (pad[0] !== 0x75 || pad.slice(1).some(x => x)) return null;
  // ZIP 316 (AUD-078): typecodes 0 P2PKH, 1 P2SH, 2 Sapling, 3 Orchard (known sizes);
  // 0xC0 to 0xFC are metadata, of which 0xE0 to 0xFC must be understood, so an address
  // carrying one is refused (Locker can't interpret it). Other unknown receivers are
  // allowed by the spec and ignored here. At least one Sapling or Orchard receiver is
  // required for "shielded"; an address that also has a transparent receiver is flagged.
  const SIZE = {0: 20, 1: 20, 2: 43, 3: 43}, seen = [];
  for (let at = 0, end = raw.length - 16; at < end;) {
    const tc = compact(raw, at); if (!tc) return null;
    const ln = compact(raw, tc[1]); if (!ln) return null;
    if (SIZE[tc[0]] !== undefined && SIZE[tc[0]] !== ln[0]) return null;
    if (tc[0] >= 0xE0 && tc[0] <= 0xFC) return null;
    if (tc[0] > 0xFC) return null;
    if (seen.length && tc[0] <= seen[seen.length - 1]) return null;
    seen.push(tc[0]); at = ln[1] + ln[0]; if (at > end) return null;
  }
  if (seen.includes(0) && seen.includes(1)) return null;
  if (!seen.includes(2) && !seen.includes(3)) return null;
  const transparent = seen.includes(0) || seen.includes(1);
  return {value: t, type: seen.includes(3) ? 'Unified (Orchard)' : 'Unified (Sapling)', transparent};
}

// Lightning: an address (LUD-16 name@domain; nothing is looked up) or a BOLT11
// invoice whose signature is checked here.
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
function lightningAddress(s) {
  const t = s.trim().toLowerCase().replace(/^lightning:/, '');
  const m = /^([a-z0-9._-]{1,64})@([^@]{4,253})$/.exec(t);
  return m && DOMAIN.test(m[2]) && !/\.onion$/.test(m[2]) ? {value: t, type: 'Lightning address'} : null;
}
function wordsToBytesPadded(words) {
  let acc = 0, bits = 0; const out = [];
  for (const w of words) { acc = (acc << 5) | w; bits += 5; while (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); } acc &= (1 << bits) - 1; }
  if (bits) out.push((acc << (8 - bits)) & 255);
  return Uint8Array.from(out);
}
const MULT = {m: 100000000n, u: 100000n, n: 100n, p: null};
export function decodeBolt11(s, now = Date.now()) {
  const t = String(s || '').trim().toLowerCase().replace(/^lightning:/, '');
  if (t.length > 2000 || !t.startsWith('ln')) return null;
  const d = tryOr(() => bech32.decode(t, 2000)); if (!d) return null;
  const m = /^ln(bc|tb|tbs|bcrt)(\d+[munp]?)?$/.exec(d.prefix);
  if (!m) return null;
  if (m[1] !== 'bc') return {error: 'network'};
  let msat = null;
  if (m[2]) {
    const n = /^(\d+)([munp]?)$/.exec(m[2]), v = BigInt(n[1]);
    if (n[1].length > 1 && n[1][0] === '0') return null;
    if (!n[2]) msat = v * 100000000000n;
    else if (n[2] === 'p') { if (v % 10n) return null; msat = v / 10n; }
    else msat = v * MULT[n[2]];
  }
  const w = d.words; if (w.length < 7 + 104) return null;
  const data = w.slice(0, -104), sigBytes = tryOr(() => bech32.fromWords(w.slice(-104)));
  if (!sigBytes || sigBytes.length !== 65 || sigBytes[64] > 3) return null;
  let ts = 0; for (let i = 0; i < 7; i++) ts = ts * 32 + data[i];
  const out = {type: 'BOLT11 invoice', msat, timestamp: ts, expiry: 3600, description: '', paymentHash: null, payee: null};
  for (let i = 7; i < data.length;) {
    if (i + 3 > data.length) return null;
    const tag = data[i], len = data[i + 1] * 32 + data[i + 2], v = data.slice(i + 3, i + 3 + len);
    if (v.length !== len) return null;
    i += 3 + len;
    if (tag === 1 && len === 52 && !out.paymentHash) out.paymentHash = hex(bech32.fromWords(v));
    else if (tag === 13 && !out.description) out.description = tryOr(() => new TextDecoder('utf-8', {fatal: true}).decode(bech32.fromWords(v)), '').slice(0, 640);
    else if (tag === 6) { let x = 0; for (const q of v) x = x * 32 + q; if (x <= 1e10) out.expiry = x; }
    else if (tag === 19 && len === 53) out.payee = hex(bech32.fromWords(v));
  }
  if (!out.paymentHash) return null;
  const hash = sha256(Uint8Array.from([...enc.encode(d.prefix), ...wordsToBytesPadded(data)]));
  const pub = tryOr(() => secp256k1.Signature.fromCompact(sigBytes.slice(0, 64)).addRecoveryBit(sigBytes[64]).recoverPublicKey(hash).toRawBytes(true));
  if (!pub) return null;
  if (out.payee && out.payee !== hex(pub)) return null;
  out.payee = hex(pub);
  out.expiresAt = (ts + out.expiry) * 1000;
  out.expired = now >= out.expiresAt;
  out.value = t;
  return out;
}
function lightning(s) {
  const a = lightningAddress(s); if (a) return a;
  return decodeBolt11(s);
}

const CHECK = {
  btc: s => bitcoinish('btc', s), ltc: s => bitcoinish('ltc', s), doge: s => bitcoinish('doge', s), bch,
  evm, sol, ada, xrp, xmr, 'zec-shielded': zecShielded, 'zec-transparent': zecT, lightning
};

// Returns {value, type, ...} for a valid address of the given kind, {error} for a
// recognizable mistake (wrong network, token account), or null.
export function checkAddress(kind, input) {
  if (typeof input !== 'string') return null;
  const s = input.trim().replace(/[​-‍﻿]/g, '');
  if (!s || s.length > 2000 || /\s/.test(s)) return null;
  const f = CHECK[kind]; if (!f) return null;
  return tryOr(() => f(s));
}

// What kind of address is this? Used to warn when someone pastes, say, a Bitcoin
// address into the Litecoin field.
export function guessKinds(input) {
  return Object.keys(CHECK).filter(k => { const r = checkAddress(k, input); return r && !r.error; });
}
