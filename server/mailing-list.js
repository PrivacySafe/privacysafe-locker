/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Optional invitation to an operator's own mailing-list page, on free deployments only.
 * Locker never collects an email address: it shows one link, opened only when a visitor
 * chooses it. Nothing is fetched from that page, nothing is recorded, and no visitor-specific
 * value is ever added to the address. Settings: "mailing_list": {"enabled": true, "url": "https://..."}. */
'use strict';
const HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/i;
// An https address with a host name, no credentials, no control characters or spaces, at most 2,048 characters.
function validUrl(v) {
  if (typeof v !== 'string' || !v || v.length > 2048 || /[\u0000- \u007f-\u009f"'<>`\\]/.test(v)) return false;
  let u; try { u = new URL(v); } catch (_) { return false; }
  return u.protocol === 'https:' && !u.username && !u.password && HOST.test(u.hostname);
}
// Refuses a malformed setting at start, like every other setting. A missing URL only turns the
// invitation off.
function check(config) {
  const m = config.mailing_list;
  if (m === undefined || m === null) return;
  if (typeof m !== 'object' || Array.isArray(m)) throw new Error('mailing_list must be an object: {"enabled": true, "url": "https://..."}');
  for (const k of Object.keys(m)) if (k !== 'enabled' && k !== 'url') throw new Error('mailing_list.' + k + ' is not a setting');
  if (m.enabled !== undefined && typeof m.enabled !== 'boolean') throw new Error('mailing_list.enabled must be true or false');
  if (m.url !== undefined && m.url !== '' && !validUrl(m.url)) throw new Error('mailing_list.url must be an https:// address with a host name and no user name or password');
}
// Free deployments: no access is needed to create a Locker.
function free(config) { return config.deployment !== 'production' && !(config.access && config.access.enabled); }
// What /settings.json tells pages: the address, the same for every visitor, or null.
function settings(config) {
  const m = config.mailing_list || {};
  return free(config) && m.enabled === true && validUrl(m.url) ? {url: new URL(m.url).href} : null;
}
module.exports = {validUrl, check, free, settings};
