/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Per-Locker limits, kept in the Locker's private reservation file (outside the web
 * root): when it expires, and optionally how many times it can be opened. Nothing
 * else is stored: no IP addresses, no times of access, no seeds, no links.
 * The reservation file can outlive the Locker until its upload namespace closes; once a
 * Locker is gone its limits are erased and only the empty marker remains. Deleting the
 * ciphertext and erasing its limits are two steps (a crash or a storage error can come
 * between them), so every sweep of the serving process erases the limits of any Locker
 * whose ciphertext is gone (eraseOrphans).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const lifecycle = require('./lifecycle');
const crypto = require('node:crypto');

const MAX_VIEWS = 9999;
function file(config, ident) { return path.join(config.path.reservations, ident); }

// What can be known about a Locker's record. 'missing' (no record), 'empty' (limits erased)
// and 'malformed' are conclusive. 'unavailable' is not: a read error (EIO, EACCES, EPERM or any
// other) says nothing about the Locker, so it is never served then, and never deleted for it.
function inspect(config, ident) {
  let text;
  try { text = fs.readFileSync(file(config, ident), 'utf8').trim(); }
  catch (e) { return {state: e.code === 'ENOENT' ? 'missing' : 'unavailable'}; }
  if (!text) return {state: 'empty'};
  let m;
  try { m = JSON.parse(text); } catch (_) { return {state: 'malformed'}; }
  // Records contain only these three bounded operational fields. Reject
  // corruption instead of silently turning expiry or view limits off.
  if (!m || !Number.isSafeInteger(m.expires) || m.expires <= 0 ||
      !(m.views === null || (Number.isSafeInteger(m.views) && m.views >= 1 && m.views <= MAX_VIEWS)) ||
      !Number.isSafeInteger(m.opened) || m.opened < 0 ||
      (m.views !== null && m.opened > m.views) ||
      Object.keys(m).sort().join(',') !== 'expires,opened,views') return {state: 'malformed'};
  return {state: 'ok', m: m};
}
function read(config, ident) { const r = inspect(config, ident); return r.state === 'ok' ? r.m : null; }
function write(config, ident, meta) {
  const dest = file(config, ident);
  const tmp = dest + '.' + crypto.randomBytes(12).toString('hex') + '.tmp';
  // Never use a shared predictable temp filename or overwrite an in-flight writer.
  // A crash before rename leaves only a private orphan, never a half-written record.
  try {
    const fd=fs.openSync(tmp,'wx',0o600);
    try {fs.writeFileSync(fd, meta ? JSON.stringify(meta) : '');fs.fsyncSync(fd);} finally {fs.closeSync(fd);}
    fs.renameSync(tmp, dest);
    const dir=fs.openSync(config.path.reservations,'r');try {fs.fsyncSync(dir);} finally {fs.closeSync(dir);}
  } finally { try { fs.unlinkSync(tmp); } catch (_) {} }
  try { fs.utimesSync(dest, 0, 0); } catch (_) {}
}

