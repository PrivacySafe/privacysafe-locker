# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Saving a large download straight to a file (D61, AUD-074). The recipient chooses "Save to a
file" while the Locker downloads; records are written through the browser's File System Access
writer and the file is put in place only after everything authenticates. The save dialog is
replaced by a file in the page's private storage (the same writer API; a test cannot click a
native dialog). That file already holds a known "existing document" before every save.
Checks:
  - a good save replaces it with the sender's file, byte-identical and named as sent, and no
    Download button or decrypted copy is offered in the page;
  - the existing document keeps its exact original bytes after: an altered download (failed
    authentication), a download cut off mid-transfer (truncated, interrupted), a full disk
    (the writer refuses), canceling by leaving the page, closing the tab (renderer gone), and a
    location chosen only after the download ended. Locker never deletes the chosen file.
A small local proxy in front of the Locker slows the download (so choices land mid-transfer)
and can alter or cut it. BASE: an open (no access) Locker. Synthetic random files only."""
import hashlib, http.server, json, os, socketserver, sys, tempfile, threading, time, urllib.error, urllib.request
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8090/').rstrip('/'); EXE = os.environ.get('CHROMIUM') or None
MB = int(os.environ.get('SAVE_MB', '24'))
tmp = tempfile.mkdtemp(); src = os.path.join(tmp, 'large file.bin')
with open(src, 'wb') as f:
    for _ in range(MB): f.write(os.urandom(1 << 20))
SHA = hashlib.sha256(open(src, 'rb').read()).hexdigest()
ORIGINAL = ('This is an existing document that must survive. ' * 400).encode()
ORIG_SHA = hashlib.sha256(ORIGINAL).hexdigest()
mode = {'v': 'slow'}   # slow | alter | cut
class Proxy(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_GET(self):
        try: r = urllib.request.urlopen(urllib.request.Request(BASE + self.path, headers={k: v for k, v in self.headers.items() if k.lower() not in ('host', 'connection')}), timeout=120)
        except urllib.error.HTTPError as e: r = e   # 304, 404: passed through as they are
        body = r.read(); store = self.path.startswith('/store/')
        if store and mode['v'] == 'alter': body = bytearray(body); body[int(len(body) * 0.95)] ^= 1; body = bytes(body)
        self.send_response(r.status)
        for k, v in r.headers.items():
            if k.lower() not in ('transfer-encoding', 'connection', 'content-length'): self.send_header(k, v)
        self.send_header('Content-Length', str(len(body))); self.end_headers()
        if not store: self.wfile.write(body); return
        stop = int(len(body) * 0.8) if mode['v'] == 'cut' else len(body)
        for i in range(0, stop, 262144):            # about 8 MB/s
            self.wfile.write(body[i:min(i + 262144, stop)]); self.wfile.flush(); time.sleep(0.03)
        if stop < len(body): self.close_connection = True; self.connection.shutdown(2)
class Server(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
proxy = Server(('127.0.0.1', 0), Proxy); threading.Thread(target=proxy.serve_forever, daemon=True).start()
PROXY = 'http://127.0.0.1:%d' % proxy.server_address[1]
PICKER = """
window.__writes = 0;
window.showSaveFilePicker = async function (o) {
  window.__suggested = o && o.suggestedName;
  if (window.__pickerDelay) await new Promise((ok) => setTimeout(ok, window.__pickerDelay));
  const dir = await navigator.storage.getDirectory(), h = await dir.getFileHandle('saved.bin', {create: true});
  if (!window.__diskFull) return h;
  // A full disk: the writer refuses after a few records.
  return {createWritable: async () => { const w = await h.createWritable(); return {
    write: async (b) => { if (++window.__writes > 3) throw new DOMException('No space left', 'QuotaExceededError'); return w.write(b); },
    close: () => w.close(), abort: () => w.abort()}; }};
};"""
SEED = """async (bytes) => { const dir = await navigator.storage.getDirectory(), h = await dir.getFileHandle('saved.bin', {create: true});
  const w = await h.createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); return true; }"""
OPFS = """async () => {
  const dir = await navigator.storage.getDirectory(); let h;
  try { h = await dir.getFileHandle('saved.bin'); } catch (e) { return {exists: false}; }
  const f = await h.getFile(), d = new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()));
  return {exists: true, size: f.size, sha: Array.from(d, (x) => x.toString(16).padStart(2, '0')).join('')};
}"""
o = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=EXE)
    s = b.new_context().new_page(); s.goto(BASE + '/'); s.wait_for_selector('#hometiles'); time.sleep(1)
    s.set_input_files('#filepicker', src)
    s.wait_for_selector('.view-lock', state='visible', timeout=60000); s.locator('.view-lock .btn.primary').last.click()
    end = time.time() + 600
    while time.time() < end and not s.locator('.share-link-row .field').count(): time.sleep(0.3)
    link = s.locator('.share-link-row .field').first.get_attribute('data-link').replace(BASE, PROXY)
    def recipient(how='good'):
        mode['v'] = {'altered': 'alter', 'cut': 'cut'}.get(how, 'slow')
        ctx = b.new_context(); ctx.add_init_script(PICKER + ('window.__pickerDelay = 20000;' if how == 'late' else '') + ('window.__diskFull = true;' if how == 'diskfull' else ''))
        r = ctx.new_page(); r.goto(PROXY + '/'); r.evaluate(SEED, list(ORIGINAL))
        r.goto(link); r.get_by_role('button', name='Open Locker').click()
        r.wait_for_selector('.save-offer button', timeout=60000); r.locator('.save-offer button').click()
        res = {}
        if how in ('leave', 'close'):
            time.sleep(1.5)
            if how == 'leave': r.goto(PROXY + '/')
            else: r.close(); r = ctx.new_page(); r.goto(PROXY + '/')
            time.sleep(1)
        else:
            end = time.time() + 300
            while time.time() < end:
                if r.locator('.downloadexplain[role=status]').count() or r.locator('.oops-text').count() or (how == 'late' and r.locator('a[download]').count()): break
                time.sleep(0.3)
            if how == 'late': time.sleep(25)
            res = {'saved_message': r.locator('.downloadexplain[role=status]').count() == 1, 'error_shown': r.locator('.oops-text').count() == 1,
                   'download_button_visible': r.locator('#dlbtn').is_visible(), 'suggested': r.evaluate('window.__suggested')}
        res['file'] = r.evaluate(OPFS); ctx.close(); return res
    good = recipient()
    o['saved_shows_message'] = good['saved_message'] and not good['error_shown']
    o['saved_file_identical'] = good['file'].get('sha') == SHA
    o['suggested_sender_name'] = good['suggested'] == 'large file.bin'
    o['no_download_button_or_copy_in_page'] = not good['download_button_visible']
    o['detail'] = {}
    for how in ('altered', 'cut', 'diskfull', 'leave', 'close', 'late'):
        res = recipient(how)
        o['existing_document_kept_after_' + how] = res['file'].get('sha') == ORIG_SHA
        if how in ('altered', 'cut', 'diskfull'): o['refused_' + how] = res['error_shown'] and not res['saved_message']
        if how == 'late': o['late_choice_opens_in_page'] = res['download_button_visible'] and not res['saved_message']
        o['detail'][how] = res['file'].get('size')
    b.close()
proxy.shutdown()
print(json.dumps(o, indent=1))
fail = [k for k, v in o.items() if v is False]
print('all checks passed' if not fail else 'FAILED: ' + ', '.join(fail)); sys.exit(1 if fail else 0)
