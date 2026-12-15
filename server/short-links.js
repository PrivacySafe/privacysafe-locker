/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// PrivacySafe Locker short links: a private registry that only locates Lockers. Never
// stores link secrets, keys, passphrases or links. Two kinds of record, each holding only the
// Locker's ID (which the server already has):
//   - a random 16-character code, for links with no secret in them (/s/CODE; the key travels
//     separately);
//   - a 22-character lookup value the browser derived from the link secret (compact links
//     /#SECRET): the server can't turn it back into the secret.
// A third file, named by the Locker's ID, lists that Locker's records so they are deleted
// the moment the Locker is (forget); cleanup() removes anything left over.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const CODE = /^[A-Za-z0-9_-]{16}$/, LOOKUP = /^[A-Za-z0-9_-]{22}$/;
const IDENT = require('./identifier-namespace').IDENT;
const record = (id) => CODE.test(id || '') || LOOKUP.test(id || '');
function enabled(c) { return Boolean(c.short_links && c.short_links.enabled); }
function validate(c) {
  if (!enabled(c)) return;
  const domain = c.short_links.domain;
  if (typeof domain !== 'string' || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])$/.test(domain) ||
      domain.length > 253 || domain.includes('..')) throw Error('Invalid short-link hostname');
  const d = path.resolve(c.path.short_links);
  for (const candidate of [c.path.store, c.path.client, c.path.temp, c.path.reservations]) {
    const other = path.resolve(candidate);
    if (d === other || d.startsWith(other + path.sep) || other.startsWith(d + path.sep))
      throw Error('Short-link registry must have its own private directory');
  }
}
function allowedHosts(c) {
  const main = new URL(c.public_origin).hostname.toLowerCase();
  const onion = ((c.onion_service || {}).hostname || '').toLowerCase();
  const hosts = new Set([main, c.short_links.domain.toLowerCase()]);
  // Installers provision www aliases; those must be accepted by the Node app too.
  for (const host of [...hosts]) {
    if (host.endsWith('.onion')) continue;
    hosts.add(host.startsWith('www.') ? host.slice(4) : 'www.' + host);
  }
  if (onion) hosts.add(onion);
  return hosts;
}
function matchesHost(c, hostname) {
  if (!enabled(c) || typeof hostname !== 'string') return false;
  return allowedHosts(c).has(hostname.toLowerCase());
}

function put(c, name, body) {
  const dest = path.join(c.path.short_links, name);
  fs.writeFileSync(dest, body, {flag: 'wx', mode: 0o600});
  try { fs.utimesSync(dest, 0, 0); } catch (_) {}
}
function gone(f) { try { fs.unlinkSync(f); return true; } catch (e) { return e.code === 'ENOENT'; } }
// Called after the Locker is published. Both records or neither: a code (and, with a lookup
// value, the compact record) plus the list that ties them to the Locker for deletion.
function create(c, ident, lookup) {
  if (!enabled(c)) return null;
  if (!IDENT.test(ident)) throw Error('Invalid encrypted-object identifier');
  if (lookup !== undefined && lookup !== null && !LOOKUP.test(lookup)) throw Error('Invalid short-link lookup');
  const made = [];
  try {
    let code = null;
    for (let i = 0; i < 5 && !code; i++) {
      const c16 = crypto.randomBytes(12).toString('base64url');
      try { put(c, c16, ident + '\n'); code = c16; made.push(c16); } catch (err) { if (err.code !== 'EEXIST') throw err; }
    }
    if (!code) throw Error('Short-link code collision');
    if (lookup) { put(c, lookup, ident + '\n'); made.push(lookup); }
    put(c, ident, made.join('\n') + '\n');
    return code;
  } catch (err) {
    for (const name of made) gone(path.join(c.path.short_links, name));
    throw err;
  }
}
// A code or lookup value -> the Locker's ID (or null). Reading never changes anything.
function resolve(c, id) {
  if (!enabled(c)) return null;
  return readMapping(c, id);
}
function readMapping(c, id) { const r = readRecord(c, id); return r.ident || null; }
// {ident} for a valid record; {state: 'invalid'} for one that can never be valid (wrong kind of
// file, oversized, wrong contents); {state: 'error'} when it can't be read right now; {state: 'gone'}.
function readRecord(c, id) {
  if (!record(id)) return {state: 'invalid'};
  const f = path.join(c.path.short_links, id);
  let stat, text;
  try { stat = fs.lstatSync(f); } catch (e) { return {state: e.code === 'ENOENT' ? 'gone' : 'error'}; }
  if (!stat.isFile() || stat.size > 60) return {state: 'invalid'};
  try { text = fs.readFileSync(f, 'utf8').trim(); } catch (e) { return {state: e.code === 'ENOENT' ? 'gone' : 'error'}; }
  return IDENT.test(text) ? {ident: text} : {state: 'invalid'};
}
// Delete a Locker's short-link records now. True when nothing is left (or there was nothing).
// Never needs short links to be enabled: records made while they were on still go.
function forget(c, ident) {
  if (!IDENT.test(ident || '') || !c.path || !c.path.short_links) return true;
  const list = path.join(c.path.short_links, ident);
  let names;
  try { names = fs.readFileSync(list, 'utf8').split('\n').filter(record); }
  catch (e) { return e.code === 'ENOENT'; }
  let ok = true;
  for (const name of names) if (readMapping(c, name) === ident && !gone(path.join(c.path.short_links, name))) ok = false;
  return ok && gone(list);
}
// Remove records whose Locker is conclusively over (gone, expired, used up, or with a missing,
// erased or malformed record) and records that can never be valid. Anything that can't be
// checked right now (EIO, EACCES, ...) stays, and is checked again at the next run: a
// temporary storage error never destroys a working short link. Safe to run from the
// independent cron command as well as in-process cleanup.
function cleanup(c) {
  let names;
  try { names=fs.readdirSync(c.path.short_links); } catch (err) { if(err.code==='ENOENT') return {removed:0}; throw err; }
  const meta=require('./locker-meta');
  if (!meta.storageReady(c)) return {removed:0, retry:1};
  let removed=0, retry=0;
  const verdict = (ident) => {
    let stat;
    try { stat=fs.lstatSync(path.join(c.path.store,ident)); } catch (e) { return e.code==='ENOENT' ? 'remove' : 'keep'; }
    if (!stat.isFile() || require('./size-policy').storedTooLarge(stat.size)) return 'remove';
    return meta.removable(c,ident,Date.now()) ? 'remove' : 'keep';
  };
  for (const name of names) {
    let v;
    if (record(name)) {
      const r = readRecord(c, name);
      v = r.ident ? verdict(r.ident) : r.state === 'invalid' ? 'remove' : 'keep';
      if (r.state === 'error') retry++;
    } else if (IDENT.test(name)) v = verdict(name);
    else continue;
    if (v === 'remove' && gone(path.join(c.path.short_links, name))) removed++;
  }
  return {removed, retry};
}
module.exports = {enabled,validate,matchesHost,allowedHosts,create,resolve,forget,cleanup,CODE,LOOKUP};
