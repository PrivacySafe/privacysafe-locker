/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const guard = require('./traffic-guard');
// An empty Locker store: the stored-object ceiling counts it at start (no store, no uploads).
const STORE = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'psl-tg-'));
const cfg = {maximum_file_size: 1000, path:{temp:'/tmp',store:STORE}, ddos:{
  max_active_uploads:2, max_active_uploads_per_account:1,
  max_active_downloads:1,min_free_bytes:1000
}};
function fire(fn, account) {
  const res = new EventEmitter();
  res.status = n => {res.statusCode=n;return res;};
  res.json = o => {res.payload=o;return res;};
  res.setHeader = (k,v) => {res.headers[k]=v;};
  res.headers={};
  let accepted = false;
  fn({actor:account},res,()=>{accepted=true;});
  return {res,accepted};
}
test('global and per-account upload caps, release on finish/close, anonymous accounts',()=>{
  const gates=guard.create(cfg, r=>r.actor,()=>({bavail:10000,bsize:1}));
  const a=fire(gates.upload,'a');assert.equal(a.accepted,true);
  assert.equal(fire(gates.upload,'a').res.statusCode,503);
  const b=fire(gates.upload,'b');assert.equal(b.accepted,true);
  assert.equal(fire(gates.upload,'c').res.statusCode,503);
  a.res.emit('close');a.res.emit('finish'); // must release exactly once
  assert.equal(fire(gates.upload,'c').accepted,true);
  b.res.emit('finish');
});
test('download cap and completion cleanup',()=>{
  const gates=guard.create(cfg,()=>null,()=>({bavail:10000,bsize:1}));
  const a=fire(gates.download);assert.ok(a.accepted);
  assert.equal(fire(gates.download).res.statusCode,503);
  a.res.emit('finish');assert.equal(fire(gates.download).accepted,true);
});
test('filesystem reserve checks fail closed without allocating',()=>{
  let free=1900;
  const gates=guard.create(cfg,r=>r.actor,()=>({bavail:free,bsize:1}));
  assert.equal(fire(gates.upload,'a').res.statusCode,503);
  free=6000;
  const a=fire(gates.upload,'a');assert.ok(a.accepted);
  free=2900;
  assert.equal(fire(gates.upload,'b').res.statusCode,503);
  a.res.emit('finish');
});
test('invalid controls rejected and HTTP server timeout protections installed',()=>{
  for(const ddos of [{max_active_uploads:0},{max_active_uploads:1,max_active_uploads_per_account:2},
                     {min_free_bytes:-1},{max_active_downloads:0},{fake_setting:1}])
    assert.throws(()=>guard.settings({...cfg,ddos}));
  const server={};guard.applyServerTimeouts(server,cfg);
  assert.equal(server.headersTimeout,15000);
  assert.equal(server.maxHeadersCount,64);
});

