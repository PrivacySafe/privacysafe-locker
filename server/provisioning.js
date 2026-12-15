/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The WordPress plugin's only way into Locker: server to server, access administration only, no file
 * authority: create or cancel an invitation, check, change the tier of, or expire one managed access.
 *
 *   POST <path>/session             {}   -> {epoch, nonce, expires_in}   (one nonce per command)
 *   POST <path>/invitations         {epoch, nonce, invitation_verifier, invitation_expires_at, tier}
 *                                   -> {management_ref}
 *   POST <path>/invitations/cancel  {epoch, nonce, management_ref}
 *   POST <path>/invitations/abandon {epoch, nonce, invitation_verifier}   (an unsent invitation whose answer was lost: deleted at once)
 *   POST <path>/access/status       {epoch, nonce, management_ref}   -> {status, tier?} (invitation_pending, setup_pending, active, none)
 *   POST <path>/access/tier         {epoch, nonce, management_ref, tier}
 *   POST <path>/access/expire       {epoch, nonce, management_ref}   -> {status: none} or {status: disabled, cleanup: pending}
 *
 * Access has no time limit, so there is no renewal: it lasts until it is ended (by the person with
 * their revocation code, or by support), and a returning customer gets a new invitation.
 *
 * The website gives permission to use Locker, not access to files. Its token is accepted on
 * these routes and nowhere else; it can't upload, open, list or delete Lockers, see
 * any file, locator or key, or reach the admin tool. Commands are checked field by field
 * (service-access-boundary.js): anything else, including keys, file references or
 * personal details, is refused. The invitation itself never comes here, only a verifier.
 *
 * - Token: only its SHA-256 is in server.conf (provisioning.token_sha256); compared in
 *   constant time. Make one with: privacysafe-locker-admin provision-token
 * - Replays (AUD-044): every command must carry this process's epoch (random, new on every start)
 *   and a one-time nonce from /session, which expires after 2 minutes on a monotonic clock (wall-
 *   clock changes can't move it) and is deleted when used. A repeat, a request from before a
 *   restart, and a stale request are all refused before anything happens (401). Nothing is written
 *   to disk and no answer is kept. A lost answer is resolved by the plugin checking the current
 *   status, or, for a lost invitation, by abandoning it (deleted at once by its verifier) and
 *   making a new one. Storage errors are 503: nothing is assumed, and never "none".
 * - Per-address rate limit (hourly-rotated keyed fingerprints in memory), 2 KB bodies,
 *   no-store responses, nothing logged.
 */
'use strict';
const crypto = require('node:crypto');
const {validateCommerceCommand} = require('./service-access-boundary');
const ephemeral = require('./ephemeral-key'), seen = new Map();
ephemeral.sweep(seen, (v, now) => now - v.start > 3600000);
function allowed(req) {
  const now = Date.now(), ip = ephemeral.opaque(req.ip || req.socket.remoteAddress, now), v = seen.get(ip) || {start: now, count: 0};
  if (now - v.start > 3600000) { v.start = now; v.count = 0; }
  v.count++; seen.set(ip, v); return v.count <= 600;
}
function options(config) { return config.provisioning || {}; }
function enabled(config) { return options(config).enabled === true; }
function validate(config) {
  const p = options(config);
  for (const k of Object.keys(p)) if (!['enabled', 'token_sha256', 'path'].includes(k)) throw Error('Unknown provisioning.' + k);
  if (!enabled(config)) return;
  if (!/^[a-f0-9]{64}$/.test(p.token_sha256 || '')) throw Error('provisioning.token_sha256 must be the SHA-256 (hex) of the shop token (privacysafe-locker-admin provision-token)');
  if (p.path !== undefined && !/^\/[a-z0-9/_-]{1,60}$/.test(p.path)) throw Error('Invalid provisioning.path');
  if (!(config.access && config.access.enabled)) throw Error('Provisioning needs access.enabled');
}
function base(config) { return (options(config).path || '/api/provision').replace(/\/+$/, ''); }
function tokenOk(config, req) {
  const m = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(String(req.get('Authorization') || ''));
  if (!m) return false;
  const a = crypto.createHash('sha256').update(m[1]).digest(), b = Buffer.from(options(config).token_sha256, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Short-lived authorization bound to this process (in memory only).
const EPOCH = crypto.randomBytes(16).toString('base64url'), NONCE_MS = 120000, NONCE_LIMIT = 20000, nonces = new Map();
const mono = () => Number(process.hrtime.bigint() / 1000000n);   // monotonic milliseconds: wall-clock changes don't reopen anything
function issueNonce(config) {
  for (const [k, until] of nonces) { if (until <= mono()) nonces.delete(k); else break; }   // oldest first (insertion order)
  if (nonces.size >= NONCE_LIMIT) return null;
  const n = crypto.randomBytes(32).toString('base64url');
  nonces.set(fingerprint(config, n), mono() + NONCE_MS);
  return n;
}
function spend(config, cmd) {   // true once per nonce, only in this epoch and before it expires
  if (cmd.epoch !== EPOCH) return false;
  const k = fingerprint(config, cmd.nonce), until = nonces.get(k);
  nonces.delete(k);
  return until !== undefined && until > mono();
}
function fingerprint(config, n) { return crypto.createHmac('sha256', require('./access').derive(config, 'provisioning-nonce-v1')).update(String(n)).digest('base64url'); }
function install(app, config) {
  if (!enabled(config)) return;
  const send = (res, status, obj) => res.status(status).set('Cache-Control', 'no-store').json(obj);
  const json = require('express').json({limit: '2kb', strict: true, type: 'application/json'});
  const handle = (route, act) => (req, res) => {
    if (!allowed(req)) return send(res, 429, {error: 'Too many requests'});
    if (!tokenOk(config, req)) return send(res, 401, {error: 'Unauthorized'});
    let cmd; try { cmd = validateCommerceCommand(route, req.body); } catch (_) { return send(res, 400, {error: 'Invalid service command'}); }
    if (!spend(config, cmd)) return send(res, 401, {error: 'Expired, used or from before a restart: get a new session'});
    let out;
    try { out = act(cmd); } catch (e) {   // storage errors: nothing settled, nothing assumed; other refusals: not applicable
      return e && e.code ? send(res, 503, {error: 'Storage unavailable: nothing assumed'}) : send(res, 409, {error: 'Command not applicable'});
    }
    send(res, out.status, out.body);
  };
  app.post(base(config) + '/session', json, (req, res) => {
    if (!allowed(req)) return send(res, 429, {error: 'Too many requests'});
    if (!tokenOk(config, req)) return send(res, 401, {error: 'Unauthorized'});
    try { validateCommerceCommand('/session', req.body); } catch (_) { return send(res, 400, {error: 'Invalid service command'}); }
    const n = issueNonce(config); if (!n) return send(res, 503, {error: 'Busy: try again shortly'});
    send(res, 200, {epoch: EPOCH, nonce: n, expires_in: NONCE_MS / 1000});
  });
  const G = require('./grants');
  app.post(base(config) + '/invitations', json, handle('/invitations', (cmd) => ({status: 201, body: {management_ref: G.shopInvite(config, cmd)}})));
  app.post(base(config) + '/invitations/cancel', json, handle('/invitations/cancel', (cmd) => ({status: 200, body: G.managedCancel(config, cmd.management_ref)})));
  app.post(base(config) + '/invitations/abandon', json, handle('/invitations/abandon', (cmd) => ({status: 200, body: G.shopAbandon(config, cmd.invitation_verifier)})));
  app.post(base(config) + '/access/tier', json, handle('/access/tier', (cmd) => ({status: 200, body: G.managedTier(config, cmd.management_ref, cmd.tier)})));
  app.post(base(config) + '/access/expire', json, handle('/access/expire', (cmd) => ({status: 200, body: G.managedExpire(config, cmd.management_ref)})));
  // Status is read-only: the current state of one managed access, never why it is gone, never a list.
  // "none" only when the records are conclusively absent; anything unreadable is 503 (AUD-048).
  app.post(base(config) + '/access/status', json, handle('/access/status', (cmd) => ({status: 200, body: G.managedStatus(config, cmd.management_ref)})));
  // Any other method or path under the provisioning prefix: refused, never passed on.
  app.all(base(config) + '/*', (req, res) => send(res, 404, {error: 'Not found'}));
}
module.exports = {install, validate, enabled, NONCE_MS};
