// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {bech32, bech32m, base58xmr, base58, createBase58check} from '@scure/base';
import {sha256} from '@noble/hashes/sha256';
import {keccak_256} from '@noble/hashes/sha3';
import {secp256k1} from '@noble/curves/secp256k1';
import {ed25519} from '@noble/curves/ed25519';
import * as P from './src/index.mjs';
import {f4jumble} from './src/validate.mjs';
import {ASSETS} from './src/registry.mjs';
import {bolt11, unifiedAddress} from './test-vectors.mjs';

const ok = (kind, s) => { const r = P.checkAddress(kind, s); assert.ok(r && !r.error, kind + ' should accept ' + s); return r; };
const no = (kind, s) => { const r = P.checkAddress(kind, s); assert.ok(!r || r.error, kind + ' should refuse ' + s); return r; };

test('registry: ids kept apart, no receiving addresses, CIA exact', () => {
  const ids = new Set();
  for (const a of ASSETS) {
    assert.ok(!ids.has(a.id)); ids.add(a.id);
    assert.ok(/^#[0-9A-F]{6}$/.test(a.color), a.id);
    for (const k of Object.keys(a)) assert.ok(!/address|payTo|receive/i.test(k), a.id + ' has ' + k);
  }
  for (const want of ['btc', 'lightning', 'bch', 'xmr', 'zec', 'zec-t', 'ltc', 'doge', 'eth', 'sol', 'ada', 'xrp', 'usdc-eth', 'usdc-sol', 'usdt-eth', 'usdt-sol', 'audd-sol', 'cia-sol', 'spl', 'x402', 'other']) assert.ok(ids.has(want), want);
  const cia = P.asset('cia-sol');
  assert.equal(cia.mint, '2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump');
  assert.equal(cia.disclaimer, '⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.');
  assert.equal(cia.profile, 'https://privacysafe.social/@JohnKiriakou');
  assert.equal(base58.decode(cia.mint).length, 32);
  for (const id of ['usdc-sol', 'usdt-sol', 'audd-sol']) assert.equal(base58.decode(P.asset(id).mint).length, 32);
  // Cross-checked with PrivacySafe Payments (server.js MINTS; tests/paid-access.mjs: USDC 6 decimals).
  assert.equal(P.asset('usdc-sol').mint, 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'); assert.equal(P.asset('usdc-sol').decimals, 6);
  assert.equal(P.asset('audd-sol').mint, 'AUDDttiEpCydTm7joUMbYddm72jAWXZnCpPZtDoxqBSw');
  for (const id of ['usdc-eth', 'usdt-eth']) assert.equal(P.eip55(P.asset(id).mint), P.asset(id).mint);
});

test('bitcoin family (BIP 173/350 and well-known vectors)', () => {
  assert.equal(ok('btc', 'BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4').type, 'P2WPKH');
  assert.equal(ok('btc', 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0').type, 'Taproot');
  assert.equal(ok('btc', '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2').type, 'P2PKH');
  assert.equal(ok('btc', '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy').type, 'P2SH');
  no('btc', '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN3');
  no('btc', 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx');
  no('btc', 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5');
  no('btc', 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqh2y7hd'); // v1 with bech32 checksum
  no('btc', 'BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7Kv8F3T4');
  assert.equal(ok('bch', 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a').type, 'P2PKH');
  assert.equal(ok('bch', 'qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a').value, 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a');
  no('bch', 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6b');
  const chk = createBase58check(sha256), body = new Uint8Array(20).fill(7);
  ok('ltc', chk.encode(Uint8Array.from([0x30, ...body])));
  ok('doge', chk.encode(Uint8Array.from([0x1e, ...body])));
  no('ltc', chk.encode(Uint8Array.from([0x00, ...body])));
  ok('ltc', bech32.encode('ltc', [0, ...bech32.toWords(body)]));
});

test('ethereum EIP-55', () => {
  assert.equal(ok('evm', '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed').value, '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
  assert.equal(ok('evm', '0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359').value, '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359');
  no('evm', '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD');
  no('evm', '0x0000000000000000000000000000000000000000');
  no('evm', '5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
});

test('solana: wallet keys on the curve, token accounts refused', () => {
  ok('sol', 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN');
  const pub = ed25519.getPublicKey(new Uint8Array(32).fill(1));
  ok('sol', base58.encode(pub));
  let off; for (let i = 0; i < 256 && !off; i++) { const b = new Uint8Array(32).fill(i); b[31] = 0x7f; try { ed25519.ExtendedPoint.fromHex(b); } catch { off = b; } }
  assert.deepEqual(P.checkAddress('sol', base58.encode(off)), {error: 'offcurve'});
  no('sol', 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2k0');
});

test('cardano, xrp', () => {
  ok('ada', 'addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x');
  no('ada', 'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae');
  ok('xrp', 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh');
  no('xrp', 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTi');
  assert.equal(P.xrpTag('12345'), '12345'); assert.equal(P.xrpTag('4294967296'), null); assert.equal(P.xrpTag('-1'), null); assert.equal(P.xrpTag(''), '');
});

test('monero standard, subaddress, integrated', () => {
  ok('xmr', '44AFFq5kSiGBoZ4NMDwYtN18obc8AemS33DBLWs3H7otXft3XjrpDtQGv7SqSsaBYBb98uNbr2VBBEt7f2wfn3RVGQBEP3A');
  const make = (prefix, extra = 0) => { const raw = new Uint8Array(1 + 64 + extra); raw[0] = prefix; raw.fill(9, 1); const sum = keccak_256(raw).slice(0, 4); return base58xmr.encode(Uint8Array.from([...raw, ...sum])); };
  assert.equal(ok('xmr', make(0x2a)).type, 'Subaddress');
  assert.equal(ok('xmr', make(0x13, 8)).type, 'Integrated');
  no('xmr', make(0x18)); // stagenet
  const s = make(0x12); no('xmr', s.slice(0, -1) + (s.endsWith('A') ? 'B' : 'A'));
});

test('zcash transparent, sapling, unified (ZIP-316 structure)', () => {
  const chk = createBase58check(sha256), h = new Uint8Array(20).fill(3);
  assert.equal(ok('zec-transparent', chk.encode(Uint8Array.from([0x1c, 0xb8, ...h]))).type, 'Transparent P2PKH');
  ok('zec-transparent', chk.encode(Uint8Array.from([0x1c, 0xbd, ...h])));
  no('zec-shielded', chk.encode(Uint8Array.from([0x1c, 0xb8, ...h])));
  ok('zec-shielded', bech32.encode('zs', bech32.toWords(new Uint8Array(43).fill(5)), 90));
  const pad = new Uint8Array(16); pad[0] = 0x75;
  const ua = items => { const raw = Uint8Array.from([...items.flatMap(([t, b]) => [t, b.length, ...b]), ...pad]); return bech32m.encode('u', bech32m.toWords(f4jumble(raw)), false); };
  const orchard = [3, Array(43).fill(1)], sapling = [2, Array(43).fill(2)], p2pkh = [0, Array(20).fill(4)];
  assert.equal(ok('zec-shielded', ua([p2pkh, sapling, orchard])).type, 'Unified (Orchard)');
  no('zec-shielded', ua([p2pkh]));               // no shielded receiver
  no('zec-shielded', ua([orchard, sapling]));    // not in ascending order
  const raw = Uint8Array.from([3, 43, ...Array(43).fill(1), ...pad]);
  assert.deepEqual(f4jumble(f4jumble(raw), true), raw);
  pad[1] = 1; no('zec-shielded', ua([orchard]));
});

test('lightning: addresses and BOLT11 with signature, network and expiry', () => {
  assert.equal(ok('lightning', 'Name@Example.org').value, 'name@example.org');
  no('lightning', 'name@localhost');
  const inv = bolt11(), d = P.decodeBolt11(inv, 1700000000 * 1000 + 1000);
  assert.equal(d.msat, 250000000n); assert.equal(d.description, 'coffee'); assert.equal(d.expired, false);
  assert.equal(d.payee, Buffer.from(secp256k1.getPublicKey(new Uint8Array(32).fill(1), true)).toString('hex'));
  assert.equal(P.decodeBolt11(inv, (1700000000 + 3601) * 1000).expired, true);
  assert.equal(P.decodeBolt11(bolt11({payee: true})).payee, d.payee);
  assert.equal(P.decodeBolt11(bolt11({tamper: true, payee: true})), null, 'tampered invoice with a payee must fail');
  assert.notEqual(P.decodeBolt11(bolt11({tamper: true})).payee, d.payee, 'tampering without a payee changes the node id shown');
  assert.deepEqual(P.decodeBolt11(bolt11({hrp: 'lntb2500u'})), {error: 'network'});
  assert.equal(P.decodeBolt11(bolt11({hrp: 'lnbc25p'})), null, 'pico amount not a multiple of 10');
  assert.equal(P.decodeBolt11(bolt11({hrp: 'lnbc'})).msat, null);
});

test('amounts: exact decimal and atomic arithmetic', () => {
  assert.equal(P.toAtomic('1.5', 9), 1500000000n);
  assert.equal(P.toAtomic('0.000000001', 9), 1n);
  assert.equal(P.toAtomic('0.0000000001', 9), null);
  for (const bad of ['1e3', '-1', '+1', '.5', '1.', '01', '1,000', ' ', 'NaN', 'Infinity', '0x10']) assert.equal(P.toAtomic(bad, 9), null, bad);
  assert.equal(P.fromAtomic(1500000000n, 9), '1.5');
  assert.equal(P.fromAtomic(10n ** 30n, 18), '1000000000000');
  assert.equal(P.fiatToAtomic('10.00', '50000', 8), 20000n);
  assert.equal(P.fiatToAtomic("1", "0.00001171", 6), 85397096499n);
  assert.equal(P.fiatToAtomic("1", 0.00001171, 6), null, "prices must be exact decimal strings");
  assert.equal(P.fiatToAtomic('0', '1', 6), null);
  assert.equal(P.atomicToFiat(20000n, '50000', 8), '10');
  assert.equal(P.shortDecimal('0.000012345678'), '0.0000123456');
  assert.equal(P.shortDecimal('1234.567890'), '1234.56');
});

test('display: subscript zeros for tiny values, grouping, rounding; exact in links', () => {
  const f = P.formatDecimal;
  assert.equal(f('0.000008467'), '0.0₅8467');
  assert.equal(f('0.00001171'), '0.0₄1171');
  assert.equal(f('0.00000006625'), '0.0₇6625');
  assert.equal(f('0.000003731'), '0.0₅3731');
  assert.equal(f('0.000000000000123456789', {sig: 4}), '0.0₁₂1235');
  assert.equal(f('0.0000099996', {sig: 4}), '0.0₄1', 'rounding up carries into one fewer zero');
  assert.equal(f('0.000099996', {sig: 4}), '0.0001', 'and leaves the subscript form below 4 zeros');
  assert.equal(f('0.0001234'), '0.0001234', 'three zeros stay plain');
  assert.equal(f('98765.4321'), '98,765.4321');
  assert.equal(f('98765.4321', {lang: 'de'}), '98.765,4321');
  assert.equal(f('85397.096499', {sig: 8}), '85,397.096', '8 significant digits');
  assert.equal(f('1234567'), '1,234,567');
  assert.equal(f('0.5'), '0.5');
  assert.equal(f('not a number'), 'not a number');
  // The CIA price on 6 December: $0.0₅3731, and in SOL at the SOL price of the day.
  assert.equal(f('0.000003731', {sig: 4}), '0.0₅3731');
  assert.equal(f(P.divideDecimal('0.000003731', '56.32'), {sig: 4}), '0.0₇6625');
  assert.equal(P.divideDecimal('1', '3', 6), '0.333333');
});

test('payment links', () => {
  const e = a => P.normalizeEntry(a);
  assert.equal(P.paymentURI(e({a: 'btc', v: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'}), {amount: '0.001', label: 'Sam O.'}).uri, 'bitcoin:bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4?amount=0.001&label=Sam%20O.');
  assert.equal(P.paymentURI(e({a: 'bch', v: 'qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a'})).uri, 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a');
  assert.equal(P.paymentURI(e({a: 'eth', v: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'}), {amount: '0.5'}).uri, 'ethereum:0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed@1?value=500000000000000000');
  assert.equal(P.paymentURI(e({a: 'usdc-eth', v: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'}), {amount: '12.5'}).uri, 'ethereum:0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48@1/transfer?address=0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed&uint256=12500000');
  const sol = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN';
  assert.equal(P.paymentURI(e({a: 'sol', v: sol}), {amount: '1', label: 'Michael', message: 'Thanks for all the fish'}).uri, 'solana:' + sol + '?amount=1&label=Michael&message=Thanks%20for%20all%20the%20fish');
  const usdc = P.paymentURI(e({a: 'usdc-sol', v: sol}), {amount: '0.01'}).uri;
  assert.deepEqual(P.parseSolanaPay(usdc), {recipient: sol, amount: '0.01', splToken: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', label: null, message: null, memo: null, reference: []});
  assert.equal(P.paymentURI(e({a: 'sol', v: sol}), {amount: '0.0000000001'}).uri, null, 'more than 9 decimals');
  assert.equal(P.paymentURI(e({a: 'cia-sol', v: sol}), {amount: '5'}).reason, 'unverified');
  assert.equal(P.paymentURI(e({a: 'cia-sol', v: sol})).uri, 'solana:' + sol + '?spl-token=2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump');
  assert.equal(P.paymentURI(e({a: 'audd-sol', v: sol})).uri, 'solana:' + sol + '?spl-token=AUDDttiEpCydTm7joUMbYddm72jAWXZnCpPZtDoxqBSw');
  assert.equal(P.paymentURI(e({a: 'audd-sol', v: sol}), {amount: '1.40'}).reason, 'unverified');
  assert.equal(P.paymentURI(e({a: 'xrp', v: 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh', t: '7'})).reason, 'copy-only');
  assert.match(P.paymentURI(e({a: 'xmr', v: '44AFFq5kSiGBoZ4NMDwYtN18obc8AemS33DBLWs3H7otXft3XjrpDtQGv7SqSsaBYBb98uNbr2VBBEt7f2wfn3RVGQBEP3A'}), {amount: '0.25'}).uri, /^monero:44AFF.*\?tx_amount=0\.25$/);
  for (const uri of [usdc]) assert.ok(!/[eE][+-]?\d/.test(uri.split('amount=')[1] || ''));
});

test('card entries: checked, labeled, bounded, deduplicated', () => {
  const sol = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN';
  assert.deepEqual(P.checkEntry({a: 'nope', v: sol}), {error: 'asset'});
  assert.deepEqual(P.checkEntry({a: 'btc', v: ''}), {error: 'empty'});
  assert.deepEqual(P.checkEntry({a: 'btc', v: sol}), {error: 'invalid'});
  assert.deepEqual(P.checkEntry({a: 'xrp', v: 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh', t: 'x'}), {error: 'tag'});
  assert.deepEqual(P.checkEntry({a: 'spl', v: sol, m: sol, d: 6, y: 'abc'}), {error: 'mint'});
  const unknownMint = base58.encode(new Uint8Array(32).fill(77));
  assert.deepEqual(P.checkEntry({a: 'spl', v: sol, m: unknownMint, d: 6, y: 'tkn'}).entry, {a: 'spl', v: sol, m: unknownMint, y: 'TKN'}, 'sender decimals are not kept');
  assert.deepEqual(P.checkEntry({a: 'other', n: 'PayPal', v: 'paypal.me/someone‮'}).entry, {a: 'other', n: 'PayPal', v: 'paypal.me/someone'});
  assert.equal(P.checkEntry({a: 'btc', v: '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', l: 'Tips​ jar'}).entry.l, 'Tips jar');
  const many = Array.from({length: 30}, () => ({a: 'sol', v: sol}));
  assert.equal(P.normalizeList(many).length, 1);
  assert.equal(P.normalizeList(Array.from({length: 30}, (_, i) => ({a: 'other', n: 'M' + i, v: 'x' + i}))).length, 12);
});

test('x402: V2 requests accepted, signed payloads and oversized input refused', () => {
  const pr = {x402Version: 2, error: 'PAYMENT-SIGNATURE header is required', resource: {url: 'https://api.example.com/data', description: 'Market data', mimeType: 'application/json'},
    accepts: [{scheme: 'exact', network: 'eip155:8453', amount: '10000', asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', payTo: '0x209693Bc6afc0C5328bA36FaF03C514EF312287C', maxTimeoutSeconds: 60, extra: {name: 'USDC', version: '2', nested: {a: 1}}}], extensions: {}};
  const b64 = Buffer.from(JSON.stringify(pr)).toString('base64');
  const r = P.parsePaymentRequired(b64); assert.equal(r.ok, true);
  assert.deepEqual(r.value.accepts[0].extra, {name: 'USDC', version: '2'});
  assert.deepEqual(P.parsePaymentRequired('PAYMENT-REQUIRED: ' + b64).value, r.value);
  assert.deepEqual(P.parsePaymentRequired(JSON.stringify(pr)).value, r.value);
  assert.deepEqual(P.describeAccept(r.value.accepts[0]), {amount: '0.01', symbol: 'USDC', network: 'Base', known: true});
  assert.deepEqual(P.parsePaymentRequired(P.exportBase64(r.value)).value, r.value);
  assert.equal(P.parsePaymentRequired({...pr}).ok, false);
  assert.equal(P.parsePaymentRequired(JSON.stringify({...pr, x402Version: 1})).reason, 'version');
  assert.equal(P.parsePaymentRequired(JSON.stringify({x402Version: 2, accepted: pr.accepts[0], payload: {signature: '0xdead'}})).reason, 'signed');
  assert.equal(P.parsePaymentRequired(JSON.stringify({...pr, accepts: [{...pr.accepts[0], extra: {signature: 'x'}}]})).reason, 'signed');
  assert.equal(P.parsePaymentRequired('A'.repeat(20000)).reason, 'size');
  assert.equal(P.parsePaymentRequired(JSON.stringify({...pr, resource: {url: 'http://api.example.com/'}})).reason, 'invalid');
  assert.equal(P.parsePaymentRequired(JSON.stringify({...pr, accepts: [{...pr.accepts[0], amount: '1e5'}]})).reason, 'invalid');
  const entry = P.normalizeEntry({a: 'x402', r: r.value, l: 'Data feed'});
  assert.equal(entry.v, 'https://api.example.com/data');
  assert.equal(P.normalizeEntry({a: 'x402', r: {...r.value, resource: {url: 'javascript:alert(1)'}}}), null);
});

test('prices file: schema, exact strings, staleness, refusal', () => {
  const now = 1765000000;
  const cache = P.readPrices(JSON.stringify({v: 1, source: 'CoinGecko', generated: now, interval: 60, fiats: ['usd', 'eur', 'xxx'], assets: {
    btc: {p: {usd: '90000.12', eur: 80000, xxx: '1'}, t: now - 60, c24: -1.5, c6: 2, c6s: 'guess', mc: 1e12},
    'cia-sol': {p: {usd: '0.00001171'}, t: now - 30, c1: 6.1, c6: 4, c6s: 'pool', c24: 4, mc: 11705, liq: 12787, info: {mintAuth: false, freezeAuth: false, top10: 31.5, devWallet: 'x'}},
    evil: {p: {usd: '1'}, t: now}, sol: {p: {usd: '-5'}, t: now}, eth: {p: {usd: '0'}, t: now}}}));
  assert.deepEqual(cache.fiats, ['usd', 'eur']);
  assert.deepEqual(Object.keys(cache.assets), ['btc', 'cia-sol']);
  assert.deepEqual(cache.assets.btc, {p: {usd: '90000.12'}, t: now - 60, c24: -1.5, mc: 1e12}, 'numbers, unknown scopes and unknown currencies dropped');
  assert.deepEqual(cache.assets['cia-sol'].info, {mintAuth: false, freezeAuth: false, top10: 31.5});
  assert.equal(cache.assets['cia-sol'].c6s, 'pool');
  assert.equal(P.priceOf(cache, 'btc', 'usd', now).price, '90000.12');
  assert.equal(P.priceOf(cache, 'btc', 'usd', now + 100).stale, true);
  assert.equal(P.priceOf(cache, 'btc', 'usd', now + 300).error, 'old');
  assert.equal(P.priceOf(cache, 'btc', 'eur', now).error, 'none');
  assert.equal(P.readPrices('{"v":2}'), null);
});

test('AUD-076: Solana programs, mints and small-order keys are not wallets; wording is format only', () => {
  for (const id of ['11111111111111111111111111111111', 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    '2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump', 'AUDDttiEpCydTm7joUMbYddm72jAWXZnCpPZtDoxqBSw', 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL']) {
    const r = P.checkAddress('sol', id);
    assert.ok(r && r.error, id + ' must be refused');
  }
  const identity = new Uint8Array(32); identity[0] = 1;       // the identity point: small order
  assert.deepEqual(P.checkAddress('sol', base58.encode(identity)), {error: 'notwallet'});
  assert.equal(P.checkAddress('sol', 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN').type, 'Solana', 'no claim of "Wallet"');
  assert.deepEqual(P.checkEntry({a: 'usdc-sol', v: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'}), {error: 'notwallet'});
});

test('AUD-077: a known mint entered as a custom token takes the canonical identity', () => {
  const sol = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN';
  const cia = P.normalizeEntry({a: 'spl', v: sol, m: '2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump', d: 2, y: 'FREE', l: 'Fans'});
  assert.deepEqual(cia, {a: 'cia-sol', v: sol, l: 'Fans'});
  assert.ok(P.describe(cia).asset.disclaimer.startsWith('⚠️ Disclaimer: This coin was named after John Kiriakou'));
  assert.equal(P.paymentURI(cia, {amount: '5'}).reason, 'unverified', 'CIA amount restrictions still apply');
  assert.deepEqual(P.normalizeEntry({a: 'spl', v: sol, m: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', y: 'SCAM', d: 9}), {a: 'usdc-sol', v: sol});
  // Hand-edited decrypted data can't rename or re-decimal a known asset.
  assert.deepEqual(P.normalizeEntry({a: 'cia-sol', v: sol, y: 'OFFICIAL', d: 0, m: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'}), {a: 'cia-sol', v: sol});
  // Unknown tokens: no amounts from sender-stated decimals; the token link still works without one.
  const tok = P.normalizeEntry({a: 'spl', v: sol, m: base58.encode(new Uint8Array(32).fill(9)), y: 'TKN', d: 6});
  assert.equal(P.describe(tok).amountOK, false);
  assert.equal(P.paymentURI(tok, {amount: '1'}).reason, 'unverified');
  assert.match(P.paymentURI(tok).uri, /^solana:mvines.*\?spl-token=/);
});

test('AUD-078: Zcash Unified Addresses need a Sapling or Orchard receiver; must-understand metadata refused', () => {
  const s43 = Array(43).fill(2), p20 = Array(20).fill(4);
  assert.equal(P.checkAddress('zec-shielded', unifiedAddress([[3, s43]])).type, 'Unified (Orchard)');
  const both = P.checkAddress('zec-shielded', unifiedAddress([[0, p20], [2, s43]]));
  assert.equal(both.type, 'Unified (Sapling)'); assert.equal(both.transparent, true);
  assert.equal(P.checkAddress('zec-shielded', unifiedAddress([[0, p20], [4, Array(30).fill(1)]])), null, 'an unknown typecode is not a shielded receiver');
  assert.equal(P.checkAddress('zec-shielded', unifiedAddress([[3, s43], [0xE0, [1, 2, 3]]])), null, 'must-understand metadata');
  assert.ok(P.checkAddress('zec-shielded', unifiedAddress([[3, s43], [0xC0, [1, 2, 3, 4]]])), 'optional metadata is fine');
});

test('AUD-081: a center mark never covers a QR function pattern (independent check)', async () => {
  const {createRequire} = await import('node:module');
  createRequire(import.meta.url)('../js/qr-local.js');
  const Q = globalThis.lockerQRCodeSVG;
  // ISO/IEC 18004 Annex E alignment pattern centers, versions 1 to 40.
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
    [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94], [6, 26, 50, 74, 98],
    [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126],
    [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150],
    [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170]];
  function functionModule(v, n, r, c) {
    if ((r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9)) return true;   // finders, separators, format
    if (r === 6 || c === 6) return true;                                                    // timing
    if (v >= 7 && ((r < 6 && c >= n - 11 && c < n - 8) || (c < 6 && r >= n - 11 && r < n - 8))) return true;   // version
    for (const ar of ALIGN[v]) for (const ac of ALIGN[v]) {
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === n - 7) || (ar === n - 7 && ac === 6)) continue;
      if (Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2) return true;
    }
    return false;
  }
  let marked = 0, total = 0; const versions = new Set();
  for (let len = 1; len <= 620; len += 3) for (const mark of [null, '<svg xmlns="http://www.w3.org/2000/svg"/>']) {
    const svg = Q('bitcoin:' + 'q'.repeat(len), mark ? {mark, max: 1400} : {max: 1400}); total++;
    const view = +/viewBox="0 0 ([0-9]+)/.exec(svg)[1], n = view - 8, v = (n - 17) / 4;
    assert.ok(Number.isInteger(v) && v >= 1 && v <= 40);
    const t = /<(?:circle cx="([0-9.]+)" cy="[0-9.]+" r="([0-9.]+)"|rect x="([0-9.]+)" y="[0-9.]+" width="([0-9.]+)")/.exec(svg.split('<path fill="#000"')[1]);
    if (!t) continue;
    marked++;
    const lo = t[1] ? +t[1] - +t[2] - 4 : +t[3] - 4, hi = t[1] ? +t[1] + +t[2] - 4 : +t[3] + +t[4] - 4;
    versions.add(v);
    assert.ok((hi - lo) ** 2 <= 0.06 * n * n, 'area');
    for (let r = Math.floor(lo); r < Math.ceil(hi); r++) for (let c = Math.floor(lo); c < Math.ceil(hi); c++)
      assert.ok(!functionModule(v, n, r, c), `v${v} module ${r},${c} under the mark`);
  }
  assert.ok(marked > 20 && marked < total, `some codes decorated (${marked}/${total})`);
  // Versions 7 to 13 have an alignment pattern at the exact center: always plain.
  for (let v = 7; v <= 13; v++) assert.ok(!versions.has(v), 'v' + v + ' decorated');
});

test('requested amount and private note: checked, kept as the owner wrote them', () => {
  const btc = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', sol = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN';
  assert.deepEqual(P.normalizeEntry({a: 'btc', v: btc, q: '0.0005', o: '  Thanks\nfor lunch '}), {a: 'btc', v: btc, q: '0.0005', o: 'Thanks for lunch'});
  assert.deepEqual(P.normalizeEntry({a: 'btc', v: btc, q: '25.50', u: 'AUD'}), {a: 'btc', v: btc, q: '25.50', u: 'aud'});
  assert.deepEqual(P.checkEntry({a: 'btc', v: btc, q: '0.000000001'}), {error: 'request'}, 'more decimals than the coin has');
  assert.deepEqual(P.checkEntry({a: 'btc', v: btc, q: '25.505', u: 'usd'}), {error: 'request'});
  assert.deepEqual(P.checkEntry({a: 'btc', v: btc, q: '5', u: 'jpy'}), {error: 'request'});
  assert.deepEqual(P.checkEntry({a: 'btc', v: btc, q: '0', u: 'usd'}), {error: 'request'});
  assert.deepEqual(P.checkEntry({a: 'cia-sol', v: sol, q: '1000'}), {error: 'request'}, 'no token amount where decimals are unconfirmed');
  assert.deepEqual(P.normalizeEntry({a: 'cia-sol', v: sol, q: '10', u: 'usd'}), {a: 'cia-sol', v: sol, q: '10', u: 'usd'});
  assert.equal(P.normalizeEntry({a: 'btc', v: btc, o: 'x'.repeat(500)}).o.length, 200);
  // A known mint keeps the request and note when it becomes its canonical asset.
  assert.deepEqual(P.normalizeEntry({a: 'spl', v: sol, m: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', y: 'X', q: '12.5', o: 'Rent'}), {a: 'usdc-sol', v: sol, o: 'Rent', q: '12.5'});
});

test('price freshness: 2 minutes current, 5 minutes refused, future and retrieval-only refused', () => {
  const now = 1765000000, file = t => P.readPrices({v: 1, source: 'CoinGecko', generated: now, interval: 60, fiats: ['usd'],
    assets: {btc: {p: {usd: '90000'}, t}, 'cia-sol': {p: {usd: '0.0000037'}, t: now, tk: 'r'}}});
  assert.equal(P.priceOf(file(now - 119), 'btc', 'usd', now).stale, false);
  assert.equal(P.priceOf(file(now - 121), 'btc', 'usd', now).stale, true);
  assert.equal(P.priceOf(file(now - 301), 'btc', 'usd', now).error, 'old');
  assert.equal(P.priceOf(file(now - 10), 'btc', 'usd', now - 200).error, 'future', 'device clock far behind');
  assert.equal(file(now + 10).assets.btc, undefined, 'source time after retrieval time');
  assert.equal(P.priceOf(file(now), 'cia-sol', 'usd', now).error, 'retrieval');
  assert.equal(file(now).assets['cia-sol'].tk, 'r');
});

test('price file sources: CoinGecko or PriceDB, kept as given; anything else is refused', () => {
  const now = 1797209217, file = source => P.readPrices({v: 1, source, generated: now, interval: 60, fiats: ['usd', 'eur'], assets: {xmr: {p: {usd: '361.78', eur: '335.45218406'}, t: now - 10}}});
  assert.equal(file('CoinGecko').source, 'CoinGecko');
  assert.equal(file('PriceDB').source, 'PriceDB');
  assert.equal(file('PriceDB').assets.xmr.p.eur, '335.45218406');
  for (const s of ['coingecko', 'Other', '', undefined, null]) assert.equal(file(s), null, String(s));
  assert.deepEqual(P.SOURCES, ['CoinGecko', 'PriceDB']);
});

test('freshness follows the source: CoinGecko 2 and 5 minutes; the alternative source warns after 2 and is used up to 12', () => {
  const now = 1797220489, file = (source, age) => P.readPrices({v: 1, source, generated: now, interval: 60, fiats: ['usd'], assets: {xmr: {p: {usd: '348.31'}, t: now - age}}});
  assert.equal(P.priceOf(file('CoinGecko', 600), 'xmr', 'usd', now).error, 'old');
  const q = P.priceOf(file('PriceDB', 600), 'xmr', 'usd', now);
  assert.equal(q.price, '348.31'); assert.equal(q.stale, true);
  assert.equal(P.priceOf(file('PriceDB', 100), 'xmr', 'usd', now).stale, false, 'the warning says "over 2 minutes", so not before');
  assert.equal(P.priceOf(file('PriceDB', 720), 'xmr', 'usd', now).price, '348.31');
  assert.equal(P.priceOf(file('PriceDB', 721), 'xmr', 'usd', now).error, 'old');
  assert.equal(P.priceOf(file('CoinGecko', 100), 'xmr', 'usd', now).stale, false);
});

test('the price file carries how often new prices arrive ("batch"), within bounds', () => {
  const now = 1797220489, f = batch => P.readPrices({v: 1, source: 'PriceDB', generated: now, interval: 60, batch, fiats: ['usd'], assets: {xmr: {p: {usd: '348.31'}, t: now - 30}}});
  assert.equal(f(600).batch, 600);
  for (const b of [5, 100000, '600', null, undefined]) assert.equal(f(b).batch, undefined, String(b));
});
