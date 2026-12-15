/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Per-grant tier and custom limits, server side only. Nothing a browser sends can choose
 * or raise them: the upload route reads them here for the grant its signed token names.
 *
 * Stored next to the grant's other records as <id>.limits (owner-only, written atomically
 * under the same lock as its upload allowance): the current tier and an optional custom
 * limit, nothing else (no dates, no previous values). It is the only record of the tier.
 * No emojis, codes, file names or Locker IDs.
 *
 * Staff identify a grant by its reference: a short, non-secret code derived from the
 * grant's keyed identifier (shown to the member in Settings), so limits can be changed
 * without knowing anyone's choices. A reference can't be turned back into access or used to
 * sign in on its own.
 *
 * Nothing about administrative changes is recorded: no operator, time, reason or history.
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const tiers = require('./tiers');
const REF_RE = /^PSF-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/;

function idOk(id) { return typeof id === 'string' && /^[a-f0-9]{64,128}$/.test(id); }
function dir(config) { return config.access.accounts_dir; }
function file(config, id) { if (!idOk(id)) throw Error('Invalid grant identifier'); return path.join(dir(config), id + '.limits'); }
function b32(buf) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, v = 0, out = ''; for (const x of buf) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += A[(v >>> (bits - 5)) & 31]; bits -= 5; } } return out; }
// PSF-XXXX-XXXX-XXXX: 60 bits from a keyed hash of the grant identifier.
function reference(config, access, id) {
  if (!idOk(id)) throw Error('Invalid grant identifier');
  const c = b32(crypto.createHmac('sha256', access.derive(config, 'grant-reference-v1')).update(id).digest()).slice(0, 12);
  return 'PSF-' + c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12);
}
// Find a grant by reference (admin only): checks existing grants, never stores a map.
function findByReference(config, access, ref) {
  ref = String(ref || '').trim().toUpperCase();
  ref = require('./codes').reference(ref);   // forgiving, as in the app
  if (!REF_RE.test(ref)) throw Error('A grant reference looks like PSF-XXXX-XXXX-XXXX');
  return require('./grants').findByReference(config, ref);   // storage errors are thrown, never "not found" (AUD-059)
}
function read(config, id) {
  let raw;
  try { const st = fs.lstatSync(file(config, id)); if (!st.isFile() || st.isSymbolicLink()) throw Error('Unsafe limits record'); raw = fs.readFileSync(file(config, id), 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  const d = JSON.parse(raw);
  if (!d || d.v !== 1 || !tiers.tierName(d.tier)) throw Error('Damaged limits record');
  if (d.override) tiers.validate(d.override, null);
  return {tier: d.tier, override: d.override || null};
}
function write(config, id, rec) {
  // An unchanged record is not rewritten (a rewrite would refresh its filesystem times for nothing).
  let old = null; try { old = read(config, id); } catch (_) {}
  if (old && old.tier === rec.tier && JSON.stringify(old.override || null) === JSON.stringify(rec.override || null)) return;
  const f = file(config, id), tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  const body = {v: 1, tier: rec.tier};   // current state only: no administrative dates
  if (rec.override) body.override = rec.override;
  try {
    fs.writeFileSync(tmp, JSON.stringify(body) + '\n', {flag: 'wx', mode: 0o600});
    try { fs.utimesSync(tmp, 0, 0); } catch (_) {}
    fs.renameSync(tmp, f);
  } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }   // a failed write leaves nothing (AUD-057)
}
function defaultTier(config) {
  const t = config.access && config.access.quota && config.access.quota.default_tier;
  return tiers.tierName(t || 'Starter') || 'Starter';
}
// The grant's tier, custom limit and the policy in force. The tier record is the only record of a
// grant's tier: a grant without one fails closed (no uploads), never silently given the default tier.
function grantPresent(config, id) {
  try { fs.lstatSync(path.join(dir(config), 'grants', id + '.json')); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; }
}
function grantTier(config, id) { return grantPresent(config, id) ? null : undefined; }
function policy(config, id) {
  let r = read(config, id);
  if (!r) { const t = grantTier(config, id); if (t === null) throw Error('Grant tier missing: refused until repaired'); r = {tier: t || defaultTier(config), override: null}; }
  return {tier: r.tier, override: r.override, limits: tiers.effective(r.tier, r.override, config.maximum_file_size)};
}
// Changing limits needs current access (AUD-058): a stale operation never recreates a terminated grant's record.
function current(config, id) { if (!grantPresent(config, id)) throw Error('No current access'); }
function setTier(config, id, tier, opts) { if (!tiers.tierName(tier)) throw Error('Unknown tier: use Starter, Plus, Max or Pro'); if (!(opts && opts.creating)) current(config, id); const r = read(config, id) || {override: null}; write(config, id, {tier, override: r.override}); }
function setOverride(config, id, limits) { current(config, id); const ok = tiers.validate(limits, config.maximum_file_size); const r = read(config, id) || {tier: defaultTier(config)}; write(config, id, {tier: r.tier, override: ok}); }
function clearOverride(config, id) { current(config, id); const r = read(config, id); if (r) write(config, id, {tier: r.tier, override: null}); }
function remove(config, id) { try { fs.unlinkSync(file(config, id)); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
module.exports = {reference, findByReference, policy, setTier, setOverride, clearOverride, remove, read, defaultTier, REF_RE};