// Service-wide limits (abuse protection): independent of who asks, and nothing about anyone kept.
function fireReq(fn, req) {
  const res = new EventEmitter(); res.locals = {};
  res.status = n => {res.statusCode=n;return res;}; res.json = o => {res.payload=o;return res;}; res.setHeader = () => {};
  let accepted = false; fn(Object.assign({headers: {}}, req), res, ()=>{accepted=true;}); return {res, accepted};
}
test('defense modes: ELEVATED halves concurrency, EMERGENCY pauses new Lockers but not downloads', () => {
  let mode = 'normal'; const agg = [];
  const abuse = {mode: () => ({mode}), aggregate: (n) => agg.push(n)};
  const c = {maximum_file_size: 1000, path: {temp: '/tmp', store: STORE}, ddos: {max_active_uploads: 4, max_active_uploads_per_account: 4, max_active_downloads: 4, min_free_bytes: 0}};
  const g = guard.create(c, () => null, () => ({bavail: 1e9, bsize: 1, files: 100, ffree: 100}), abuse);
  mode = 'elevated';
  const a = fireReq(g.upload), b = fireReq(g.upload);
  assert.ok(a.accepted && b.accepted); assert.equal(fireReq(g.upload).res.statusCode, 503, 'half of 4');
  a.res.emit('finish'); b.res.emit('finish');
  mode = 'emergency';
  const e = fireReq(g.upload); assert.equal(e.res.statusCode, 503); assert.match(e.res.payload.error, /paused/);
  assert.ok(fireReq(g.download).accepted, 'downloads continue in EMERGENCY');
  assert.ok(agg.includes('upload-suspended') && agg.includes('admission-refused'));
});
test('a flood over one transport cannot take every slot from the other', () => {
  const c = {maximum_file_size: 1000, path: {temp: '/tmp', store: STORE}, onion_service: {hostname: 'x'.repeat(56) + '.onion'}, ddos: {max_active_uploads: 4, max_active_uploads_per_account: 4, max_active_downloads: 4, min_free_bytes: 0}};
  const g = guard.create(c, () => null, () => ({bavail: 1e9, bsize: 1}));
  const onion = {headers: {host: 'x'.repeat(56) + '.onion'}};
  const taken = [fireReq(g.download, onion), fireReq(g.download, onion), fireReq(g.download, onion)];
  assert.ok(taken.every((t) => t.accepted)); assert.equal(fireReq(g.download, onion).res.statusCode, 503, '75% for one transport');
  assert.ok(fireReq(g.download, {headers: {host: 'locker.example'}}).accepted, 'clearnet still gets a slot');
});
test('inode reserve, stored-object ceiling and the 10-minute upload budget refuse new uploads only', () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-')); fs.mkdirSync(path.join(dir, 'store'));
  for (let i = 0; i < 3; i++) fs.writeFileSync(path.join(dir, 'store', 'n' + i), 'x');
  const base = {maximum_file_size: 1000, path: {temp: dir, store: path.join(dir, 'store')}};
  let g = guard.create(Object.assign({}, base, {ddos: {min_free_bytes: 0, min_free_inodes_percent: 5}}), () => null, () => ({bavail: 1e9, bsize: 1, files: 1000, ffree: 40}));
  assert.equal(fireReq(g.upload).res.statusCode, 503, 'under 5% of inodes free');
  g = guard.create(Object.assign({}, base, {ddos: {min_free_bytes: 0, max_stored_objects: 3}}), () => null, () => ({bavail: 1e9, bsize: 1}));
  assert.equal(fireReq(g.upload).res.statusCode, 503, 'three Lockers stored: the ceiling');
  g = guard.create(Object.assign({}, base, {ddos: {min_free_bytes: 0, max_stored_objects: 0, upload_bytes_per_10_minutes: 2500}}), () => null, () => ({bavail: 1e9, bsize: 1}));
  const h = {headers: {'content-length': '1000'}};
  assert.ok(fireReq(g.upload, h).accepted); assert.ok(fireReq(g.upload, h).accepted);
  assert.equal(fireReq(g.upload, h).res.statusCode, 503, 'over the service-wide budget');
  assert.ok(fireReq(g.download).accepted, 'downloads are not affected');
  fs.rmSync(dir, {recursive: true, force: true});
});
test('ddos settings are validated', () => {
  for (const bad of [{max_stored_objects: -1}, {min_free_inodes_percent: 51}, {transport_share_percent: 40}, {upload_bytes_per_10_minutes: 1.5}, {log_visitor_ips: true}])
    assert.throws(() => guard.settings({ddos: bad}));
});

