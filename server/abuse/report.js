/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The Locker services' side of abuse protection: report abuse the application can see to the
 * local guard, and follow its defense mode. Fire and forget: a bounded in-memory queue (dropped,
 * never written anywhere, when full), short timeouts, no retries, and nothing at all if the guard
 * isn't running. A report holds the source address and a fixed category only; never a Locker,
 * a path, a token or anything about the request. Sources that aren't a real peer address
 * (loopback, for example everything arriving through Tor) are never reported. */
'use strict';
const http = require('http');
const MAX_QUEUE = 256, MAX_SOCKETS = 2;
const CATEGORIES = new Set(['upload-flood', 'protocol-abuse', 'resource-exhaustion', 'authorization-flood', 'request-flood']);

function settings(config) {
  const a = config.abuse_protection;
  if (a === undefined) return null;
  if (!a || typeof a !== 'object' || Array.isArray(a)) throw Error('abuse_protection must be an object');
  for (const k of Object.keys(a)) if (k !== 'events_socket') throw Error('Unknown abuse_protection setting: ' + k);
  if (typeof a.events_socket !== 'string' || !/^\/[A-Za-z0-9._/-]{1,200}$/.test(a.events_socket) || a.events_socket.includes('..'))
    throw Error('abuse_protection.events_socket must be an absolute path');
  return {socket: a.events_socket};
}
function create(config) {
  const s = settings(config);
  const state = {mode: 'normal', factor: 1, dropped: 0};
  if (!s) return {report() {}, aggregate() {}, mode: () => state, close() {}};
  const agent = new http.Agent({keepAlive: true, maxSockets: MAX_SOCKETS, maxFreeSockets: 1});
  let inflight = 0;
  function send(body) {
    if (inflight >= MAX_QUEUE) { state.dropped++; return; }
    inflight++;
    const data = JSON.stringify(body);
    const req = http.request({socketPath: s.socket, method: 'POST', path: '/event', agent, timeout: 1000,
      headers: {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data)}}, (res) => { res.resume(); res.on('end', done); res.on('error', done); });
    let fin = false; function done() { if (!fin) { fin = true; inflight--; } }
    req.on('timeout', () => req.destroy()); req.on('error', done); req.on('close', done);
    req.end(data);
  }
  function peer(req) {
    // req.ip honors X-Forwarded-For only from the local proxy (trust proxy: loopback), which sets
    // it from the TCP peer; a client-supplied header can't name someone else.
    const N = require('./net-addr');
    const a = N.address(req && req.ip);
    if (!a) return null;
    return N.special(N.network(a.text)) ? null : a.text;
  }
  function report(req, category) {
    if (!CATEGORIES.has(category)) return;
    const src = peer(req);
    if (src) send({src, category});
  }
  function aggregate(name) { send({aggregate: name}); }
  // The defense mode (normal, elevated, emergency): asked every few seconds; normal if unknown.
  function poll() {
    const req = http.request({socketPath: s.socket, method: 'GET', path: '/mode', agent, timeout: 1000}, (res) => {
      let d = ''; res.on('data', (x) => { if (d.length < 256) d += x; });
      res.on('end', () => { try { const m = JSON.parse(d); if (['normal', 'elevated', 'emergency'].includes(m.mode)) { state.mode = m.mode; state.factor = Number(m.factor) || 1; } } catch (_) {} });
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => { state.mode = 'normal'; state.factor = 1; });
    req.end();
  }
  const timer = setInterval(poll, 5000); if (timer.unref) timer.unref(); poll();
  return {report, aggregate, mode: () => state, close() { clearInterval(timer); agent.destroy(); }};
}
module.exports = {create, settings, CATEGORIES};
