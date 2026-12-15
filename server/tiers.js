/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Service tiers for access grants: the paid plans of service-plans.js (the one definition),
 * in the shape the upload allowance uses. Allowances refill at shared 15-minute boundaries
 * over each plan's allowance period (a refilling budget, never a reset at midnight). Bytes are
 * encrypted bytes as received by the server, padding and container overhead included. Sizes
 * are binary (KiB, MiB, GiB, TiB); the interface shows them as KB, MB, GB, TB.
 *
 * Grant records name their tier as before (Starter, Plus, Max, Pro): those names are stable
 * identifiers. A plan's display name is configured separately and can change freely.
 */
'use strict';
const SP = require('./service-plans');
const MiB = SP.MiB, GiB = SP.GiB, TiB = SP.TiB;
const DEFAULT_FILE = require('./size-policy').limits(100, 'MB').maxCipher; // padded transport ceiling for advertised plaintext size
const NAMES = Object.freeze(['Starter', 'Plus', 'Max', 'Pro']);
let plans = SP.validate(SP.recommended('production')), serverConfig = null;
// Called once with the server's configuration (server start, the admin tool).
function configure(config) { plans = SP.fromConfig(config); serverConfig = config; return plans; }
function planFor(name) {
  const id = SP.idForTier(name);
  return serverConfig ? SP.effectivePlan(serverConfig, id, plans) : Object.assign({max_cipher_bytes: SP.cipherFor(plans.plans[id].max_upload_bytes, false)}, plans.plans[id]);
}
function shape(name) {
  const p = planFor(name);
  return {uploads: p.uploads, bytes: p.upload_allowance_bytes, maxFile: p.max_cipher_bytes};
}
// The four grant tiers with the configured allowances, by stable grant name.
const TIERS = new Proxy({}, {
  get(_, k) { return NAMES.includes(k) ? shape(k) : undefined; },
  has(_, k) { return NAMES.includes(k); },
  ownKeys() { return NAMES.slice(); },
  getOwnPropertyDescriptor(_, k) { return NAMES.includes(k) ? {enumerable: true, configurable: true, value: shape(k)} : undefined; }
});
const FIELDS = ['uploads', 'bytes', 'maxFile'];
// Bounds for custom limits. "unlimited" uploads is explicit; bytes are never unlimited.
const BOUNDS = {uploads: [1, 100000], bytes: [MiB, 16 * TiB], maxFile: [MiB, 2 * GiB]};

// Stable tier names; the plan ids (starter, plus, ...) are accepted too.
function tierName(t) { if (typeof t !== 'string') return null; const id = SP.idForTier(t); return id ? SP.GRANT_TIER[id] : null; }
// A complete custom policy: exactly the three fields, safe integers within bounds (uploads may
// be "unlimited"), a single file no larger than the byte allowance, and nothing above the
// server's own largest-file ceiling (the CLI can't raise what the server accepts).
function validate(limits, serverMaxFile) {
  if (!limits || typeof limits !== 'object' || Array.isArray(limits) || Object.keys(limits).sort().join() !== FIELDS.slice().sort().join())
    throw Error('A custom limit needs exactly: uploads, bytes, maxFile');
  for (const f of FIELDS) {
    const v = limits[f], [lo, hi] = BOUNDS[f];
    if (f === 'uploads' && v === SP.UNLIMITED) continue;
    if (!Number.isSafeInteger(v) || v < lo || v > hi) throw Error('Invalid ' + f + ' (allowed ' + lo + ' to ' + hi + (f === 'uploads' ? ', or "unlimited"' : '') + ')');
  }
  if (limits.maxFile > limits.bytes) throw Error('maxFile can\'t be larger than bytes');
  if (serverMaxFile && limits.maxFile > serverMaxFile) throw Error('maxFile is above this server\'s largest allowed file (' + serverMaxFile + ' bytes); raise maximum_file_size in server.conf first');
  const out = {}; for (const f of FIELDS) out[f] = limits[f]; return out;
}
// The policy in force for a grant: its tier's plan, or a privileged custom limit for the
// allowances; retention, concurrency and the refill period always come from the plan. The
// per-file limit never exceeds what the server itself accepts.
function effective(tier, override, serverMaxFile) {
  const t = tierName(tier);
  if (!t) throw Error('Unknown tier');
  const plan = planFor(t), base = {uploads: plan.uploads, bytes: plan.upload_allowance_bytes, maxFile: plan.max_cipher_bytes};
  const p = override ? validate(override, null) : base;
  if (serverMaxFile) p.maxFile = Math.min(p.maxFile, serverMaxFile);
  p.refillHours = plan.allowance_period_seconds / 3600;
  p.periodSeconds = plan.allowance_period_seconds;
  p.maxRetention = plan.max_retention_seconds;
  p.defaultRetention = plan.default_retention_seconds;
  p.concurrent = plan.concurrent_uploads;
  p.maxViews = plan.max_views; p.unlimitedViews = plan.unlimited_views;
  p.name = plan.name; p.availability = plan.availability;
  return p;
}
// Kept for callers of earlier releases; the period now comes from each plan.
const REFILL_HOURS = 24;
module.exports = {REFILL_HOURS, MiB, GiB, TiB, DEFAULT_FILE, TIERS, NAMES, FIELDS, BOUNDS, configure, planFor, tierName, validate, effective};
