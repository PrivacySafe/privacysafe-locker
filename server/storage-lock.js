/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * One serving process per storage folder (AUD-032). Before startup cleanup touches anything, the
 * server binds a local socket named after the storage folder's resolved real path, so path aliases
 * (symlinks, "..") share one lock. The operating system releases it the moment the process ends,
 * so a crash leaves nothing stale. On the Linux kernel it is an abstract socket (no file at all); elsewhere a
 * socket file in the temporary folder, readable only by its owner, probed before reuse. A second
 * server on the same storage refuses to start without changing anything.
 *
 * Then an operating-system lock on the storage filesystem itself: a kernel flock on a file inside the
 * storage folder. It holds across containers, network namespaces and bind mounts on the same host,
 * because it belongs to the file, not to a name. Node has no flock, so a small flock(1) child holds
 * it; the child exits when this process's pipe to it closes, so a crash leaves nothing stale. If the
 * child ever ends while this process runs, exclusivity is lost and the process stops (fails closed).
 */
'use strict';
const net = require('net'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');

function name(config) {
  const real = fs.realpathSync(config.path.store);
  const h = crypto.createHash('sha256').update('privacysafe-locker-storage-v1|' + real).digest('hex').slice(0, 40);
  return process.platform === 'linux' ? '\0privacysafe-locker-' + h : path.join(os.tmpdir(), 'privacysafe-locker-' + h + '.sock');
}
const held = new Map();
// A previous holder may be ending this instant (a quick restart): try for about 1.5 seconds before "busy".
function fileLock(config, cb, tries) {
  const left = tries === undefined ? 10 : tries;
  return fileLockOnce(config, (err, child) => {
    if (err && left > 1 && /already using this storage/.test(err.message)) return setTimeout(() => fileLock(config, cb, left - 1), 150);
    cb(err, child);
  });
}
function fileLockOnce(config, cb) {
  if (process.platform !== 'linux') return cb(null, null);   // elsewhere (development only): the socket lock
  // Every folder this server changes is locked, not only the file store: two servers sharing the access-state
  // folder (or any other) with different stores must not both run. Each distinct real folder once.
  let files; try { files = mutableFolders(config).map((d) => path.join(d, '.locker-storage.lock')); } catch (e) { return cb(e); }
  const args = []; files.forEach((f, i) => { if (i) args.push('flock'); args.push('-n', f); });   // nested: flock -n a flock -n b ... sh -c
  args.push('sh', '-c', 'echo held; exec cat >/dev/null');
  let child; try { child = require('child_process').spawn('flock', args, {stdio: ['pipe', 'pipe', 'ignore']}); } catch (e) { return cb(e); }
  let done = false, out = '';
  const finish = (err, c) => { if (done) return; done = true; clearTimeout(timer); if (err) { try { child.kill(); } catch (_) {} } cb(err, c); };
  const timer = setTimeout(() => finish(Error('Could not take the storage lock in time')), 10000);
  child.once('error', (e) => finish(e.code === 'ENOENT' ? Error('flock (util-linux) is required to guard the storage folder') : e));
  child.stdout.on('data', (d) => { out += d; if (out.includes('held')) finish(null, child); });
  child.once('exit', () => finish(busy(config)));   // ended before holding the lock: another holder has it
}
function mutableFolders(config) {
  const p = config.path || {}, a = config.access || {}, seen = new Set(), out = [];
  for (const d of [p.store, p.temp, p.reservations, p.short_links, p.reports, a.enabled ? a.accounts_dir : null]) {
    if (!d) continue;
    fs.mkdirSync(d, {recursive: true, mode: 0o700});   // the server makes these anyway; a lock needs them to exist
    const r = fs.realpathSync(d); if (!seen.has(r)) { seen.add(r); out.push(r); }
  }
  return out.sort();   // a fixed order, so two servers can never hold each other's locks halfway
}
function busy(config) { return Error('Another Locker server is already using this storage (' + config.path.store + '); this one will not start.'); }
function acquire(config, cb) {
  let n; try { n = name(config); } catch (e) { return cb(e); }
  const server = net.createServer((c) => c.destroy());
  const done = () => {
    if (n[0] !== '\0') { try { fs.chmodSync(n, 0o600); } catch (_) {} }
    fileLock(config, (err, child) => {
      if (err) { server.close(); return cb(err); }
      server.unref(); held.set(n, {server, child});
      if (child) {
        for (const h of [child, child.stdin, child.stdout]) { try { h.unref(); } catch (_) {} }
        child.once('exit', () => { if (held.get(n) && held.get(n).child === child) { process.stderr.write('Storage lock lost: stopping.\n'); process.exit(70); } });
      }
      cb(null);
    });
  };
  server.once('error', (e) => {
    if (e.code !== 'EADDRINUSE') return cb(e);
    if (n[0] === '\0') return cb(busy(config));
    const probe = net.connect(n);   // a socket file: is a server still behind it?
    probe.once('connect', () => { probe.destroy(); cb(busy(config)); });
    probe.once('error', () => { try { fs.unlinkSync(n); } catch (_) {} server.once('error', cb); server.listen(n, done); });
  });
  server.listen(n, done);
}
// Tests only: give the lock back as a process exit would.
function release(config) { const n = name(config), h = held.get(n); if (h) { held.delete(n); h.server.close(); if (h.child) { try { h.child.kill(); } catch (_) {} } } }
module.exports = {acquire, release, name, fileLock, mutableFolders};