// Service-wide request ceilings (aggregate only: no address, path or identifier is kept).
test('service-wide ceilings: in-flight, per second, access requests; refusals are aggregate counts', () => {
  const agg = [];
  const c = {maximum_file_size: 1000, path: {temp: '/tmp', store: STORE}, ddos: {max_inflight_requests: 3, max_requests_per_second: 5, max_authorization_requests_per_minute: 6}};
  const g = guard.create(c, () => null, () => ({bavail: 1e9, bsize: 1}), {aggregate: (n) => agg.push(n)});
  const open = [fireReq(g.global, {path: '/'}), fireReq(g.global, {path: '/'}), fireReq(g.global, {path: '/'})];
  assert.ok(open.every((x) => x.accepted));
  const r = fireReq(g.global, {path: '/'}); assert.equal(r.res.statusCode, 503, 'a fourth request in flight waits for room');
  open.forEach((x) => { x.res.emit('finish'); x.res.emit('close'); });
  let ok = 0; for (let i = 0; i < 20; i++) { const x = fireReq(g.global, {path: '/'}); if (x.accepted) { ok++; x.res.emit('finish'); } }
  assert.ok(ok <= 10 - 3, 'about twice the per-second rate as a burst, then refused: ' + ok);
  assert.ok(agg.length > 0 && agg.every((n) => n === 'global-limit'), 'refusals are counted, nothing else');
  const g2 = guard.create(Object.assign({}, c, {ddos: {max_authorization_requests_per_minute: 6, max_requests_per_second: 0, max_inflight_requests: 0}}), () => null, () => ({bavail: 1e9, bsize: 1}));
  let auth = 0; for (let i = 0; i < 10; i++) { const x = fireReq(g2.global, {path: '/api/access/token'}); if (x.accepted) { auth++; x.res.emit('finish'); } }
  assert.equal(auth, 1, 'access requests: a sixth of the minute\'s allowance at once');
  assert.ok(fireReq(g2.global, {path: '/settings.json'}).accepted, 'other requests are not counted against access');
});
test('stored totals: counted at start, updated at once on store and delete, unknown means refuse', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'psl-tg2-'));
  for (let i = 0; i < 3; i++) fs.writeFileSync(path.join(dir, 'L' + i), 'x'.repeat(100));
  const c = {maximum_file_size: 1000, path: {temp: '/tmp', store: dir}, ddos: {max_stored_objects: 5, max_active_uploads: 4, max_active_uploads_per_account: 4, min_free_bytes: 0}};
  const g = guard.create(c, () => null, () => ({bavail: 1e9, bsize: 1}));
  assert.deepEqual([g.stats().stored_objects, g.stats().stored_bytes, g.stats().stored_known], [3, 300, true]);
  const a = fireReq(g.upload); assert.ok(a.accepted);
  assert.equal(fireReq(g.upload).accepted, true); // 3 stored + 1 in progress < 5
  assert.equal(fireReq(g.upload).res.statusCode, 503, 'stored plus uploads in progress reach the ceiling');
  g.removed(100); assert.equal(g.stats().stored_objects, 2, 'a deletion counts at once');
  g.committed(250); assert.deepEqual([g.stats().stored_objects, g.stats().stored_bytes], [3, 450]);
  // The periodic walk corrects drift (for example deletions by the cleanup job) without blocking.
  for (let i = 3; i < 2000; i++) fs.writeFileSync(path.join(dir, 'L' + i), '');
  let ticks = 0; const iv = setInterval(() => ticks++, 0);
  await g.reconcile(); clearInterval(iv);
  assert.equal(g.stats().stored_objects, 2000); assert.ok(ticks > 0, 'the event loop ran during the walk');
  const bad = guard.create({maximum_file_size: 1000, path: {temp: '/tmp', store: path.join(dir, 'missing')}, ddos: {min_free_bytes: 0}}, () => null, () => ({bavail: 1e9, bsize: 1}));
  assert.equal(fireReq(bad.upload).res.statusCode, 503, 'totals unknown: new uploads refused (the safe direction)');
  fs.rmSync(dir, {recursive: true, force: true});
});
test('upload and download starts per minute, and one shared download byte budget', async () => {
  const c = {maximum_file_size: 1000, path: {temp: '/tmp', store: STORE}, ddos: {max_upload_starts_per_minute: 12, max_download_starts_per_minute: 6, max_active_uploads: 64, max_active_uploads_per_account: 16, max_active_downloads: 64, min_free_bytes: 0, max_download_bytes_per_second: 1048576}};
  const g = guard.create(c, () => null, () => ({bavail: 1e9, bsize: 1}));
  let up = 0, down = 0;
  for (let i = 0; i < 10; i++) { if (fireReq(g.upload).accepted) up++; if (fireReq(g.download).accepted) down++; }
  assert.equal(up, 2); assert.equal(down, 1);
  const {Readable, Writable} = require('node:stream');
  const src = Readable.from((function* () { for (let i = 0; i < 48; i++) yield Buffer.alloc(65536); })());
  let got = 0; const t0 = Date.now();
  const sink = new Writable({write(ch, _e, cb) { got += ch.length; cb(); }});
  sink.once = sink.once.bind(sink);
  await new Promise((resolve) => { g.throttle(src, sink); sink.on('finish', resolve); });
  const secs = (Date.now() - t0) / 1000;
  assert.equal(got, 3 * 1048576); assert.ok(secs >= 1.6, '3 MiB at 1 MiB/s (1 MiB burst) takes about 2 s: ' + secs);
});
test('storage thresholds: new uploads wait at 85% used (as df counts it, reserved blocks excluded); reading goes on',()=>{
  // 1,000,000 blocks, 50,000 reserved for root: used / (used + available).
  let used=600000;
  const st=()=>({blocks:1000000,bfree:1000000-used,bavail:1000000-used-50000,bsize:4096,files:100,ffree:100});
  const gates=guard.create(cfg,r=>r.actor,st);
  const a=fire(gates.upload,'a');assert.ok(a.accepted,'63% used'); a.res.emit('finish');
  used=800000;   // 800,000 / 950,000 = 84%
  const b=fire(gates.upload,'b');assert.ok(b.accepted,'84% used'); b.res.emit('finish');
  used=820000;   // 820,000 / 950,000 = 86%
  const c=fire(gates.upload,'c');assert.equal(c.res.statusCode,503);assert.equal(c.res.payload.error,'Locker is busy. Try again shortly.');
  const d=fire(gates.download);assert.ok(d.accepted,'downloads continue'); d.res.emit('finish');
  const low=guard.create({...cfg,ddos:{...cfg.ddos,storage_restrict_percent:60,storage_emergency_percent:70}},r=>r.actor,st);
  used=600000; assert.equal(fire(low.upload,'e').res.statusCode,503,'configurable');
  assert.throws(()=>guard.settings({...cfg,ddos:{storage_restrict_percent:150}}));
});
