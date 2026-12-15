/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';

// Bounded, in-process concurrency admission. Never persists visitor IPs,
// account-to-file associations, or request identifiers to disk.
const DEFAULTS = Object.freeze({
  max_active_uploads: 4,
  max_active_uploads_per_account: 2,
  max_active_downloads: 32,
  min_free_bytes: 536870912,
  header_timeout_seconds: 15,
  request_timeout_seconds: 1800,
  socket_idle_timeout_seconds: 120,
  // Large files: the upload deadline grows with the largest allowed file at this
  // minimum rate (128 KiB/s, about 1 Mbit/s); slower uploads are refused.
  min_upload_bytes_per_second: 131072,
  // Hard ceiling on any single upload, whatever its size (6 hours).
  max_upload_seconds: 21600,
  // Service-wide ceilings that don't depend on who is asking (a botnet spread over many addresses
  // stays under every per-source limit). 0 turns a ceiling off.
  max_store_bytes: 0,                 // all stored ciphertext together
  max_stored_objects: 100000,         // number of Lockers stored
  min_free_inodes_percent: 5,         // keep this share of the filesystem's inodes free
  upload_bytes_per_10_minutes: 0,     // new ciphertext admitted service-wide in any 10 minutes
  // Service-wide request ceilings (every request, both transports, HTTP/2 included: nginx passes
  // each request on). A refusal is a 503 for everyone at that moment and an aggregate count; it
  // never names or blocks a visitor.
  max_requests_per_second: 1000,
  max_inflight_requests: 512,
  max_upload_starts_per_minute: 240,       // new uploads (one per Locker, segmented or not)
  max_download_starts_per_minute: 2400,    // Locker downloads begun
  max_authorization_requests_per_minute: 1200,   // access and provisioning requests (issuer)
  max_download_bytes_per_second: 52428800, // all downloads together (50 MiB/s); 0 = no limit
  // Neither transport may take every upload or download slot: a flood over the onion service
  // leaves room for clearnet visitors, and the other way round.
  transport_share_percent: 75,
  // Storage (percent of the filesystem in use): warnings in the admin checks at the first two,
  // new uploads refused ("Locker is busy") from the third; valid Lockers are never deleted to
  // make room. 0 turns a threshold off.
  storage_warning_percent: 70, storage_elevated_percent: 80, storage_restrict_percent: 85, storage_emergency_percent: 90
});
function settings(config) {
  const input = config.ddos || {};
  if (input === null || typeof input !== 'object' || Array.isArray(input))
    throw new Error('ddos must be an object');
  for (const name of Object.keys(input))
    if (!(name in DEFAULTS)) throw new Error('Unknown ddos setting: ' + name);
  const c = {...DEFAULTS, ...input};
  const ranges = {
    max_active_uploads: [1, 64], max_active_uploads_per_account: [1, 16],
    max_active_downloads: [1, 512], min_free_bytes: [0, 1099511627776],
    header_timeout_seconds: [5, 120], request_timeout_seconds: [60, 86400],
    socket_idle_timeout_seconds: [10, 3600], min_upload_bytes_per_second: [16384, 1073741824], max_upload_seconds: [600, 86400],
    max_store_bytes: [0, 1125899906842624], max_stored_objects: [0, 100000000], min_free_inodes_percent: [0, 50],
    upload_bytes_per_10_minutes: [0, 1125899906842624], transport_share_percent: [50, 100],
    max_requests_per_second: [0, 1000000], max_inflight_requests: [0, 100000], max_upload_starts_per_minute: [0, 1000000],
    max_download_starts_per_minute: [0, 10000000], max_authorization_requests_per_minute: [0, 10000000], max_download_bytes_per_second: [0, 1099511627776],
    storage_warning_percent: [0, 99], storage_elevated_percent: [0, 99], storage_restrict_percent: [0, 99], storage_emergency_percent: [0, 99]
  };
  for (const [key, [low, high]] of Object.entries(ranges))
    if (!Number.isSafeInteger(c[key]) || c[key] < low || c[key] > high)
      throw new Error('Invalid ddos.' + key);
  if (c.max_active_uploads_per_account > c.max_active_uploads)
    throw new Error('Per-account upload concurrency exceeds global limit');
  return c;
}
// abuse: the defense mode and aggregate reporting (abuse/report.js); optional.
function create(config, getAccount, statfs = require('node:fs').statfsSync, abuse) {
  const cfg = settings(config);
  const fs = require('node:fs'), path = require('node:path');
  let activeUploads = 0, activeDownloads = 0;
  const byTransport = {uploads: {clearnet: 0, onion: 0}, downloads: {clearnet: 0, onion: 0}};
  // Stored totals (a count and a sum: no names kept). Updated at once when this process stores
  // or deletes a Locker; counted once at start, before the server accepts requests; then
  // reconciled with the folder every minute by an asynchronous walk that yields between entries,
  // so the event loop is never held by a large folder. If the totals can't be read, new uploads
  // are refused while a ceiling is set (the safe direction) until a walk succeeds.
  let stored = {bytes: 0, objects: 0, known: false, at: 0}, walking = false;
  function countNow() {
    try {
      let bytes = 0, objects = 0;
      const dir = fs.opendirSync((config.path || {}).store);
      try { let d; while ((d = dir.readSync())) { if (d.name[0] === '.' || !d.isFile()) continue; try { bytes += fs.lstatSync(path.join(config.path.store, d.name)).size; objects++; } catch (_) {} } }
      finally { dir.closeSync(); }
      stored = {bytes, objects, known: true, at: Date.now()};
    } catch (_) {}
  }
  async function reconcile() {
    if (walking) return; walking = true;
    let bytes = 0, objects = 0, dir;
    try {
      dir = await fs.promises.opendir((config.path || {}).store, {bufferSize: 128});
      for await (const d of dir) {
        if (d.name[0] === '.' || !d.isFile()) continue;
        try { bytes += (await fs.promises.lstat(path.join(config.path.store, d.name))).size; objects++; } catch (_) {}
      }
      stored = {bytes, objects, known: true, at: Date.now()};
    } catch (_) { /* keeps the last totals; unknown at start */ }
    walking = false;
  }
  const ceilings = !!(cfg.max_store_bytes || cfg.max_stored_objects);
  if (ceilings) { countNow(); const t = setInterval(reconcile, 60000); if (t.unref) t.unref(); }
  function committed(size) { stored.bytes += Number(size) || 0; stored.objects++; }
  function removed(size) { stored.bytes = Math.max(0, stored.bytes - (Number(size) || 0)); stored.objects = Math.max(0, stored.objects - 1); }
  // Service-wide rate ceilings: token buckets and one-minute counters (numbers only).
  // Monotonic time: a wall clock moved back or forward changes nothing.
  const {performance} = require('node:perf_hooks');
  function bucket(rate, burst) {
    let tokens = burst, at = performance.now();
    const fill = () => { const now = performance.now(); tokens = Math.min(burst, tokens + Math.max(0, now - at) * rate / 1000); at = now; };
    return {take(n) { fill(); if (tokens < (n || 1)) return false; tokens -= (n || 1); return true; },
      wait(n) { fill(); tokens -= n; return tokens >= 0 ? 0 : Math.ceil(-tokens * 1000 / rate); }};
  }
  const perMinute = (limit) => bucket(limit / 60, Math.max(1, Math.ceil(limit / 6)));
  const reqBucket = cfg.max_requests_per_second ? bucket(cfg.max_requests_per_second, cfg.max_requests_per_second * 2) : null;
  const upStarts = cfg.max_upload_starts_per_minute ? perMinute(cfg.max_upload_starts_per_minute) : null;
  const downStarts = cfg.max_download_starts_per_minute ? perMinute(cfg.max_download_starts_per_minute) : null;
  const authStarts = cfg.max_authorization_requests_per_minute ? perMinute(cfg.max_authorization_requests_per_minute) : null;
  const bandwidth = cfg.max_download_bytes_per_second ? bucket(cfg.max_download_bytes_per_second, cfg.max_download_bytes_per_second) : null;
  let inflight = 0;
  const AUTH = /^\/(api\/access\/|api\/provision\/|\.well-known\/private-token-issuer-directory$)/;
  function busy(res, what) {
    if (abuse && abuse.aggregate) abuse.aggregate(what || 'global-limit');
    res.setHeader('Retry-After', '2'); res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({error: 'Locker is busy. Try again shortly.', code: 15});
  }
  // Every request: in flight and per second, service-wide; access requests per minute.
  function global(req, res, next) {
    if (cfg.max_inflight_requests && inflight >= cfg.max_inflight_requests) return busy(res);
    if (reqBucket && !reqBucket.take()) return busy(res);
    if (authStarts && AUTH.test(req.path || '') && !authStarts.take()) return busy(res);
    inflight++;
    let done = false; const end = () => { if (!done) { done = true; inflight--; } };
    res.once('finish', end); res.once('close', end);
    next();
  }
  // Downloads share one byte budget per second: a stream waits for its share, never fails.
  function throttle(stream, res) {
    if (!bandwidth) return stream.pipe(res);
    const {Transform} = require('node:stream');
    const t = new Transform({transform(chunk, _e, cb) { const ms = bandwidth.wait(chunk.length); if (ms) setTimeout(() => cb(null, chunk), Math.min(ms, 5000)); else cb(null, chunk); }});
    res.once('close', () => t.destroy());
    return stream.pipe(t).pipe(res);
  }
  // Admission budget for new ciphertext: ten one-minute buckets (numbers only).
  const window = [];
  function budgetUsed(now) { while (window.length && now - window[0].t >= 600000) window.shift(); return window.reduce((a, b) => a + b.n, 0); }
  function charge(n, now) { const t = Math.floor(now / 60000) * 60000; if (window.length && window[window.length - 1].t === t) window[window.length - 1].n += n; else window.push({t, n}); }
  const mode = () => (abuse && abuse.mode ? abuse.mode() : {mode: 'normal'}).mode;
  const onion = (config.onion_service && config.onion_service.hostname || '').toLowerCase();
  function transport(req) {
    const host = String(req.headers && req.headers.host || '').replace(/:[0-9]{1,5}$/, '').toLowerCase();
    return onion && host === onion ? 'onion' : 'clearnet';
  }
  // Ephemeral, in-memory values only. No names or IP addresses are persisted.
  const activeAccounts = new Map();
  function reject(res) {
    res.setHeader('Retry-After', '5');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({error:'Locker is busy. Try again shortly.', code: 15});
  }
  function refuse(res, what) { if (abuse && abuse.aggregate) abuse.aggregate(what); return reject(res); }
  function admission(req, res, next, upload) {
    const actor = upload && getAccount(req);
    const via = transport(req), m = mode();
    // ELEVATED halves concurrency; EMERGENCY stops new Lockers for a while (downloads go on).
    const scale = m === 'elevated' ? 0.5 : 1;
    if (upload) {
      if (m === 'emergency') {
        if (abuse && abuse.aggregate) abuse.aggregate('upload-suspended');
        res.setHeader('Retry-After', '300'); res.setHeader('Cache-Control', 'no-store');
        return res.status(503).json({error: 'New Lockers are paused for a few minutes. Please try again later.', code: 15});
      }
      const maxUp = Math.max(1, Math.floor(cfg.max_active_uploads * scale));
      if (activeUploads >= maxUp || byTransport.uploads[via] >= Math.max(1, Math.ceil(maxUp * cfg.transport_share_percent / 100)) ||
          (actor && (activeAccounts.get(actor) || 0) >= cfg.max_active_uploads_per_account))
        return refuse(res, 'admission-refused');
      const declared = Number(String((req.headers || {})['content-length'] || '')) || config.maximum_file_size;
      if (ceilings && !stored.known) return refuse(res, 'capacity');
      if (cfg.max_stored_objects && stored.objects + activeUploads >= cfg.max_stored_objects) return refuse(res, 'capacity');
      if (cfg.max_store_bytes && stored.bytes + (activeUploads + 1) * config.maximum_file_size > cfg.max_store_bytes) return refuse(res, 'capacity');
      if (cfg.upload_bytes_per_10_minutes && budgetUsed(Date.now()) + Math.min(declared, config.maximum_file_size) > cfg.upload_bytes_per_10_minutes) return refuse(res, 'capacity');
      // Prevent a few maximum-size requests from filling a nearly full disk.
      // Reserve capacity conservatively in memory; this is not a quota record.
      try {
        const stat = statfs(config.path.temp);
        const free = BigInt(stat.bavail) * BigInt(stat.bsize);
        const required = BigInt(cfg.min_free_bytes) +
          BigInt(activeUploads + 1) * BigInt(config.maximum_file_size);
        if (free < required) return refuse(res, 'capacity');
        // Storage thresholds: new uploads wait while the filesystem is this full.
        // As df computes it: used / (used + available to unprivileged users).
        const usedB = (BigInt(stat.blocks || 0) - BigInt(stat.bfree || 0)) * BigInt(stat.bsize), avail = BigInt(stat.bavail) * BigInt(stat.bsize);
        const usedPct = stat.blocks && usedB + avail > 0n ? Number(usedB * 100n / (usedB + avail)) : 0;
        const stop = [cfg.storage_restrict_percent, cfg.storage_emergency_percent].filter((x) => x > 0);
        if (stop.length && usedPct >= Math.min(...stop)) return refuse(res, 'capacity');
        // Many small files can exhaust inodes long before bytes run out.
        if (cfg.min_free_inodes_percent && Number(stat.files) > 0 && Number(stat.ffree) * 100 < Number(stat.files) * cfg.min_free_inodes_percent) return refuse(res, 'capacity');
      } catch (_) { return refuse(res, 'capacity'); }
      if (upStarts && !upStarts.take()) return refuse(res, 'global-limit');
      if (cfg.upload_bytes_per_10_minutes) charge(Math.min(declared, config.maximum_file_size), Date.now());
      activeUploads += 1; byTransport.uploads[via]++;
      if (actor) activeAccounts.set(actor, (activeAccounts.get(actor) || 0) + 1);
    } else {
      const maxDown = Math.max(1, Math.floor(cfg.max_active_downloads * scale));
      if (activeDownloads >= maxDown || byTransport.downloads[via] >= Math.max(1, Math.ceil(maxDown * cfg.transport_share_percent / 100))) return refuse(res, 'admission-refused');
      if (downStarts && !downStarts.take()) return refuse(res, 'global-limit');
      activeDownloads += 1; byTransport.downloads[via]++;
    }
    let released = false;
    function release() {
      if (released) return;
      released = true;
      if (upload) {
        activeUploads--; byTransport.uploads[via]--;
        if (actor) {
          const remain = (activeAccounts.get(actor) || 1) - 1;
          if (remain) activeAccounts.set(actor, remain);
          else activeAccounts.delete(actor);
        }
      } else { activeDownloads--; byTransport.downloads[via]--; }
    }
    // Both successful completion and disconnect/cancel return the reservation.
    res.once('finish', release);
    res.once('close', release);
    next();
  }
  return {
    stats: () => ({uploads: activeUploads, downloads: activeDownloads, stored_objects: stored.objects, stored_bytes: stored.bytes, stored_known: stored.known, inflight}),
    global, throttle, committed, removed, reconcile,
    upload: (req, res, next) => admission(req, res, next, true),
    download: (req, res, next) => admission(req, res, next, false)
  };
}
// Deadline for one upload: the base request timeout plus the time to send its declared
// size at the minimum rate, never more than max_upload_seconds. Without a size, the
// largest allowed file is assumed (the server-wide safety net).
function uploadDeadlineSeconds(config, bytes) {
  const c = settings(config), max = Number.isSafeInteger(config.maximum_file_size) && config.maximum_file_size > 0 ? config.maximum_file_size : 0;
  const n = Number.isSafeInteger(bytes) && bytes >= 0 ? Math.min(bytes, max + 65536) : max;
  return Math.min(c.max_upload_seconds, c.request_timeout_seconds + Math.ceil(n / c.min_upload_bytes_per_second));
}
function applyServerTimeouts(server, config) {
  const c = settings(config);
  server.headersTimeout = c.header_timeout_seconds * 1000;
  server.requestTimeout = uploadDeadlineSeconds(config) * 1000;
  server.timeout = c.socket_idle_timeout_seconds * 1000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 64;
  server.maxRequestsPerSocket = 100;
  return server;
}
module.exports = {settings, create, applyServerTimeouts, uploadDeadlineSeconds};
