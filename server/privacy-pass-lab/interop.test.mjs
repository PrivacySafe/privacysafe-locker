// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {createIssuer} from './library.mjs';
import {obtainToken} from './client.mjs';
test('real upstream blind issuance and public redemption (requires pinned library)',async()=>{
  let balance=2*1048576, uploads=2;
  const lab=await createIssuer({ceiling:4*1048576,issuer:'issuer.example',origin:'origin.example',authorizeDebit:(s,c)=>{if(s!=='synthetic-session'||uploads<1||balance<c)return false;balance-=c;uploads--;return true;}});
  const {cap,spki}=lab.redemption.directory()[0];
  const token=await obtainToken({issuerPublicKey:spki,challenge:lab.redemption.challenge(),sendBlindedRequest:r=>lab.issue('synthetic-session',cap,Buffer.from(r))});
  assert.equal(balance,2*1048576-cap);assert.equal(uploads,1);
  assert.equal(lab.redemption.redeem(Buffer.from(token),cap+1),null);
  assert.deepEqual(lab.redemption.redeem(Buffer.from(token),cap),{maxCiphertextBytes:cap});
  assert.equal(lab.redemption.redeem(Buffer.from(token),cap),null);
});

// Integration edges with the real upstream library (synthetic sessions only).
async function lab4(opts = {}) {
  const st = {balance: 64 * 1048576, uploads: 50};
  const lab = await createIssuer({ceiling: 4 * 1048576, issuer: 'issuer.example', origin: 'origin.example',
    authorizeDebit: (s, c) => { if (s !== 'synthetic-session' || st.uploads < 1 || st.balance < c) return false; st.balance -= c; st.uploads--; return true; }, ...opts});
  return {lab, st};
}
const get = (lab, i = 0) => lab.redemption.directory()[i];
async function token(lab, i = 0, session = 'synthetic-session') {
  const {cap, spki} = get(lab, i);
  return {cap, t: Buffer.from(await obtainToken({issuerPublicKey: spki, challenge: lab.redemption.challenge(), sendBlindedRequest: (r) => lab.issue(session, cap, Buffer.from(r))}))};
}
test('malformed blinded requests are refused and never charge the allowance', async () => {
  const {lab, st} = await lab4(); const {cap} = get(lab), before = {...st};
  for (const bad of [Buffer.alloc(0), Buffer.alloc(1), Buffer.alloc(255, 1), Buffer.alloc(257, 1), Buffer.alloc(4096, 7)]) {
    let out; try { out = await lab.issue('synthetic-session', cap, bad); } catch (_) { out = null; }
    assert.ok(out == null || out === false, 'refused: ' + bad.length + ' bytes');
  }
  assert.deepEqual(st, before, 'no upload or bytes charged for refused requests');
});
test('tokens have the RFC 9578 type 0x0002 structure and are randomized', async () => {
  const {lab} = await lab4(); const a = await token(lab), b = await token(lab);
  assert.equal(a.t.length, 2 + 32 + 32 + 32 + 512, 'type, nonce, challenge digest, key id, 4096-bit signature');
  assert.equal(a.t.readUInt16BE(0), 0x0002);
  assert.notDeepEqual(a.t, b.t, 'fresh nonce and signature every time');
  assert.notDeepEqual(a.t.subarray(2, 34), b.t.subarray(2, 34));
});
test('a flipped byte in any field, truncation or extension is rejected', async () => {
  const {lab} = await lab4(); const {cap, t} = await token(lab);
  for (const [field, at] of [['type', 1], ['nonce', 10], ['challenge digest', 40], ['key id', 70], ['signature', 200], ['signature end', t.length - 1]]) {
    const x = Buffer.from(t); x[at] ^= 0x01;
    assert.equal(lab.redemption.redeem(x, cap), null, field + ' tampered');
  }
  assert.equal(lab.redemption.redeem(t.subarray(0, t.length - 1), cap), null, 'truncated');
  assert.equal(lab.redemption.redeem(Buffer.concat([t, Buffer.alloc(1)]), cap), null, 'extended');
  assert.deepEqual(lab.redemption.redeem(t, cap), {maxCiphertextBytes: cap}, 'the untouched token still works once');
});
test('tokens from another issuer instance or for another capacity class are rejected', async () => {
  const {lab} = await lab4(), other = (await lab4()).lab;
  const mine = await token(lab, 0), foreign = await token(other, 0);
  assert.equal(lab.redemption.redeem(foreign.t, foreign.cap), null, 'another instance: other keys and challenge');
  if (lab.redemption.directory().length > 1) {
    const big = get(lab, 1).cap;
    assert.equal(lab.redemption.redeem(mine.t, big), null, 'presented for a different class');
  }
  assert.deepEqual(lab.redemption.redeem(mine.t, mine.cap), {maxCiphertextBytes: mine.cap});
});
test('an unauthorized session gets no token', async () => {
  const {lab, st} = await lab4(); const before = {...st};
  await assert.rejects(async () => { const r = await token(lab, 0, 'someone-else'); if (!r || !r.t || !r.t.length) throw Error('no token'); });
  assert.deepEqual(st, before);
});
