// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Decrypting while downloading: the real worker, fed the ciphertext in pieces of any size,
// gives the same file as decrypting the whole download, and refuses anything truncated,
// extended, altered or opened with the wrong key. Nothing decrypted is released before the end.
'use strict';
const TEST_NAMESPACE = 'n1-00005000-' + 'A'.repeat(22) + '.';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const workerJs = fs.readFileSync(path.join(__dirname, 'encryption.js'), 'utf8');
function createWorker() {
  const received = [];
  const ctx = {Blob, TextEncoder, TextDecoder, Uint8Array, DataView, ArrayBuffer, JSON, Math, Map, Promise, crypto: crypto.webcrypto, postMessage(o) { received.push(o); }};
  vm.createContext(ctx); vm.runInContext(workerJs, ctx);
  return {ctx, received};
}
async function encrypt(w, bytes) {
  w.received.length = 0;
  await w.ctx.plkDispatch({id: 1, action: 'encrypt-v2', namespace: TEST_NAMESPACE, file: new Blob([bytes]), seed: crypto.randomBytes(32), filename: 'f.bin', mime: 'application/octet-stream', maxPlain: 64000000});
  const e = w.received.find((x) => x.encrypted);
  return {seed: e.seed, ident: e.ident, wire: Buffer.concat([Buffer.from('PSF\0'), Buffer.from(await e.encrypted.arrayBuffer())])};
}
const settle = () => new Promise((r) => setImmediate(r));
// Feed `wire` in random pieces, declaring `size`; returns the worker's final answer.
async function streamDecrypt(w, wire, seed, size, {end = true} = {}) {
  w.received.length = 0; const id = 7;
  w.ctx.onmessage({data: {action: 'decrypt-stream', id, seed, size}});
  for (let pos = 0; pos < wire.length;) {
    const n = Math.min(wire.length - pos, 1 + crypto.randomInt(300000));
    const piece = Uint8Array.from(wire.subarray(pos, pos + n)); pos += n;
    w.ctx.onmessage({data: {action: 'stream-data', id, bytes: piece.buffer}});
    if (crypto.randomInt(4) === 0) await settle();
    assert.ok(!w.received.some((x) => x.decrypted), 'nothing decrypted is released before the end');
  }
  if (end) w.ctx.onmessage({data: {action: 'stream-end', id}});
  for (const end = Date.now() + 15000; Date.now() < end;) { const r = w.received.find((x) => x.decrypted || x.error); if (r) return r; await new Promise((ok) => setTimeout(ok, 5)); }
  return null;
}
test('streamed decryption equals whole-file decryption, in pieces of any size', async () => {
  const w = createWorker(), bytes = crypto.randomBytes(3 * 1048576 + 12345), e = await encrypt(w, bytes);
  const r = await streamDecrypt(w, e.wire, e.seed, e.wire.length);
  assert.ok(r && r.decrypted, r && r.error);
  assert.equal(Buffer.compare(Buffer.from(await r.decrypted.arrayBuffer()), bytes), 0);
  assert.equal(r.ident, e.ident);
  assert.ok(w.received.some((x) => x.type === 'opened'), 'the page is told when it may stop keeping a copy');
  const took = w.received.filter((x) => x.type === 'consumed').reduce((a, x) => a + x.bytes, 0);
  assert.equal(took, e.wire.length, 'every byte acknowledged, for the page\'s bounded window');
});
test('streamed decryption refuses truncation, trailing bytes, alteration and a wrong key', async () => {
  const w = createWorker(), e = await encrypt(w, crypto.randomBytes(2 * 1048576 + 5));
  const cases = [
    ['truncated', e.wire.subarray(0, e.wire.length - 1), e.wire.length - 1],
    ['ended early', e.wire.subarray(0, e.wire.length - 100), e.wire.length],
    ['trailing byte', Buffer.concat([e.wire, Buffer.from([0])]), e.wire.length + 1],
    ['altered', (() => { const v = Buffer.from(e.wire); v[v.length - 40] ^= 1; return v; })(), e.wire.length],
    ['not a Locker', Buffer.concat([Buffer.from('XXXX'), e.wire.subarray(4)]), e.wire.length]
  ];
  for (const [name, wire, size] of cases) {
    const r = await streamDecrypt(w, wire, e.seed, size);
    assert.ok(r && r.error && !r.decrypted, name);
  }
  const wrong = await streamDecrypt(w, e.wire, crypto.randomBytes(32).toString('base64url'), e.wire.length);
  assert.ok(wrong && /PASSPHRASE|decrypt/.test(wrong.error), 'wrong key refused');
  assert.ok(!w.received.some((x) => x.type === 'opened'), 'a wrong key never says opened, so the page keeps its copy');
});
test('a canceled download stops the worker without a result', async () => {
  const w = createWorker(), e = await encrypt(w, crypto.randomBytes(1048576 + 3));
  w.received.length = 0;
  w.ctx.onmessage({data: {action: 'decrypt-stream', id: 9, seed: e.seed, size: e.wire.length}});
  w.ctx.onmessage({data: {action: 'stream-data', id: 9, bytes: Uint8Array.from(e.wire.subarray(0, 50000)).buffer}});
  w.ctx.onmessage({data: {action: 'stream-abort', id: 9}});
  for (const end = Date.now() + 5000; Date.now() < end && !w.received.some((x) => x.error);) await new Promise((ok) => setTimeout(ok, 5));
  assert.ok(!w.received.some((x) => x.decrypted));
  assert.ok(w.received.some((x) => x.error));
});
test('whole-file decryption sends only progress and the answer (the extension treats any other message as the answer)', async () => {
  const w = createWorker(), e = await encrypt(w, crypto.randomBytes(2 * 1048576 + 9));
  w.received.length = 0;
  await w.ctx.plkDispatch({id: 3, action: 'decrypt-v2', file: new Blob([e.wire]), seed: e.seed});
  const others = w.received.filter((x) => x.type && x.type !== 'progress');
  assert.deepEqual(others.map((x) => x.type), []);
  assert.equal(w.received.filter((x) => !x.type).length, 1);
});
// Saving straight to a file: the page acknowledges each record as it writes it.
async function sinkDecrypt(w, wire, seed, size, {sinkAt = 0, slowAcks = false} = {}) {
  w.received.length = 0; const id = 11, written = []; let acked = 0;
  const realPost = w.ctx.postMessage;
  w.ctx.postMessage = (o) => {
    realPost(o);
    if (o.type === 'record') { written.push(o.bytes); setTimeout(() => { acked++; w.ctx.onmessage({data: {action: 'stream-sink-ack', id}}); }, slowAcks ? 3 : 0); }
  };
  w.ctx.onmessage({data: {action: 'decrypt-stream', id, seed, size}});
  let sent = 0;
  for (let pos = 0; pos < wire.length;) {
    if (pos >= sinkAt && !sent++) w.ctx.onmessage({data: {action: 'stream-sink', id}});
    const n = Math.min(wire.length - pos, 1 + crypto.randomInt(300000));
    w.ctx.onmessage({data: {action: 'stream-data', id, bytes: Uint8Array.from(wire.subarray(pos, pos + n)).buffer}}); pos += n;
    if (crypto.randomInt(3) === 0) await settle();
  }
  w.ctx.onmessage({data: {action: 'stream-end', id}});
  let r = null;
  for (const end = Date.now() + 15000; Date.now() < end && !r;) { r = w.received.find((x) => x.sunk || x.decrypted || x.error); if (!r) await new Promise((ok) => setTimeout(ok, 5)); }
  w.ctx.postMessage = realPost;
  return {r, written, acked};
}
test('saving to a file: records arrive in order, the answer says sunk only after everything authenticated', async () => {
  const w = createWorker(), bytes = crypto.randomBytes(5 * 1048576 + 777), e = await encrypt(w, bytes);
  for (const sinkAt of [0, Math.floor(e.wire.length / 2)]) {
    const {r, written} = await sinkDecrypt(w, e.wire, e.seed, e.wire.length, {sinkAt, slowAcks: true});
    assert.ok(r && r.sunk && !r.decrypted, r && r.error);
    assert.equal(Buffer.compare(Buffer.from(await new Blob(written).arrayBuffer()), bytes), 0, 'the written records are exactly the file');
    assert.ok(w.received.some((x) => x.type === 'header' && x.header.name === 'f.bin' && x.header.size === bytes.length), 'the page learns the name and size first');
    const last = w.received.findLastIndex((x) => x.type === 'record'), answer = w.received.findIndex((x) => x.sunk);
    assert.ok(last < answer, 'the answer comes after the last record');
  }
});
test('saving to a file: a truncated or altered download never answers sunk', async () => {
  const w = createWorker(), e = await encrypt(w, crypto.randomBytes(3 * 1048576 + 1));
  const altered = Buffer.from(e.wire); altered[altered.length - 40] ^= 1;
  for (const [wire, size] of [[e.wire.subarray(0, e.wire.length - 1000), e.wire.length], [altered, e.wire.length], [Buffer.concat([e.wire, Buffer.from([1])]), e.wire.length + 1]]) {
    const {r} = await sinkDecrypt(w, wire, e.seed, size);
    assert.ok(r && r.error && !r.sunk, 'refused, so the page discards the file');
  }
});
test('saving to a file: no more than four records wait for the page', async () => {
  const w = createWorker(), e = await encrypt(w, crypto.randomBytes(9 * 1048576)); const id = 12;
  w.received.length = 0; w.ctx.onmessage({data: {action: 'decrypt-stream', id, seed: e.seed, size: e.wire.length}});
  w.ctx.onmessage({data: {action: 'stream-sink', id}});
  w.ctx.onmessage({data: {action: 'stream-data', id, bytes: Uint8Array.from(e.wire).buffer}}); w.ctx.onmessage({data: {action: 'stream-end', id}});
  await new Promise((ok) => setTimeout(ok, 1500));
  assert.equal(w.received.filter((x) => x.type === 'record').length, 4, 'held at four unacknowledged records');
  w.ctx.onmessage({data: {action: 'stream-abort', id}});
  for (const end = Date.now() + 5000; Date.now() < end && !w.received.some((x) => x.error);) await new Promise((ok) => setTimeout(ok, 5));
  assert.ok(w.received.some((x) => x.error) && !w.received.some((x) => x.sunk), 'a canceled save ends with an error');
});
