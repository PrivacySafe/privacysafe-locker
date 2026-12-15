/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Current allowance only. The sealed record holds integer credit units and a shared
 * 15-minute refill epoch. Upload reservations are in memory, conservatively debited
 * before accepting data; a crash never refunds outstanding reservations. No file IDs,
 * exact transfer times, reservation identifiers or administrative histories are stored.
 * One process owns all mutable storage, including explicit offline administration.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const EPOCH_MS = 15 * 60 * 1000, UNITS = 96; // records of earlier releases: 96 shared refill boundaries per day
const reservations = new Map(), locks = new Set(), tokenBudgets = new Map();
function scope(config, id) { return path.resolve(config.access.accounts_dir) + '/' + id; }
function forget(config, id) { const k=scope(config,id); reservations.delete(k); tokenBudgets.delete(k); }
function clearTokenBudget(epoch) { for (const [k,v] of tokenBudgets) if(v.epoch===epoch)tokenBudgets.delete(k); }
const grantLimits = require('./grant-limits');
const tiers = require('./tiers');
const DEFAULTS = Object.freeze({enabled: true, concurrent: 1, default_tier: 'Starter'});
const RANGES = {concurrent: [1, 16]};

function settings(config) {
  const raw = Object.assign({}, (config.access && config.access.quota) || {});
  for (const k of Object.keys(raw)) if (!(k in DEFAULTS)) throw Error('Unknown access.quota.' + k);
  const q = Object.assign({}, DEFAULTS, raw);
  if (typeof q.enabled !== 'boolean') throw Error('Invalid access.quota.enabled');
  if (!tiers.tierName(q.default_tier)) throw Error('Invalid access.quota.default_tier (Starter, Plus, Max or Pro)');
  for (const [k, [min, max]] of Object.entries(RANGES))
    if (!Number.isSafeInteger(q[k]) || q[k] < min || q[k] > max) throw Error('Invalid access.quota.' + k);
  // Simultaneous uploads now come from each plan. A server.conf from an earlier release (no
  // service_plans) keeps its single access.quota.concurrent value as a cap.
  q.legacyConcurrent = config.service_plans === undefined ? q.concurrent : null;
  return q;
}
const UNL = require('./service-plans').UNLIMITED;
// Balances are kept in units of 1/E of a byte or upload, where E is the number of 15-minute
// refill steps in the plan's allowance period: each step adds exactly one whole allowance unit.
function active(config) {
  return !!(config.access && config.access.enabled) && settings(config).enabled;
}
function key(config, access) { return access.derive(config, 'upload-quota-record-v1'); }
function idOk(id) { return typeof id === 'string' && /^[a-f0-9]{64,128}$/.test(id); }
function file(config, id) {
  if (!idOk(id)) throw Error('Invalid account identifier');
  return path.join(config.access.accounts_dir, id + '.quota');
}
// Synchronous updates run inside the exclusive serving-process ownership boundary.
// No per-grant filesystem lock or persistent synchronization identifier is needed.
function locked(config, id, fn) {
  if (!idOk(id)) throw Error('Invalid grant identifier');
  const k = scope(config, id);
  if (locks.has(k)) throw Error('Access busy, retry');
  locks.add(k);
  try { return fn(); } finally { locks.delete(k); }
}
function load(config, access, id) {
  const f = file(config, id);
  let raw;
  try { raw = fs.readFileSync(f); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  // Corrupt current allowance cannot be treated as full. Support can reset or burn it.
  return decode(config, access, id, raw);
}
function decode(config, access, id, raw) {
  if (raw.length < 29) throw Error('short');
  // Format: 12-byte nonce, 16-byte tag, ciphertext. Bound to the account identifier.
  const iv = raw.subarray(0, 12), tag = raw.subarray(12, 28), ct = raw.subarray(28);
  const d = crypto.createDecipheriv('aes-256-gcm', key(config, access), iv);
  d.setAAD(Buffer.from(id));
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(ct), d.final()]).toString('utf8'));
}
function save(config, access, id, state) {
  const f = file(config, id), tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(config, access), iv);
  c.setAAD(Buffer.from(id));
  const ct = Buffer.concat([c.update(Buffer.from(JSON.stringify(state), 'utf8')), c.final()]);
  // Write, flush to disk, then rename: a crash leaves either the old or the new record.
  try {
    const fd = fs.openSync(tmp, 'wx', 0o600);
    try { fs.writeSync(fd, Buffer.concat([iv, c.getAuthTag(), ct])); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, f);
    const dfd = fs.openSync(path.dirname(f), 'r'); try { fs.fsyncSync(dfd); } finally { fs.closeSync(dfd); }
  } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }   // a failed write leaves nothing (AUD-057)
  try { fs.utimesSync(f, 0, 0); } catch (_) {}
}
// Balance units are 1/E byte or upload credit (E: refill steps per period); no fractional time information is
// persisted. All refill boundaries are shared. Clock rollback cannot repeat credit.
function params(config, id) {
  const p = grantLimits.policy(config, id).limits, base = settings(config);
  const E = Math.max(1, Math.round((p.periodSeconds || 86400) * 1000 / EPOCH_MS));
  const unlimited = p.uploads === UNL, uploads = unlimited ? 1 : p.uploads;   // unlimited: the count is never charged
  const concurrent = base.legacyConcurrent ? Math.min(base.legacyConcurrent, p.concurrent || 1) : (p.concurrent || 1);
  const q = Object.assign({}, base, {bytes: p.bytes, uploads, unlimited, maxFile: p.maxFile, E, concurrent, maxRetention: p.maxRetention, defaultRetention: p.defaultRetention, maxViews: p.maxViews, unlimitedViews: p.unlimitedViews});
  if (!Number.isSafeInteger(q.bytes * E)) throw Error("Upload allowance too large for its period");
  return q;
}
function current(config, access, id, now) {
  const q = params(config, id), E = q.E, uploads = q.uploads, unlimited = q.unlimited;
  const epoch = Math.floor(now / EPOCH_MS), raw = load(config, access, id);
  if (!Number.isSafeInteger(epoch) || epoch < 0) throw Error('Invalid allowance clock');
  let st;
  if (!raw) st = {v: 2, b: q.bytes * E, n: uploads * E, t: epoch, e: E};
  else if (raw.v === 2) st = raw;
  else throw Error('Invalid allowance record');   // one record format; there are no older ones
  const e = st.e === undefined ? UNITS : st.e;   // records of earlier releases: 96 steps a day
  if (![st.b, st.n, st.t, e].every(Number.isSafeInteger) || st.b < 0 || st.n < 0 || st.t < 0 || e < 1) throw Error('Invalid allowance record');
  // A changed allowance period rescales the balance proportionally (never above full).
  let b = e === E ? st.b : Math.floor(st.b * E / e), n = e === E ? st.n : Math.floor(st.n * E / e);
  const elapsed = Math.min(E, Math.max(0, epoch - st.t));
  st = {v: 2, b: Math.min(q.bytes * E, b + elapsed * q.bytes), n: unlimited ? uploads * E : Math.min(uploads * E, n + elapsed * uploads), t: Math.max(st.t, epoch), e: E};
  return {q, st};
}
function store(config, access, id, q, st) {
  if (st.b >= q.bytes * q.E && st.n >= q.uploads * q.E && !reservations.has(scope(config, id))) {
    // Absence means full. Persist deletion so restart cannot resurrect a lower balance.
    const f = file(config, id); try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const fd = fs.openSync(path.dirname(f), 'r'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  } else save(config, access, id, st);
}
function grantPresent(config, id) {
  try { const st = fs.lstatSync(path.join(config.access.accounts_dir, 'grants', id + '.json')); return st.isFile() && !st.isSymbolicLink(); } catch (e) { if (e.code === 'ENOENT') return false; throw e; }
}
function begin(config, access, id, maxBytes, now = Date.now()) {
  return locked(config, id, () => {
    if (!grantPresent(config, id)) return {ok: false, reason: 'paused'};
    const {q, st} = current(config, access, id, now), k = scope(config, id);
    const holds = reservations.get(k) || new Map();
    if (holds.size >= q.concurrent) return {ok: false, reason: 'busy'};
    if (!q.unlimited && st.n < q.E) return {ok: false, reason: 'paused'};
    const want = Math.min(maxBytes, q.maxFile, q.bytes), available = Math.floor(st.b / q.E);
    if (!Number.isSafeInteger(want) || want <= 0 || available < Math.min(want, 262144 + 4152)) return {ok: false, reason: 'paused'};
    const hold = {id: crypto.randomBytes(16).toString('hex'), bytes: Math.min(want, available), maxFile: q.maxFile, maxRetention: q.maxRetention, defaultRetention: q.defaultRetention, maxViews: q.maxViews, unlimitedViews: q.unlimitedViews};
    if (!q.unlimited) st.n -= q.E;
    st.b -= hold.bytes * q.E;
    // Debit durably before accepting data. Only the balance is persisted.
    store(config, access, id, q, st);
    holds.set(hold.id, {bytes: hold.bytes, refund: true}); reservations.set(k, holds);
    return {ok: true, hold};
  });
}
// Anonymous upload authorization (Privacy Pass) issuer debit: charge the whole public denomination and
// one upload, durably, before any blind response is returned. Never refund on redemption.
// The caller must obtain id from a currently valid access session in the same synchronous turn.
function debitToken(config, access, id, cap, now = Date.now(), epoch = null, previous) {
  if (!active(config) || !Number.isSafeInteger(cap) || cap <= 0) return false;
  return locked(config, id, () => {
    if (!grantPresent(config, id)) return false;
    const {q, st} = current(config, access, id, now);
    const k=scope(config,id), old=tokenBudgets.get(k), count=old?.epoch===epoch?old.count:0;
    if(epoch&&(count>=4||(!old&&tokenBudgets.size>=16384)))return false;
    // AUD-069: with a class list, the straddling class (previous < maxFile) is allowed,
    // so no upload valid under direct authorization becomes impossible.
    const over = previous === undefined ? cap > q.maxFile : !(Number.isSafeInteger(previous) && previous >= 0 && previous < cap && previous < q.maxFile);
    if (over || (!q.unlimited && st.n < q.E) || st.b < cap * q.E) return false;
    if (!q.unlimited) st.n -= q.E;
    st.b -= cap * q.E;
    store(config, access, id, q, st);
    if(epoch)tokenBudgets.set(k,{epoch,count:count+1});
    return true;
  });
}
function end(config, access, id, hold, received, now = Date.now()) {
  return locked(config, id, () => {
    const k = scope(config, id), holds = reservations.get(k), h = holds && hold && holds.get(hold.id);
    if (!h) return; // completed, invalidated or from an earlier process: never refund twice
    holds.delete(hold.id); if (!holds.size) reservations.delete(k);
    if (!grantPresent(config, id) || !h.refund) return;
    if (!Number.isSafeInteger(received) || received < 0) return; // conservative debit on invalid settlement
    const refund = Math.max(0, h.bytes - received);
    if (!refund) return;   // nothing to give back: the record stays as it is (no rewrite, no new file times)
    const {q, st} = current(config, access, id, now);
    st.b = Math.min(q.bytes * q.E, st.b + refund * q.E);
    store(config, access, id, q, st);
  });
}
function status(config, access, id, now = Date.now()) {
  if (!active(config) || !idOk(id) || !grantPresent(config, id)) return null;
  const {q, st} = current(config, access, id, now);
  const share = Math.min(st.b / (q.bytes * q.E), q.unlimited ? 1 : st.n / (q.uploads * q.E));
  return (!q.unlimited && st.n < q.E) || st.b < (262144 + 4152) * q.E ? 'paused' : share < 0.25 ? 'limited' : 'available';
}
// The member's own remaining allowance, for their own signed-in session only (the usage
// indicator and "Your plan"): aggregate amounts, never a history, times or Locker IDs.
function usage(config, access, id, now = Date.now()) {
  if (!active(config) || !idOk(id) || !grantPresent(config, id)) return null;
  const {q, st} = current(config, access, id, now);
  return {uploads: q.unlimited ? UNL : q.uploads, uploads_remaining: q.unlimited ? UNL : Math.floor(st.n / q.E),
    bytes: q.bytes, bytes_remaining: Math.floor(st.b / q.E), period_seconds: Math.round(q.E * EPOCH_MS / 1000)};
}
// Internal accounting tests only. No administrative interface exposes these values.
function detail(config, access, id, now = Date.now()) {
  return locked(config, id, () => {
    const pol = grantLimits.policy(config, id), {st} = current(config, access, id, now);
    return {tier: pol.tier, custom: !!pol.override, limits: pol.limits, tier_limits: tiers.TIERS[pol.tier],
      remaining: {uploads: pol.limits.uploads === UNL ? UNL : Math.floor(st.n / st.e), bytes: Math.floor(st.b / st.e)}};
  });
}
function withGrant(config, id, fn) { return locked(config, id, fn); }
function resetGrant(config, access, id) { return locked(config, id, () => {
  if (!grantPresent(config, id)) return false;
  const holds = reservations.get(scope(config, id)); if (holds) for (const h of holds.values()) h.refund = false;
  const q = params(config, id);   // a damaged record is replaced, never read
  store(config, access, id, q, {v: 2, b: q.bytes * q.E, n: q.uploads * q.E, t: Math.floor(Date.now() / EPOCH_MS), e: q.E});
  return true;
}); }
function sweepFull(config, access) {
  let n = 0;
  for (const name of fs.readdirSync(config.access.accounts_dir)) {
    const m = /^([a-f0-9]{64})\.quota$/.exec(name); if (!m) continue;
    try { locked(config, m[1], () => {
      if (!grantPresent(config, m[1]) || reservations.has(scope(config, m[1]))) return;
      const {q, st} = current(config, access, m[1], Date.now());
      if (st.b >= q.bytes * q.E && st.n >= q.uploads * q.E) { store(config, access, m[1], q, st); n++; }
    }); } catch (_) {} // maintenance retries, no history
  }
  return n;
}
module.exports = {settings, active, begin, debitToken, clearTokenBudget, end, status, usage, detail, resetGrant, withGrant, forget, sweepFull, EPOCH_MS, DEFAULTS};
