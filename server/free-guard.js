/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Free-service fair use (free deployments only). The visitor-facing allowance (the Free plan:
 * 6 uploads and 150 MB a day by default) lives in the browser session. This is the server's
 * second layer: a temporary, aggregate count of hosted uploads per network address, so that
 * starting new browser sessions can't take unlimited storage. Above the threshold (12 uploads
 * or 300 MB of uploads per rolling 24 hours by default) the excess upload is refused and new
 * uploads from that address are restricted for 24 hours. Nothing else is restricted: opening
 * and downloading Lockers, Plans & FAQ and every local tool keep working.
 *
 * What is kept, in this process's memory only: for each address, a keyed fingerprint
 * (HMAC-SHA-256 with a random key that is never written anywhere), 24 hourly counts of uploads
 * and encrypted bytes, the uploads in progress, and an active restriction's end. No address,
 * no request history, no times beyond the hour, nothing about Lockers, files, links or keys.
 * Keys rotate every 24 hours; a key is erased once its counts can no longer matter (48 hours),
 * after which a fingerprint can't be matched to an address. A restart forgets everything.
 * An expired or removed restriction is deleted with its counts: the address starts afresh.
 *
 * Not counted: segments of one upload, retries of a request that never started an upload,
 * short-link lookups, opening and downloading. A failed or abandoned upload gives its count
 * and bytes back (the request-rate limits deal with repeated failures). Tor: every onion
 * visitor reaches the server from the local Tor proxy, so the onion service is never counted
 * here (anonymity first; the onion service keeps its own protections).
 */
