/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
// Per-process, bounded upload-attempt throttling. No persistent visitor tracking.
const DEFAULT_MAX = 30;
const DEFAULT_WINDOW = 60;
function settings(config) {
  const c = config.upload_rate_limit || {};
  return {enabled: c.enabled !== false,
    max: Number.isSafeInteger(c.max_requests) ? c.max_requests : DEFAULT_MAX,
    windowMs: (Number.isSafeInteger(c.window_seconds) ? c.window_seconds : DEFAULT_WINDOW) * 1000};
}
function validate(config) {
  const c = settings(config);
  if (c.max < 1 || c.max > 10000 || c.windowMs < 1000 || c.windowMs > 86400000)
    throw new Error('Invalid upload_rate_limit values');
}
function create(config, getAccount) {
  validate(config);
  const cfg = settings(config);
  const seen = new Map();
  // Expired buckets go every few minutes; addresses are only ever stored as rotating
  // keyed fingerprints (ephemeral-key.js).
  require('./ephemeral-key').sweep(seen, (v, now) => v.until <= now);
  return function (req,res,next) {
    if (!cfg.enabled) return next();
    const account = getAccount(req);
    // req.ip requires Express trust proxy set to loopback behind local nginx.
    const address = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
    const key = account ? 'account:' + account : 'ip:' + require('./ephemeral-key').opaque(address);
    const now = Date.now();
    // Avoid unbounded accumulation from one-time addresses.
    if (seen.size >= 10000) for (const [k,v] of seen) if (v.until <= now) seen.delete(k);
    // Do not clear live buckets under address churn: that would let an
    // attacker bypass everyone else's throttle. Reject new anonymous buckets
    // at the memory cap instead of storing visitor histories on disk.
    if (seen.size >= 20000 && !seen.has(key)) {
      res.setHeader('Retry-After','10');
      return res.status(503).json({error:'Locker is busy. Try again shortly.',code:15});
    }
    let state = seen.get(key);
    if (!state || state.until <= now) { state = {used:0,until:now+cfg.windowMs}; seen.set(key,state); }
    state.used += 1;
    if (state.used > cfg.max) {
      if (res.locals) res.locals.lockerAbuse = 'upload-flood';   // reported to the abuse guard (abuse/report.js)
      res.setHeader('Retry-After',String(Math.ceil((state.until-now)/1000)));
      return res.status(429).json({error:'Upload request limit reached; try again later', code:14});
    }
    next();
  };
}
module.exports = {create,validate,settings};