// Validate what the uploader asked for. Expiry is a duration in seconds from now
// (the browser converts any date and time zone itself; the zone is never sent).
// plan: the limits of the plan this upload is made under, when the server knows it (a free
// deployment's plan, or a signed-in grant's): its longest retention, default retention and
// opening limits. Never above the service-wide ceiling.
function fromRequest(config, fields, now, plan) {
  const s = lifecycle.settings(config);
  const maxSeconds = Math.min(s.maxRetentionSeconds, plan && plan.maxRetention || s.maxRetentionSeconds);
  let seconds = Math.min(plan && plan.defaultRetention || s.retentionSeconds, maxSeconds);
  if (fields.expires !== undefined && fields.expires !== '') {
    if (!/^\d{1,9}$/.test(fields.expires)) throw Error('Invalid expiry');
    seconds = Number(fields.expires);
    if (seconds < 60 || seconds > maxSeconds) throw Error('Invalid expiry');
  }
  let views = null;
  const maxViews = Math.min(MAX_VIEWS, plan && plan.maxViews || MAX_VIEWS);
  if (fields.views !== undefined && fields.views !== '') {
    if (!/^\d{1,4}$/.test(fields.views)) throw Error('Invalid view limit');
    views = Number(fields.views);
    if (views < 1 || views > maxViews) throw Error('Invalid view limit');
  } else if (plan && plan.unlimitedViews === false) throw Error('Invalid view limit');
  // No more precision than the feature needs, and never later than asked: the default expiry
  // is kept to the minute and a chosen one to the second, both rounded down.
  const auto = fields.expires === undefined || fields.expires === '';
  const unit = auto ? 60000 : 1000;
  return {expires: Math.floor((now + seconds * 1000) / unit) * unit, views: views, opened: 0};
}
// No legacy fallback. Missing/corrupt private metadata must never turn a
// ciphertext object into an unlimited-time or unlimited-view download.
// 'live' (may be served), 'expired', 'used' (no opens left), 'missing', 'empty', 'malformed'
// (all conclusive: never served again) or 'unavailable' (can't tell right now).
function status(config, ident, now) {
  const r = inspect(config, ident);
  if (r.state !== 'ok') return r.state;
  if (now >= r.m.expires) return 'expired';
  if (r.m.views !== null && r.m.opened >= r.m.views) return 'used';
  return 'live';
}
// Serving fails closed: anything but 'live' is refused.
function expired(config, ident, stat, now) { return status(config, ident, now) !== 'live'; }
// Deleting needs certainty: only a conclusive state. 'unavailable' is retried at a later sweep.
function removable(config, ident, now) { const s = status(config, ident, now); return s !== 'live' && s !== 'unavailable'; }
// Both storage folders must be there before anything is judged missing (a storage folder that
// can't be reached would otherwise make every record look missing).
function storageReady(config) {
  try { return fs.statSync(config.path.store).isDirectory() && fs.statSync(config.path.reservations).isDirectory(); } catch (_) { return false; }
}
// Count one opening. Returns false if the Locker has none left. Node runs this
// synchronously, so two simultaneous requests can't both take the last view.
function takeView(config, ident) {
  const m = read(config, ident);
  if (!m) return {ok: false, left: 0};
  if (m.views === null) return {ok: true, left: null};
  if (m.opened >= m.views) return {ok: false, left: 0};
  m.opened += 1;
  write(config, ident, m);
  return {ok: true, left: m.views - m.opened};
}
// Erase a Locker's limits, keeping the empty reservation (it blocks reuse of the ID until its
// namespace closes). A reservation already gone is not recreated. False: retried at the next sweep.
function erase(config, ident) {
  // Its short-link records go at the same moment (cleanup removes any left after a failure).
  try { require('./short-links').forget(config, ident); } catch (_) {}
  try { if (fs.lstatSync(file(config, ident)).size === 0) return true; } catch (e) { return e.code === 'ENOENT'; }
  try { write(config, ident, null); return true; } catch (_) { return false; }
}
// Serving process only (the single writer: no metadata write is in progress during a sweep).
// For every reservation whose ciphertext is conclusively gone, the expiry and view count are
// erased; crash leftovers of metadata writes are removed. A Locker whose ciphertext exists, or
// whose ciphertext can't be checked right now, is never touched. Failures are retried next sweep.
function eraseOrphans(config) {
  const IDENT = require('./identifier-namespace').IDENT;
  let erased = 0, failed = 0;
  if (!storageReady(config)) return {erased, failed: 1};
  for (const name of fs.readdirSync(config.path.reservations)) {
    const tmp = /^(.+)\.[0-9a-f]{24}\.tmp$/.exec(name), base = tmp ? tmp[1] : name;
    if (!IDENT.test(base)) continue;
    const f = path.join(config.path.reservations, name);
    try {
      const st = fs.lstatSync(f);
      if (!st.isFile()) continue;
      if (tmp) { fs.unlinkSync(f); erased++; continue; }   // an interrupted write: the record itself is authoritative
      if (st.size === 0) continue;
      try { fs.lstatSync(path.join(config.path.store, base)); continue; }   // live Locker: keep its limits
      catch (e) { if (e.code !== 'ENOENT') { failed++; continue; } }
      if (erase(config, base)) erased++; else failed++;
    } catch (e) { if (e.code !== 'ENOENT') failed++; }
  }
  return {erased, failed};
}
module.exports = {MAX_VIEWS, read, write, fromRequest, status, expired, removable, storageReady, takeView, erase, eraseOrphans};
