/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Local administration (D33). The running server owns all state; `locker-admin` sends one command per
 * connection over a Unix socket next to the accounts folder, created owner-only (0600) so only the
 * service account (and root) can connect. No TCP listener, no history: commands change current state
 * and answer once. Every command uses the same functions as the rest of Locker (terminate(), the same
 * locks), so there is one implementation of each operation. Nothing a command receives is logged.
 */
'use strict';
const net = require('net'), fs = require('fs'), path = require('path');

function socketPath(config) {
  // With access on: next to the accounts folder. A free deployment: next to the storage folder
  // (it answers the free-service commands only).
  if (config.access && config.access.enabled && config.access.accounts_dir) return path.join(path.dirname(path.resolve(config.access.accounts_dir)), 'locker-admin.sock');
  if (config.path && config.path.store && require('./service-plans').freeDeployment(config)) return path.join(path.dirname(path.resolve(config.path.store)), 'locker-admin.sock');
  return null;
}
const FREE_COMMANDS = new Set(['uploads-unrestrict', 'uploads-restricted', 'doctor', 'maintenance']);
const REF = /^PSF-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/;

// One operation per command; arguments are checked here, never trusted from the client.
function run(config, cmd, a, ctx) {
  const guard = ctx && ctx.freeGuard;
  // Free-service fair use (free deployments): remove a temporary upload restriction, with its
  // counts (one address, or all). Nothing is reported about which addresses were restricted.
  if (cmd === 'uploads-unrestrict') {
    if (!guard) throw Error('Upload restrictions live in the running server; a restart also clears them');
    if (a.all === true) return {removed: guard.clear()};
    const addr = require('./abuse/net-addr').address(String(a.address || ''));
    if (!addr) throw Error('Give an IP address, or --all');
    return {removed: guard.clear(addr.text)};
  }
  if (cmd === 'uploads-restricted') { if (!guard) throw Error('Upload restrictions live in the running server'); return {restricted: guard.restrictedCount()}; }
  if (!(config.access && config.access.enabled) && !FREE_COMMANDS.has(cmd)) throw Error('Access is off on this server: that command needs access on');
  const G = require('./grants'), GL = require('./grant-limits'), access = require('./access'), TIERS = require('./tiers');
  const find = () => {
    const ref = String(a.ref || '').toUpperCase().replace(/\s+/g, '');
    if (!REF.test(ref)) throw Error('Give an access code like PSF-ABCD-EFGH-JKLM');
    const id = GL.findByReference(config, access, ref); if (!id) throw Error('No current access has that code');
    return {ref, id};
  };
  const tier = (t) => { const n = TIERS.tierName(t); if (!n) throw Error('Tier: Starter, Plus, Max or Pro'); return n; };
  switch (cmd) {
    case 'invite': return {code: G.createInvite(config, tier(a.tier || GL.defaultTier(config)), a.ttl === undefined ? 7 : Number(a.ttl))};
    case 'invite-cancel': return {canceled: G.cancelInvite(config, String(a.code || ''))};
    case 'access-status': { const g = find(), info = G.info(config, g.id);
      return {access: info.status === 'active' ? 'active' : 'not set up yet', tier: info.tier}; }   // current state only: nothing about how the person authenticates, nothing historical
    case 'tier-set': { const g = find(), t = tier(a.tier); require('./quota').withGrant(config, g.id, () => GL.setTier(config, g.id, t)); return {tier: t}; }   // the allowance keeps its current state
    case 'allowance-reset': { const g = find(); require('./quota').resetGrant(config, access, g.id); return {reset: true}; }
    case 'revoke': { const g = find(), r = G.terminate(config, g.id); return {removed: !!r.complete, disabled: !!r.disabled}; }   // complete only when nothing is left
    case 'limits-policy': return {tiers: Object.fromEntries(TIERS.NAMES.map(n => [n, Object.assign({name: TIERS.planFor(n).name}, TIERS.TIERS[n])])), default_tier: GL.defaultTier(config), custom_limit_bounds: TIERS.BOUNDS, server_largest_file: config.maximum_file_size};
    case 'limits-show': { const g = find(), pol = GL.policy(config, g.id); return {tier: pol.tier, custom: !!pol.override, limits: pol.limits}; }
    case 'limits-set': { const g = find(), lim = {uploads: String(a.uploads).toLowerCase() === 'unlimited' ? 'unlimited' : Number(a.uploads), bytes: Number(a.bytes), maxFile: Number(a.maxFile)};   // allowances refill over the plan's period
      TIERS.validate(lim, config.maximum_file_size); require('./quota').withGrant(config, g.id, () => GL.setOverride(config, g.id, lim)); return {limits: GL.policy(config, g.id).limits}; }
    case 'limits-clear': { const g = find(); require('./quota').withGrant(config, g.id, () => GL.clearOverride(config, g.id)); return {limits: GL.policy(config, g.id).limits}; }
    case 'maintenance': if (!config.access || !config.access.enabled) return {removed: 0};   // nothing of access to tidy
    return {removed: G.cleanupGrants(config) + G.cleanupInvites(config)};
    case 'doctor': return require('./admin-doctor').check(config, true);
    default: throw Error('Unknown command');
  }
}

function listen(config, ctx) {
  const p = socketPath(config);
  if (!p) return null;
  try { fs.unlinkSync(p); } catch (_) {}   // safe: this process holds the storage lock, so no other server uses it
  const server = net.createServer((c) => {
    let buf = '';
    c.setTimeout(10000, () => c.destroy());
    c.on('data', (d) => {
      buf += d; if (buf.length > 4096) return c.destroy();
      const nl = buf.indexOf('\n'); if (nl < 0) return;
      let out;
      try { const req = JSON.parse(buf.slice(0, nl)); out = {ok: true, result: run(config, String(req.cmd || ''), req.args || {}, ctx)}; }
      catch (e) { out = {ok: false, error: String(e && e.message || 'Failed').slice(0, 200)}; }
      c.end(JSON.stringify(out) + '\n');
    });
    c.on('error', () => {});
  });
  const old = process.umask(0o177);   // the socket file is created owner-only
  try { server.listen(p, () => { try { fs.chmodSync(p, 0o600); } catch (_) {} }); } finally { process.umask(old); }
  server.unref();
  return server;
}
module.exports = {listen, run, socketPath};
