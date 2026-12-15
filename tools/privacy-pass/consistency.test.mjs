// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sample, judge, summary, GRACE} from './consistency.mjs';
import {createRuntime} from '../../server/privacy-pass-lab/runtime.mjs';
import {createRedemption, TTL} from '../../server/privacy-pass-lab/policy.mjs';
import {digest} from '../../server/privacy-pass-lab/epoch-manifest.mjs';
const v = Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('../../server/privacy-pass-lab/locker-rsa4096-vector.json', import.meta.url)))).map(([k, x]) => [k, Buffer.from(x, 'hex')]));
const issuer = 'locker.example', origin = 'locker.example', T = 1_900_000_000_000;
const json = (o, status = 200, date = T + 1000) => new Response(typeof o === 'string' ? o : JSON.stringify(o), {status, headers: {'content-type': 'application/json; charset=utf-8', date: new Date(date).toUTCString()}});
// A fake deployment. epoch: 'ok' | 'missing' (404) | 'empty' ({}) | 'tamper' | 'html'.
async function server({nb = T, na = T + TTL, epoch = 'ok', date = nb + 1000} = {}) {
  const rt = createRuntime({ceiling: 1048576, issuer, origin, factory: () => ({redemption: createRedemption({entries: [{cap: 1048576, spki: v.pkI}], issuer, origin, context: v.token_challenge.subarray(19, 51)}), issue: async () => null})});
  const d = {...await rt.directory(), manifest_window: {not_before: nb, not_after: na}};
  const ch = Buffer.from(d.challenge, 'base64url'), at = 4 + issuer.length;
  const m = {v: 1, issuer, origin, context: ch.subarray(at + 1, at + 33).toString('base64url'), not_before: nb, not_after: na, classes: d.classes};
  const seen = [];
  return {seen, request: async (url, o) => {
    seen.push(o);
    if (String(url).endsWith('/api/upload/epoch')) {
      if (epoch === 'missing') return json({}, 404);
      if (epoch === 'empty') return json({});
      if (epoch === 'html') return new Response('<html>', {headers: {'content-type': 'text/html'}});
      return json({digest: epoch === 'tamper' ? 'x' + digest(m).slice(1) : digest(m)});
    }
    return json(d, 200, date);
  }};
}
const at = async (o, base = 'https://locker.example/') => sample(base, (await server(o)).request);

test('consistent views from two perspectives pass; requests carry no credentials', async () => {
  const a = await server(), b = await server();
  const s1 = await sample('https://locker.example/', a.request), s2 = await sample('http://abc.onion/', b.request);
  assert.equal(s1.digest, s1.published); assert.deepEqual(judge([s1, s2]), []);
  assert.match(summary([s1, s2], [], false), /several perspectives on the same epoch: yes/);
  assert.match(summary([s1, s2], [], false), /not established/);
  for (const o of [...a.seen, ...b.seen]) { assert.equal(o.credentials, 'omit'); assert.equal(o.headers, undefined); assert.equal(o.redirect, 'error'); }
});

test('missing, empty, malformed or non-JSON evidence from the upload service is never a pass', async () => {
  await assert.rejects(at({epoch: 'missing'}), /answered 404/);
  await assert.rejects(at({epoch: 'empty'}), /no valid digest/);
  await assert.rejects(at({epoch: 'html'}), /not JSON/);
  const good = await at();
  assert.match(judge([{...good, published: null}]).join(), /no valid digest/);
  assert.match(judge([{...good, published: undefined}]).join(), /no valid digest/);
  assert.match(judge([]).join(), /no valid samples/);
  assert.match(summary([good], [], true), /INCOMPLETE/);
  await assert.rejects(sample('https://locker.example/', async () => new Response('', {status: 503})), /answered 503/);
});

test('an older epoch observed after a newer one fails, even though sorting would hide it', async () => {
  const older = await at(), newer = await at({nb: T + TTL, na: T + 2 * TTL});
  assert.deepEqual(judge([older, newer]), []);
  assert.match(judge([newer, older]).join(), /went back from window/);
});

test('keys changing within one epoch, windows served outside their time, odd lengths, overlaps and split views fail', async () => {
  const good = await at();
  assert.match(judge([good, {...good, digest: 'y'.repeat(43), published: 'y'.repeat(43)}]).join(), /changed keys between requests/);
  assert.match(judge([await at({date: T + TTL + GRACE + 5000})]).join(), /outside its own time/);
  assert.match(judge([await at({date: T - GRACE - 5000})]).join(), /outside its own time/);
  assert.match(judge([await at({epoch: 'tamper'})]).join(), /disagree/);
  await assert.rejects(at({na: T + TTL + 60000}), /invalid keys or window/);   // longer than an epoch: refused as a manifest
  assert.match(judge([{...good, window: [T, T + 60000]}]).join(), /lasts 60000/);
  assert.match(judge([good, {...good, base: 'http://abc.onion', digest: 'z'.repeat(43), published: 'z'.repeat(43)}]).join(), /see different keys/);
  const later = await at({nb: T + 200000, na: T + 200000 + TTL, date: T + 201000});
  assert.match(judge([good, later]).join(), /overlap/);
  await assert.rejects(sample('https://locker.example/path'));
});

test('--compare merges independent observers and refuses incomplete or differing evidence', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ppc-')), cli = fileURLToPath(new URL('./consistency.mjs', import.meta.url));
  const a = await at(), b = await at({}, 'http://abc.onion/');
  const write = (n, o) => { const f = join(dir, n); writeFileSync(f, JSON.stringify(o)); return f; };
  const run = (...f) => spawnSync(process.execPath, [cli, '--compare', ...f], {encoding: 'utf8'});
  let r = run(write('one.json', {v: 1, incomplete: false, samples: [{...a, label: 'home'}]}), write('two.json', {v: 1, incomplete: false, samples: [{...b, label: 'office'}]}));
  assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /independent observers \(--compare\): 2/);
  r = run(write('three.json', {v: 1, incomplete: true, samples: [{...a, label: 'x'}]}));
  assert.equal(r.status, 1); assert.match(r.stdout, /INCOMPLETE/);
  r = run(write('four.json', {v: 1, incomplete: false, samples: [{...a, label: 'x'}]}), write('five.json', {v: 1, incomplete: false, samples: [{...a, label: 'y', digest: 'q'.repeat(43), published: 'q'.repeat(43)}]}));
  assert.equal(r.status, 1); assert.match(r.stdout, /see different keys/);
  r = run(join(dir, 'absent.json')); assert.equal(r.status, 1);
});
