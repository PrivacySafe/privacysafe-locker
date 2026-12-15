// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Self-built test vectors: signed BOLT11 invoices and ZIP-316 Unified Addresses made
// with test keys, plus sample addresses for every network. Tests only.
import {bech32, bech32m, base58xmr, base58, createBase58check} from '@scure/base';
import {sha256} from '@noble/hashes/sha256';
import {keccak_256} from '@noble/hashes/sha3';
import {secp256k1} from '@noble/curves/secp256k1';
import {f4jumble} from './src/validate.mjs';

export function bolt11({hrp = 'lnbc2500u', ts = 1700000000, expiry = 3600, desc = 'coffee', key = new Uint8Array(32).fill(1), tamper = false, payee = false} = {}) {
  const words = []; let t = ts; const tw = []; for (let i = 0; i < 7; i++) { tw.unshift(t % 32); t = Math.floor(t / 32); } words.push(...tw);
  const field = (type, w) => words.push(type, w.length >> 5, w.length & 31, ...w);
  field(1, bech32.toWords(new Uint8Array(32).fill(0xab)));
  field(13, bech32.toWords(new TextEncoder().encode(desc)));
  if (payee) field(19, bech32.toWords(secp256k1.getPublicKey(key, true)));
  const ex = []; for (let x = expiry; x > 0; x = Math.floor(x / 32)) ex.unshift(x % 32); field(6, ex);
  let acc = 0, bits = 0; const bytes = [];
  for (const w of words) { acc = (acc << 5) | w; bits += 5; while (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 255); } acc &= (1 << bits) - 1; }
  if (bits) bytes.push((acc << (8 - bits)) & 255);
  const hash = sha256(Uint8Array.from([...new TextEncoder().encode(hrp), ...bytes]));
  const sig = secp256k1.sign(hash, key);
  if (tamper) words[10] ^= 1;
  return bech32.encode(hrp, [...words, ...bech32.toWords(Uint8Array.from([...sig.toCompactRawBytes(), sig.recovery]))], false);
}

export function unifiedAddress(items) {
  const pad = new Uint8Array(16); pad[0] = 0x75;
  const raw = Uint8Array.from([...items.flatMap(([t, b]) => [t, b.length, ...b]), ...pad]);
  return bech32m.encode('u', bech32m.toWords(f4jumble(raw)), false);
}
const chk = createBase58check(sha256);
function xmrAddr(prefix, extra = 0) { const raw = new Uint8Array(1 + 64 + extra); raw[0] = prefix; raw.fill(9, 1); return base58xmr.encode(Uint8Array.from([...raw, ...keccak_256(raw).slice(0, 4)])); }
// One valid sample address per asset (none of them anyone's real receiving address
// except published specification examples).
export const SAMPLES = {
  btc: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
  bch: 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
  xmr: xmrAddr(0x13, 8),
  zec: unifiedAddress([[0, Array(20).fill(4)], [2, Array(43).fill(2)], [3, Array(43).fill(1)]]),
  'zec-t': chk.encode(Uint8Array.from([0x1c, 0xb8, ...new Uint8Array(20).fill(3)])),
  ltc: bech32.encode('ltc', [0, ...bech32.toWords(new Uint8Array(32).fill(7))]),
  doge: chk.encode(Uint8Array.from([0x1e, ...new Uint8Array(20).fill(7)])),
  eth: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
  'usdc-eth': '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', 'usdt-eth': '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
  sol: 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN', 'usdc-sol': 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN',
  'usdt-sol': 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN', 'cia-sol': 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN',
  'audd-sol': 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN', spl: 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN',
  ada: 'addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x',
  xrp: 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh',
  lightning: 'tips@example.org'
};