'use strict';
const crypto = require('crypto');
const HOUR = 3600000, ROTATE = 24 * HOUR, MAX_ENTRIES = 50000;
function create(config, opts) {
  opts = opts || {};
  const SP = require('./service-plans'), NA = require('./abuse/net-addr');
  const policy = () => SP.fromConfig(config).free_abuse;
  const free = SP.effectivePlan(config, 'free');
  const now0 = opts.now || Date.now;
  const onion = String((config.onion_service || {}).hostname || '').toLowerCase();
  // Two generations of keys: counts made with the previous key stay usable until they no longer
  // matter; then that key is zeroed.
  let keys = [{k: crypto.randomBytes(32), born: now0()}];
  const entries = new Map();   // fingerprint -> {h: [24 x {u, b}], hour, active: n, until: 0}
  function rotate(now) {
    if (now - keys[0].born >= ROTATE) { keys.unshift({k: crypto.randomBytes(32), born: now}); }
    while (keys.length > 2 || (keys.length === 2 && now - keys[1].born >= 2 * ROTATE)) { const old = keys.pop(); old.k.fill(0); }
  }
  function fp(key, address) { return crypto.createHmac('sha256', key.k).update(String(address)).digest('base64url').slice(0, 22); }
  function find(address, now) {
    rotate(now);
    for (const key of keys) { const f = fp(key, address); if (entries.has(f)) return [f, entries.get(f)]; }
    return [fp(keys[0], address), null];
  }
  const hourOf = (t) => Math.floor(t / HOUR);
  function roll(e, now) {
    const h = hourOf(now), span = Math.max(1, Math.round(policy().period_seconds / 3600));
    if (!e.h) { e.h = []; e.hour = h; }
    const shift = Math.min(span, h - e.hour);
    for (let i = 0; i < shift; i++) { e.h.push({u: 0, b: 0}); }
    while (e.h.length > span) e.h.shift();
    if (!e.h.length) e.h.push({u: 0, b: 0});
    e.hour = h;
    return e.h.reduce((a, x) => ({u: a.u + x.u, b: a.b + x.b}), {u: 0, b: 0});
  }
  function idle(e, now) { return e.active === 0 && !(e.until > now) && roll(e, now).u === 0 && roll(e, now).b === 0; }
  function sweep() { const now = now0(); for (const [k, e] of entries) { if (e.until && e.until <= now) { entries.delete(k); continue; } if (idle(e, now)) entries.delete(k); } }
  const timer = setInterval(sweep, 5 * 60000); if (timer.unref) timer.unref();
  function exempt(req) {
    const host = String(req.headers && req.headers.host || '').replace(/:[0-9]{1,5}$/, '').toLowerCase();
    if (onion && host === onion) return true;   // onion visitors: never counted by address
    const a = NA.address(req.ip || (req.socket && req.socket.remoteAddress) || '');
    if (!a) return false;
    // Loopback and link-local: local services (the web server's own requests, the onion
    // proxy), never a visitor. Visitors arrive through the web server with their address.
    if (NA.special({fam: a.fam, lo: a.n, hi: a.n})) return true;
    return policy().exempt.some((x) => { const r = NA.network(x); return r && NA.contains(r, {fam: a.fam, lo: a.n, hi: a.n}); });
  }
  function refuse(res, e, now) {
    const left = Math.max(1, Math.ceil((e.until - now) / 1000));
    res.setHeader('Retry-After', String(left));
    res.setHeader('Cache-Control', 'no-store');
    // No thresholds, counts or address details in the answer: only when uploads open again.
    return res.status(429).json({error: 'Too many uploads. Try again in 24 hours.', code: 20, restricted: true, retry_after_seconds: left});
  }
  // Admission (once per upload: /up, or /up/begin for a segmented upload). Settles once when
  // the response ends: success keeps the count and the bytes received; anything else gives
  // them back.
  function middleware(req, res, next) {
    if (!SP.freeDeployment(config) || exempt(req)) return next();
    const now = now0(), address = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
    let [f, e] = find(address, now);
    if (e && e.until && e.until <= now) { entries.delete(f); e = null; }   // expired: forgotten, starts afresh
    if (e && e.until > now) return refuse(res, e, now);                   // never extended by retrying
    if (!e) {
      if (entries.size >= MAX_ENTRIES) { sweep(); if (entries.size >= MAX_ENTRIES) { res.setHeader('Retry-After', '30'); return res.status(503).json({error: 'Locker is busy. Try again shortly.', code: 15}); } }
      e = {h: null, hour: 0, active: 0, until: 0}; entries.set(f, e);
    }
    const p = policy(), used = roll(e, now);
    const declared = Number(req.headers['x-locker-upload-length'] || req.headers['content-length'] || 0);
    const bytes = Math.max(0, Math.min(Number.isSafeInteger(declared) ? declared : 0, free.max_cipher_bytes + 65536));
    const cap = SP.cipherAllowance(p.bytes);
    // Uploads in progress are already in the counts (charged at admission, given back on failure).
    if (used.u + 1 > p.uploads || used.b + bytes > cap) {
      e.until = now + p.block_seconds * 1000;   // the excess upload is refused; restricted for the block period
      return refuse(res, e, now);
    }
    const slot = e.h[e.h.length - 1]; slot.u += 1; slot.b += bytes; e.active += 1;
    let settled = false;
    const settle = () => {
      if (settled) return; settled = true;
      e.active = Math.max(0, e.active - 1);
      // A segmented upload's session response reports its own outcome.
      const o = typeof res.outcome === 'function' ? res.outcome() : null;
      const ok = o ? o.code >= 200 && o.code < 300 : typeof res.outcome !== 'function' && res.statusCode >= 200 && res.statusCode < 300;
      if (!entries.has(f)) return;   // removed or expired meanwhile: nothing to give back or keep
      if (!ok) { slot.u = Math.max(0, slot.u - 1); slot.b = Math.max(0, slot.b - bytes); }
    };
    res.on('finish', settle); res.on('close', settle);
    next();
  }
  // Administrator removal: one address (its current fingerprints) or everything.
  function clear(address) {
    if (address === undefined) { const n = entries.size; entries.clear(); return n; }
    const now = now0(); rotate(now); let n = 0;
    for (const key of keys) { if (entries.delete(fp(key, address))) n++; }
    return n;
  }
  function size() { return entries.size; }
  function restrictedCount() { const now = now0(); let n = 0; for (const e of entries.values()) if (e.until > now) n++; return n; }
  function stop() { clearInterval(timer); for (const k of keys) k.k.fill(0); keys = []; entries.clear(); }
  return {middleware, clear, size, restrictedCount, stop, sweep, _entries: entries};
}
module.exports = {create, MAX_ENTRIES};
