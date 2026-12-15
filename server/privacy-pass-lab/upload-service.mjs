// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-070 upload role: a separate process with public issuer data only. It never loads
// access, grant, quota or WordPress code and holds no signing key. It stores the
// encrypted bytes it is given and nothing about who sent them. No logging.
//   node upload-service.mjs <config.json>
// config: {manifest_dir, store, port, poll_ms?, max_transfer_ms?, forbidden_paths?: [...]}
import {createServer} from 'node:http';
import {readFileSync, accessSync, constants, statSync, openSync, writeSync, fsyncSync, closeSync, renameSync, unlinkSync, readFileSync as read} from 'node:fs';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {createVerifier} from './upload-verifier.mjs';
import {admitAnonymousUpload, MAX_TRANSFER_MS} from './upload-boundary.mjs';
const fail = code => process.exit(code); // 77 permissions, 78 configuration
const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const allowed = ['manifest_dir', 'store', 'port', 'poll_ms', 'max_transfer_ms', 'forbidden_paths', 'state_file'];
if (Object.keys(cfg).some(k => !allowed.includes(k)) || typeof cfg.manifest_dir !== 'string' || typeof cfg.store !== 'string') fail(78);
if (typeof process.getuid === 'function' && process.getuid() === 0) fail(77); // never as root
for (const p of cfg.forbidden_paths || []) { let readable = false; try { accessSync(p, constants.R_OK); readable = true; } catch {} if (readable) fail(77); }
const st = statSync(cfg.store); if (!st.isDirectory() || st.uid !== process.getuid() || (st.mode & 0o077)) fail(77);
const startedAt = Date.now(), maxTransferMs = cfg.max_transfer_ms ?? MAX_TRANSFER_MS;
const verifier = createVerifier({manifestDir: cfg.manifest_dir, startedAt, stateFile: cfg.state_file || null}); let current = null;
function refresh() { current = verifier.current(); }
refresh(); setInterval(refresh, cfg.poll_ms ?? 2000).unref();
const id = () => randomBytes(18).toString('base64url');
const send = (res, code, body) => { res.writeHead(code, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}); res.end(JSON.stringify(body)); };
createServer((req, res) => {
  refresh();
  if (req.method === 'GET' && req.url === '/api/upload/epoch') return current ? send(res, 200, {digest: current.digest}) : send(res, 503, {});
  if (req.method === 'GET' && /^\/store\/[A-Za-z0-9_-]{24}$/.test(req.url)) {
    try { const b = read(join(cfg.store, req.url.slice(7))); res.writeHead(200, {'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store'}); return res.end(b); } catch { return send(res, 404, {}); }
  }
  if (req.method !== 'POST' || req.url !== '/up') return send(res, 404, {});
  if (!current) return send(res, 503, {});
  // No direct-authorization fallback exists in this role: access credentials are refused outright.
  const gate = admitAnonymousUpload(current.redemption, req.headers, {maxTransferMs});
  if (!gate) { req.resume(); return send(res, 403, {}); }
  const name = id(), tmp = join(cfg.store, '.' + name), fd = openSync(tmp, 'wx', 0o600); let ok = true;
  req.on('data', b => { if (ok && gate.consume(b.length)) writeSync(fd, b); else ok = false; });
  req.on('end', () => {
    if (ok && gate.finish()) { fsyncSync(fd); closeSync(fd); renameSync(tmp, join(cfg.store, name)); return send(res, 200, {id: name}); }
    closeSync(fd); try { unlinkSync(tmp); } catch {} gate.abort(); send(res, 413, {});
  });
  req.on('error', () => { gate.abort(); try { closeSync(fd); unlinkSync(tmp); } catch {} });
}).listen(cfg.port, '127.0.0.1');
