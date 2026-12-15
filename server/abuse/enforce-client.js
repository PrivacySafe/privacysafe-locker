/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The guard's side of the enforcement helper (enforcer.js): one connection, one request in flight.
 * Automatic blocks are coalesced: decisions wait at most a tenth of a second in a bounded map (one
 * entry per address, so repeats collapse) and go to the helper in batches, so a flood of events
 * becomes a few requests, never one subprocess per event. When the map is full, new decisions are
 * dropped and counted (back-pressure); the kernel throttles keep working regardless. Administrator
 * operations are queued in order behind any batch already sent, and an unblock first cancels
 * pending decisions inside its range, so nothing queued before an unblock can recreate the block.
 * Pending decisions older than a minute are dropped: the map is never a record. */
'use strict';
const net = require('net');

function createClient(opts) {
  const socketPath = opts.socketPath;
  const maxPending = opts.maxPending || 8192, batch = opts.batch || 2048, interval = opts.interval || 100;
  const mono = opts.mono || (() => Date.now());
  const pending = new Map();    // address text -> {fam, n, seconds, category, t}
  const queue = [];             // [{msg, resolve, reject}] administrator and maintenance requests, in order
  let sock = null, connected = false, busy = null, buf = '', backoff = 500, closed = false, timer = null;
  const stats = {dropped: 0, failures: 0, sent: 0};

  function connect() {
    if (closed || sock) return;
    const s = net.createConnection(socketPath);
    sock = s; s.setEncoding('utf8');
    s.on('connect', () => { connected = true; backoff = 500; if (opts.onConnect) opts.onConnect(); pump(); });
    s.on('data', (d) => {
      buf += d; if (buf.length > 64 * 1048576) { buf = ''; s.destroy(); return; }
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        const b = busy; busy = null;
        if (b) { clearTimeout(b.timer); let r; try { r = JSON.parse(line); } catch (_) { r = {ok: false, error: 'bad answer'}; } r.ok ? b.resolve(r.result) : b.reject(Error(r.error || 'failed')); }
        pump();
      }
    });
    const down = () => {
      if (sock !== s) return;
      sock = null; connected = false; buf = '';
      if (busy) { clearTimeout(busy.timer); busy.reject(Error('enforcement helper unavailable')); busy = null; }
      if (!closed) setTimeout(connect, backoff).unref();
      backoff = Math.min(backoff * 2, 10000);
    };
    s.on('error', down); s.on('close', down);
  }
  function send(msg, resolve, reject, ms) {
    busy = {resolve, reject, timer: setTimeout(() => { if (busy) { const b = busy; busy = null; b.reject(Error('enforcement helper timed out')); if (sock) sock.destroy(); } }, ms || 60000)};
    sock.write(JSON.stringify(msg) + '\n');
  }
  function pump() {
    if (!connected || busy) return;
    if (queue.length) { const q = queue.shift(); return send(q.msg, q.resolve, q.reject, q.ms); }
    if (!pending.size) return;
    const t = mono(), items = [];
    for (const [k, v] of pending) {
      pending.delete(k);
      if (t - v.t > 60000) { stats.dropped++; continue; }
      items.push([k, v.seconds, v.category]);
      if (items.length >= batch) break;
    }
    if (!items.length) return;
    stats.sent += items.length;
    send({op: 'auto-add', items}, (r) => { if (opts.onAdded) opts.onAdded(r); }, () => { stats.failures++; if (opts.onFailure) opts.onFailure(); }, 30000);
  }
  // Queue an automatic block (address already validated). False when the map is full.
  function add(a, seconds, category) {
    if (!pending.has(a.text) && pending.size >= maxPending) { stats.dropped++; return false; }
    pending.set(a.text, {fam: a.fam, n: a.n, seconds, category, t: mono()});
    if (!timer) timer = setTimeout(() => { timer = null; pump(); }, interval);
    return true;
  }
  // Forget pending decisions inside these ranges (all of them with no argument).
  function cancel(ranges) {
    let n = 0;
    for (const [k, v] of pending) if (!ranges || ranges.some((r) => r.fam === v.fam && r.lo <= v.n && v.n <= r.hi)) { pending.delete(k); n++; }
    return n;
  }
  function request(msg, ms) {
    return new Promise((resolve, reject) => {
      if (!connected) return reject(Error('enforcement helper unavailable'));
      if (queue.length >= 64) return reject(Error('enforcement helper busy'));
      queue.push({msg, resolve, reject, ms}); pump();
    });
  }
  function close() { closed = true; if (sock) sock.destroy(); }
  connect();
  return {add, cancel, request, close, connected: () => connected, pendingCount: () => pending.size, stats};
}
module.exports = {createClient};
