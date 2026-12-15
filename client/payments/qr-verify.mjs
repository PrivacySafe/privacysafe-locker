// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Verifies that every payment QR code decodes back to exactly its payment link, as
// the browser actually draws it (with the coin's icon in the center), at phone-screen
// and small sizes. Renders in headless Chrome and decodes with jsQR (test only).
// Usage: node qr-verify.mjs [/path/to/chrome]   Exit status 0 only if all decode.
import {mkdtempSync, copyFileSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import * as P from './src/index.mjs';
import {SAMPLES, bolt11} from './test-vectors.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const chrome = process.argv[2] || '/usr/bin/google-chrome';
const cases = [];
for (const a of P.ASSETS) {
  if (!SAMPLES[a.id]) continue;
  const raw = {a: a.id, v: SAMPLES[a.id]};
  if (a.id === 'spl') Object.assign(raw, {m: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', y: 'TKN'});
  if (a.id === 'xrp') raw.t = '4294967295';
  const e = P.normalizeEntry(raw);
  if (!e) throw Error('sample invalid: ' + a.id);
  const d = P.describe(e);
  const amount = d.amountOK ? (d.decimals >= 8 ? '0.00012345' : '12.34') : '';
  const value = P.paymentURI(e, {amount, label: 'Sam Example', message: 'Thank you'}).uri || e.v;
  cases.push({id: a.id, value, mark: P.ICONS[a.id]});
}
// Lightning invoices: a typical one, and a long one that is past the 600-character
// limit and so is drawn without a center mark.
cases.push({id: 'lightning-invoice', value: 'lightning:' + bolt11({desc: 'Coffee and a pastry'}), mark: P.ICONS.lightning});
cases.push({id: 'lightning-long', value: 'lightning:' + bolt11({desc: 'x'.repeat(400)}), mark: P.ICONS.lightning});

const dir = mkdtempSync(join(tmpdir(), 'qr-verify-'));
try {
  copyFileSync(join(here, '../js/qr-local.js'), join(dir, 'qr-local.js'));
  copyFileSync(join(here, 'node_modules/jsqr/dist/jsQR.js'), join(dir, 'jsQR.js'));
  writeFileSync(join(dir, 'cases.js'), 'var CASES = ' + JSON.stringify(cases) + ';');
  writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><pre id="out">pending</pre>
<script src="qr-local.js"></script><script src="jsQR.js"></script><script src="cases.js"></script>
<script>
function decodeAt(svg, px) {
  return new Promise(function (ok) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = c.height = px;
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, px, px); g.drawImage(img, 0, 0, px, px);
      var r = jsQR(g.getImageData(0, 0, px, px).data, px, px, {inversionAttempts: 'dontInvert'});
      ok(r ? r.data : null);
    };
    img.onerror = function () { ok('IMAGE-ERROR'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
(async function () {
  var out = [];
  for (var c of CASES) {
    var svg = lockerQRCodeSVG(c.value, {mark: c.mark, max: 1400});
    var marked = svg.indexOf('<image') >= 0, res = {}, view = +/viewBox="0 0 ([0-9]+)/.exec(svg)[1];
    // The app draws codes at 3 or more CSS pixels per module (payments-ui.js), and
    // phone screens have 2 or more device pixels per CSS pixel.
    for (var k of [3, 4, 6]) res[k] = (await decodeAt(svg, view * k)) === c.value;
    out.push({id: c.id, len: c.value.length, view: view, marked: marked, ok: res});
  }
  document.getElementById('out').textContent = JSON.stringify(out);
})();
</script>`);
  const r = spawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=600000', '--dump-dom', 'file://' + join(dir, 'index.html')], {encoding: 'utf8', timeout: 300000});
  const m = /<pre id="out">(.*?)<\/pre>/s.exec(r.stdout || '');
  if (!m || m[1] === 'pending') { console.error('No result from the browser', r.stderr && r.stderr.slice(-500)); process.exit(2); }
  const rows = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
  let bad = 0;
  for (const row of rows) {
    const pass = [3, 4, 6].every(k => row.ok[k]);
    if (!pass) bad++;
    console.log((pass ? 'ok   ' : 'FAIL ') + row.id.padEnd(18) + ' chars=' + String(row.len).padStart(4) + ' center-icon=' + (row.marked ? 'yes' : 'no ') + ' modules=' + String(row.view).padStart(3) + ' decoded at 3/4/6 px per module=' + [3, 4, 6].map(k => row.ok[k] ? 'y' : 'n').join('/'));
  }
  console.log(bad ? bad + ' failed' : 'all ' + rows.length + ' payment QR codes decode to their exact link');
  process.exitCode = bad ? 1 : 0;
} finally { rmSync(dir, {recursive: true, force: true}); }
