// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Memory of a large-file send and receive, measured the way a person's browser runs it: Chromium
// driven over its DevTools protocol WITHOUT network recording (Playwright records every request
// and response body, which by itself holds hundreds of megabytes in the browser process and
// would hide what Locker does). Synthetic random file; sender and recipient in separate
// profiles' contexts. Reports resident memory growth per Chromium process type during the
// upload and during the recipient's download and decryption, and checks the bytes round-trip.
//   BASE=http://127.0.0.1:8090/ CHROMIUM=/path/to/chrome LARGE_MB=256 node tests/browser/large_file_memory.mjs
// SAVE=1: the recipient saves straight to a file (D61) instead of opening it in the page; the save
// dialog is replaced by a file in the page's private storage, found on disk afterwards and compared.
import {spawn} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
const BASE = process.env.BASE || 'http://127.0.0.1:8090/', EXE = process.env.CHROMIUM, MB = Number(process.env.LARGE_MB || 256), SAVE = process.env.SAVE === '1';
const PICKER = "window.showSaveFilePicker = async () => (await navigator.storage.getDirectory()).getFileHandle('saved.bin', {create: true});";
if (!EXE) { console.error('set CHROMIUM'); process.exit(2); }
const WAIT = (300 + 2 * MB) * 1000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'locker-mem-')), file = path.join(tmp, 'large.bin'), downloads = path.join(tmp, 'downloads');
fs.mkdirSync(downloads);
{ const fd = fs.openSync(file, 'w'); for (let i = 0; i < MB; i++) fs.writeSync(fd, crypto.randomBytes(1048576)); fs.closeSync(fd); }
const sha = (p) => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(p).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', no); });
function largest(dir) {   // the saved file, somewhere in the profile's private storage
  let best = null;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const b = largest(p); if (b && (!best || b.size > best.size)) best = b; }
    else if (e.isFile()) { const size = fs.statSync(p).size; if (!best || size > best.size) best = {p, size}; }
  }
  return best;
}
const port = 9300 + Math.floor(Math.random() * 500);
const ch = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-component-update', '--no-first-run', '--remote-debugging-port=' + port, '--user-data-dir=' + path.join(tmp, 'profile'), 'about:blank'], {stdio: 'ignore'});
function rss() {   // every process descended from the launched Chromium, by type
  const parent = {}, info = {};
  for (const p of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    try { const st = fs.readFileSync(`/proc/${p}/stat`, 'latin1'); parent[p] = st.slice(st.lastIndexOf(')') + 2).split(' ')[1]; info[p] = true; } catch {}
  }
  const ours = (p) => { for (let q = p, i = 0; q && i < 50; q = parent[q], i++) if (Number(q) === ch.pid) return true; return false; };
  const t = {};
  for (const p in info) {
    if (!ours(p)) continue;
    try {
      const c = fs.readFileSync(`/proc/${p}/cmdline`, 'latin1').replace(/\0/g, ' '), sub = c.match(/--utility-sub-type=\S*\.(\w+)/);
      const ty = (c.match(/--type=(\S+)/) || [, 'browser'])[1] + (sub ? ':' + sub[1] : '');
      // Anonymous and shared memory: what the browser actually holds. File-backed pages (the
      // chosen file read through the page cache) are reclaimable and reported apart.
      const st = fs.readFileSync(`/proc/${p}/status`, 'latin1'), kb = (k) => Number((st.match(new RegExp(k + ':\\s+(\\d+)')) || [, 0])[1]);
      t[ty] = (t[ty] || 0) + ((kb('RssAnon') + kb('RssShmem')) >> 10); t.file_backed = (t.file_backed || 0) + (kb('RssFile') >> 10);
    } catch {}
  }
  t.total = Object.entries(t).filter(([k]) => k !== 'file_backed').reduce((x, [, y]) => x + y, 0); return t;
}
const grow = (a, b) => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - (a[k] || 0)]).filter(([, v]) => Math.abs(v) >= 5));
let ws, n = 0; const wait = new Map();
async function connect() {
  for (let i = 0; i < 50; i++) { try { const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); ws = new WebSocket(v.webSocketDebuggerUrl); break; } catch { await sleep(200); } }
  await new Promise((r) => ws.onopen = r);
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.no(Error(JSON.stringify(d.error))) : w.ok(d.result); } };
}
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; wait.set(id, {ok, no}); ws.send(JSON.stringify({id, method, params, sessionId})); });
async function tab(url, init) {
  // A fresh private context, except when saving to a file: private contexts keep a page's storage
  // in memory, so the saving recipient uses the profile on disk, as a person's browser does.
  const {browserContextId} = init ? {} : await send('Target.createBrowserContext', {disposeOnDetach: true});
  const {targetId} = await send('Target.createTarget', init ? {url: 'about:blank'} : {url: 'about:blank', browserContextId});
  const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
  const s = {id: sessionId, context: browserContextId, eval: async (expression) => (await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true}, sessionId)).result.value};
  await send('Page.enable', {}, sessionId);
  if (init) {   // saving to a file: a choice made mid-download, so the network is held to 64 MB/s
    await send('Page.addScriptToEvaluateOnNewDocument', {source: init}, sessionId);
    await send('Network.enable', {maxTotalBufferSize: 0, maxResourceBufferSize: 0}, sessionId);   // no body recording
    await send('Network.emulateNetworkConditions', {offline: false, latency: 0, downloadThroughput: 64 * 1048576, uploadThroughput: -1}, sessionId);
  }
  await send('Page.navigate', {url}, sessionId);
  return s;
}
async function until(s, expr, ms, sample) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (sample) sample(); try { if (await s.eval(expr)) return true; } catch {} await sleep(300); }
  throw Error('timed out waiting for ' + expr);
}
const o = {file_mb: MB, recipient: SAVE ? 'saves to a file' : 'opens in the page'};
try {
  await connect();
  // Sender
  const s = await tab(BASE);
  await until(s, "!!document.querySelector('#hometiles')", 30000); await sleep(1000);
  const {root} = await send('DOM.getDocument', {}, s.id); const {nodeId} = await send('DOM.querySelector', {nodeId: root.nodeId, selector: '#filepicker'}, s.id);
  const base = rss(); let peak = {...base}; const sample = () => { const r = rss(); for (const k in r) peak[k] = Math.max(peak[k] || 0, r[k]); };
  await send('DOM.setFileInputFiles', {nodeId, files: [file]}, s.id);
  await until(s, "(()=>{const v=document.querySelector('.view-lock');return !!v&&v.offsetParent!==null})()", 60000);
  await s.eval("(()=>{const b=document.querySelectorAll('.view-lock .btn.primary');b[b.length-1].click();return 1})()");
  const t0 = Date.now();
  await until(s, "!!document.querySelector('.share-link-row .field')||!!window.lockerUploadError", WAIT, sample);
  const err = await s.eval('window.lockerUploadError||""'); if (err) throw Error('upload error: ' + err);
  o.baseline_mb = base; o.upload_seconds = Math.round((Date.now() - t0) / 100) / 10; o.upload_growth_mb = grow(base, peak);
  const link = await s.eval("document.querySelector('.share-link-row .field').getAttribute('data-link')");
  await sleep(3000);
  // Recipient (a fresh context: nothing from the sender)
  const r = await tab(link, SAVE ? PICKER : null);
  await until(r, "[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Open Locker')", 30000); await sleep(500);
  const dbase = rss(); peak = {...dbase};
  await r.eval("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Open Locker').click()");
  const t1 = Date.now();
  if (SAVE) {
    await until(r, "!!document.querySelector('.save-offer button')", WAIT, sample);
    await r.eval("document.querySelector('.save-offer button').click()");
    await until(r, "!!document.querySelector('.downloadexplain[role=status]')||!!document.querySelector('.oops-text')", WAIT, sample);
    o.download_seconds = Math.round((Date.now() - t1) / 100) / 10; o.download_growth_mb = grow(dbase, peak);
    if (await r.eval("!!document.querySelector('.oops-text')")) throw Error('the recipient could not save the file');
    const saved = largest(path.join(tmp, 'profile'));
    o.saved_bytes = saved && saved.size; o.round_trip = !!saved && saved.size === MB * 1048576 && await sha(saved.p) === await sha(file);
    if (!o.round_trip) o.saved_path = saved && path.relative(tmp, saved.p);
    throw 'done';
  }
  await until(r, "!!document.querySelector('a[download]')", WAIT, sample);
  o.download_seconds = Math.round((Date.now() - t1) / 100) / 10; o.download_growth_mb = grow(dbase, peak);
  await send('Browser.setDownloadBehavior', {behavior: 'allowAndName', downloadPath: downloads, browserContextId: r.context});
  await r.eval("document.querySelector('#dlbtn').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
  const end = Date.now() + WAIT; let got = null;
  while (Date.now() < end) { const f = fs.readdirSync(downloads).filter((x) => !x.endsWith('.crdownload')).map((x) => path.join(downloads, x)).find((p) => fs.statSync(p).size === MB * 1048576); if (f) { got = f; break; } await sleep(500); }
  o.round_trip = !!got && await sha(got) === await sha(file);
} catch (e) { if (e !== 'done') o.error = String(e.message || e).slice(0, 300); }
finally { try { ch.kill(); } catch {} await sleep(500); fs.rmSync(tmp, {recursive: true, force: true}); }
console.log(JSON.stringify(o, null, 1));
const bad = o.error || o.round_trip !== true; console.log(bad ? 'FAILED' : 'all checks passed'); process.exit(bad ? 1 : 0);
