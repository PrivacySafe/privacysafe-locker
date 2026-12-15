/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Service plans: the one place plan names, upload allowances, upload sizes, retention, opens
 * and concurrency are defined. Everything else (upload allowances, the upload route, the
 * public settings, the Plans & FAQ page, the usage indicator, the installer and the
 * administrator's `configure` command) reads the effective plans from here.
 *
 * The values below are PrivacySafe's recommended defaults, not requirements of the software:
 * an operator configures their own under "service_plans" in server.conf. Stable internal
 * identifiers (free, starter, plus, max, pro) never change; display names do. Access grants
 * keep naming their tier as before (Starter, Plus, Max, Pro), so renaming a plan never
 * touches a grant.
 *
 * Sizes are binary bytes (shown as MB and GB in the interface). Durations are seconds.
 * "unlimited" is an explicit value; a missing value is an error, never unlimited.
 */
'use strict';
const MiB = 1048576, GiB = 1073741824, TiB = 1099511627776, HOUR = 3600, DAY = 86400;
const IDS = Object.freeze(['free', 'starter', 'plus', 'max', 'pro']);
const PAID = Object.freeze(['starter', 'plus', 'max', 'pro']);
// Grant records name their tier this way (unchanged from earlier releases).
const GRANT_TIER = Object.freeze({starter: 'Starter', plus: 'Plus', max: 'Max', pro: 'Pro'});
const AVAILABILITY = Object.freeze(['available', 'coming_soon', 'disabled']);
const UNLIMITED = 'unlimited';
const MAX_VIEWS = 9999;
// Supported implementation limits (validation, not policy).
const LIMITS = Object.freeze({
  uploads: [1, 100000], bytes: [MiB, 16 * TiB], period: [HOUR, 30 * DAY], maxUpload: [MiB, 1920 * MiB],
  retention: [HOUR, 90 * DAY], concurrent: [1, 16], name: 40
});
// PrivacySafe's recommended defaults live in service-plans-defaults.json (also read by the
// installer), so there is one table of numbers. TEST: Free available; paid plans defined but
// announced only when the operator chooses to (paid_plans_announcement), so an independent free
// server never advertises plans it doesn't offer. PRODUCTION: paid plans available, no free plan.
const DEFAULTS = require('./service-plans-defaults.json');
function recommended(deployment) {
  const d = deployment === 'production' ? 'production' : 'test', plans = {};
  for (const id of IDS) plans[id] = Object.assign({}, DEFAULTS.plans[id], {availability: DEFAULTS.availability[d][id]});
  return {paid_plans_announcement: false, plans, free_abuse: Object.assign({}, DEFAULTS.free_abuse, {exempt: []})};
}
const PLAN_KEYS = Object.keys(DEFAULTS.plans.free).concat('availability').sort().join();
const ABUSE_KEYS = ['block_seconds', 'bytes', 'exempt', 'period_seconds', 'uploads'];
function int(v, [lo, hi], what) { if (!Number.isSafeInteger(v) || v < lo || v > hi) throw Error('Invalid ' + what + ' (allowed ' + lo + ' to ' + hi + ')'); return v; }
// Plan names are plain text: letters, digits, spaces and a little punctuation. No markup.
function safeName(v, id) {
  if (typeof v !== 'string') throw Error('service_plans.plans.' + id + '.name must be text');
  const s = v.normalize('NFC').trim();
  if (!s || s.length > LIMITS.name || !/^[\p{L}\p{N}][\p{L}\p{N} .&+'()-]*$/u.test(s) || /[<>"`\\]/.test(s)) throw Error('Invalid plan name for ' + id + ' (1 to 40 letters, digits, spaces, . & + \' ( ) -)');
  return s;
}
function safeUrl(v, id) {
  if (v === '' || v === undefined || v === null) return '';
  if (typeof v !== 'string' || v.length > 2048 || !/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,63}(?::\d{1,5})?(?:\/[^\s"'<>`\\]*)?$/.test(v)) throw Error('Invalid purchase_url for ' + id + ' (an https:// address)');
  try { const u = new URL(v); if (u.username || u.password || u.protocol !== 'https:') throw 0; } catch (_) { throw Error('Invalid purchase_url for ' + id); }
  return v;
}
function validatePlan(p, id) {
  const where = 'service_plans.plans.' + id;
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error(where + ' must be an object');
  const keys = Object.keys(p).sort().join();
  if (keys !== PLAN_KEYS) throw Error(where + ' needs exactly: ' + PLAN_KEYS.split(',').join(', '));
  const out = {name: safeName(p.name, id)};
  if (!AVAILABILITY.includes(p.availability)) throw Error(where + '.availability must be available, coming_soon or disabled');
  out.availability = p.availability;
  out.uploads = p.uploads === UNLIMITED ? UNLIMITED : int(p.uploads, LIMITS.uploads, where + '.uploads (or "unlimited")');
  out.upload_allowance_bytes = int(p.upload_allowance_bytes, LIMITS.bytes, where + '.upload_allowance_bytes');
  out.allowance_period_seconds = int(p.allowance_period_seconds, LIMITS.period, where + '.allowance_period_seconds');
  if (out.allowance_period_seconds % 900) throw Error(where + '.allowance_period_seconds must be whole quarter hours');
  if (!Number.isSafeInteger(out.upload_allowance_bytes * (out.allowance_period_seconds / 900))) throw Error(where + ': the upload allowance is too large for its allowance period');
  out.max_upload_bytes = int(p.max_upload_bytes, LIMITS.maxUpload, where + '.max_upload_bytes');
  out.max_retention_seconds = int(p.max_retention_seconds, LIMITS.retention, where + '.max_retention_seconds');
  out.default_retention_seconds = int(p.default_retention_seconds, LIMITS.retention, where + '.default_retention_seconds');
  if (out.default_retention_seconds > out.max_retention_seconds) throw Error(where + ': the default retention is longer than the maximum retention');
  out.concurrent_uploads = int(p.concurrent_uploads, LIMITS.concurrent, where + '.concurrent_uploads');
  if (typeof p.unlimited_views !== 'boolean') throw Error(where + '.unlimited_views must be true or false');
  out.unlimited_views = p.unlimited_views;
  out.max_views = int(p.max_views, [1, MAX_VIEWS], where + '.max_views');
  out.default_views = p.default_views === UNLIMITED ? UNLIMITED : int(p.default_views, [1, MAX_VIEWS], where + '.default_views (or "unlimited")');
  if (out.default_views === UNLIMITED && !out.unlimited_views) throw Error(where + ': default_views is unlimited but unlimited opens are not allowed');
  if (out.default_views !== UNLIMITED && out.default_views > out.max_views) throw Error(where + ': default_views is above max_views');
  out.purchase_url = safeUrl(p.purchase_url, id);
  // A price as the operator writes it ("$5 a month"): plain text, shown only for an available plan.
  if (p.price !== '' && (typeof p.price !== 'string' || p.price.length > 40 || p.price.trim() !== p.price || /[<>"`\\\u0000-\u001f\u007f]/.test(p.price))) throw Error(where + '.price must be plain text, at most 40 characters, or ""');
  out.price = p.price;
  return out;
}
function validateAbuse(a, freeUploads, freeBytes) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || Object.keys(a).sort().join() !== ABUSE_KEYS.join()) throw Error('service_plans.free_abuse needs exactly: ' + ABUSE_KEYS.join(', '));
  const out = {uploads: int(a.uploads, LIMITS.uploads, 'service_plans.free_abuse.uploads'), period_seconds: int(a.period_seconds, LIMITS.period, 'service_plans.free_abuse.period_seconds'),
    bytes: int(a.bytes, LIMITS.bytes, 'service_plans.free_abuse.bytes'), block_seconds: int(a.block_seconds, [60, 7 * DAY], 'service_plans.free_abuse.block_seconds')};
  if (freeUploads !== UNLIMITED && out.uploads < freeUploads) throw Error('service_plans.free_abuse.uploads must not be lower than the Free plan\'s uploads (' + freeUploads + ')');
  if (out.bytes < freeBytes) throw Error('service_plans.free_abuse.bytes must not be lower than the Free plan\'s upload allowance');
  if (!Array.isArray(a.exempt) || a.exempt.length > 256) throw Error('service_plans.free_abuse.exempt must be a list (up to 256 addresses or networks)');
  out.exempt = a.exempt.map(x => { if (typeof x !== 'string' || !require('./abuse/net-addr').network(x)) throw Error('Invalid exempt address or network: ' + String(x).slice(0, 60)); return x; });
  return out;
}
// The complete, validated configuration (throws on anything malformed; nothing is silently fixed).
function validate(sp) {
  if (!sp || typeof sp !== 'object' || Array.isArray(sp)) throw Error('service_plans must be an object');
  for (const k of Object.keys(sp)) if (!['paid_plans_announcement', 'plans', 'free_abuse'].includes(k)) throw Error('Unknown service_plans.' + k);
  if (typeof sp.paid_plans_announcement !== 'boolean') throw Error('service_plans.paid_plans_announcement must be true or false');
  if (!sp.plans || typeof sp.plans !== 'object' || Object.keys(sp.plans).sort().join() !== IDS.slice().sort().join()) throw Error('service_plans.plans needs exactly: ' + IDS.join(', '));
  const plans = {};
  for (const id of IDS) plans[id] = validatePlan(sp.plans[id], id);
  const names = IDS.map(id => plans[id].name.toLowerCase());
  if (new Set(names).size !== names.length) throw Error('Two plans have the same name');
  return {paid_plans_announcement: sp.paid_plans_announcement, plans, free_abuse: validateAbuse(sp.free_abuse, plans.free.uploads, plans.free.upload_allowance_bytes)};
}
// Advisory notes for unusual but valid choices (shown by the installer, configure and doctor).
function warnings(sp, deployment) {
  const w = [], P = sp.plans, avail = IDS.filter(id => P[id].availability !== 'disabled');
  for (const id of avail) {
    const p = P[id];
    if (p.upload_allowance_bytes < p.max_upload_bytes) w.push(p.name + ': the upload allowance is smaller than one largest upload.');
    if (p.max_retention_seconds > 30 * DAY) w.push(p.name + ': retention longer than 30 days keeps more data on the server; size the storage ceilings for it.');
    if (p.concurrent_uploads > 4) w.push(p.name + ': ' + p.concurrent_uploads + ' simultaneous uploads per visitor or grant is high; check the service-wide upload limit.');
    if (p.max_upload_bytes > 500 * MiB) w.push(p.name + ': uploads over 500 MB may fail on phones with little memory.');
  }
  const paid = PAID.filter(id => P[id].availability !== 'disabled');
  for (let i = 1; i < paid.length; i++) {
    const a = P[paid[i - 1]], b = P[paid[i]], more = (x, y) => y !== UNLIMITED && (x === UNLIMITED || x > y);
    if (a.upload_allowance_bytes > b.upload_allowance_bytes || more(a.uploads, b.uploads) || a.max_retention_seconds > b.max_retention_seconds)
      w.push(b.name + ' offers less than ' + a.name + ' in at least one allowance.');
  }
  return w;
}
// A server.conf from an earlier release has no service_plans: it gets the recommended defaults
// for its deployment (in memory; the file is never rewritten). The old "plans" block (the shop
// address) still works: it becomes the paid plans' purchase pages.
function fromConfig(config) {
  if (config.service_plans !== undefined) return validate(config.service_plans);
  const r = recommended(config.deployment === 'production' || (config.access && config.access.enabled) ? 'production' : 'test');
  // A free server installed before service plans keeps the largest upload it was configured
  // with (with an allowance in proportion), so large files that worked still work; retention
  // follows the Free plan. An explicit service_plans section decides everything.
  if (!(config.deployment === 'production' || (config.access && config.access.enabled)) && config.maximum_file_size) {
    const f = r.plans.free, size = require('./size-policy');
    const up = Math.max(MiB, Math.min(LIMITS.maxUpload[1], config.maximum_plaintext_file_size || size.plainFor(config.maximum_file_size)));
    if (up > f.max_upload_bytes) {
      f.max_upload_bytes = up;
      f.upload_allowance_bytes = Math.max(f.upload_allowance_bytes, up * (f.uploads === UNLIMITED ? 6 : f.uploads));
      r.free_abuse.bytes = Math.max(r.free_abuse.bytes, 2 * f.upload_allowance_bytes);
    }
  }
  const old = config.plans;
  if (old && old.enabled && /^https:\/\/[^\s"'<>`\\]+$/.test(String(old.shop || ''))) {
    const shop = old.shop.replace(/\/+$/, '');
    for (const id of PAID) r.plans[id].purchase_url = shop + '/product/privacysafe-locker-' + id;
  }
  return validate(r);
}
function freeDeployment(config) { return !(config.access && config.access.enabled); }
function retentionCeiling(config) { return require('./lifecycle').settings(config).maxRetentionSeconds; }
// The plan as enforced on this server: never above the server's own ceilings (largest file,
// longest retention). Upgraded servers keep their configured ceilings; plans are clipped to them.
function enforcedHere(config, id) { return freeDeployment(config) ? id === 'free' : id !== 'free'; }
function effectivePlan(config, id, sp) {
  sp = sp || fromConfig(config);
  const p = Object.assign({}, sp.plans[id]), size = require('./size-policy');
  // Plans this server doesn't enforce (paid plans announced on a free server) keep their
  // configured values: they describe a future service, not this server's ceilings.
  if (!enforcedHere(config, id)) { p.max_cipher_bytes = cipherFor(p.max_upload_bytes, false); return p; }
  const plainCeiling = size.plainFor(config.maximum_file_size);
  p.max_upload_bytes = Math.min(p.max_upload_bytes, plainCeiling);
  p.max_retention_seconds = Math.min(p.max_retention_seconds, retentionCeiling(config));
  p.default_retention_seconds = Math.min(p.default_retention_seconds, p.max_retention_seconds);
  // The encrypted size of the largest upload (padding and container included). PRODUCTION keeps
  // its small rounding headroom above the displayed size; TEST sizes are exact.
  p.max_cipher_bytes = Math.min(config.maximum_file_size, cipherFor(p.max_upload_bytes, config.deployment !== 'production'));
  return p;
}
function cipherFor(plain, exact) {
  const size = require('./size-policy'), n = plain + (exact ? 0 : MiB);
  const padded = size.paddedSize(Math.min(n, 2147483648));
  return Math.min(2147483648, padded + 24 + 4096 + 16 + 16 * Math.ceil(padded / MiB));
}
// The encrypted-byte equivalent of a plaintext allowance (for counting what the server sees).
function cipherAllowance(plainBytes) { return Math.ceil(plainBytes * 1.02) + 4152; }
function idForTier(tier) { return typeof tier === 'string' && PAID.includes(tier.toLowerCase()) ? tier.toLowerCase() : null; }
// Public view: only what the interface needs. Never grants, balances, abuse thresholds or
// infrastructure limits.
function publicView(config) {
  const sp = fromConfig(config), free = freeDeployment(config), out = [];
  const ml = require('./mailing-list').settings(config);
  for (const id of IDS) {
    const p = effectivePlan(config, id, sp);
    if (p.availability === 'disabled') continue;
    if (free && id !== 'free' && !sp.paid_plans_announcement && p.availability === 'coming_soon') continue;
    if (!free && id === 'free') continue;
    out.push({id, name: p.name, availability: free && id !== 'free' ? 'coming_soon' : p.availability, uploads: p.uploads,
      upload_allowance_bytes: p.upload_allowance_bytes, allowance_period_seconds: p.allowance_period_seconds,
      max_upload_bytes: p.max_upload_bytes, default_retention_seconds: p.default_retention_seconds, max_retention_seconds: p.max_retention_seconds,
      concurrent_uploads: p.concurrent_uploads, default_views: p.default_views, max_views: p.max_views, unlimited_views: p.unlimited_views,
      purchase_url: !free && p.availability === 'available' ? p.purchase_url : '', price: !free && p.availability === 'available' ? p.price : ''});
  }
  const announce = free && sp.paid_plans_announcement && out.some(p => p.id !== 'free');
  return {deployment: free ? 'free' : 'access', current: free ? 'free' : null, plans: out,
    paid_plans_coming_soon: announce, notify_url: announce && ml ? ml.url : ''};
}
module.exports = {IDS, PAID, GRANT_TIER, AVAILABILITY, UNLIMITED, MAX_VIEWS, LIMITS, MiB, GiB, TiB, DAY, HOUR,
  recommended, validate, warnings, fromConfig, effectivePlan, enforcedHere, cipherFor, cipherAllowance, idForTier, publicView, freeDeployment};
