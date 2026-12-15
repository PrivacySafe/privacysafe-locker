/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The nftables ruleset and commands, used only by the enforcement helper (enforcer.js), never by
 * the guard itself. One table of Locker's own (inet privacysafe_locker); the host's other rules are
 * never read or changed. It hooks prerouting (before NAT), so it also covers a published container
 * port, and it matches only traffic addressed to this host (`fib daddr type local`): forwarded
 * traffic is never touched.
 *
 * Kernel sets per address family:
 *   trusted  administrator's trusted networks (never blocked; the connection cap still applies)
 *   admin    administrator blocks (addresses, networks, resolved ASNs), each with its remaining time
 *   auto     automatic blocks, issued only on verified evidence, each entry with its own timeout
 *   rate     one-minute meter for the new-connection throttle (drops excess, blocks no one)
 *   conn     connection counts per address (the kernel removes an entry when its count reaches 0)
 * Automatic entries live only here, in kernel memory: the kernel deletes each one when its time
 * runs out, and nothing is ever written to disk. Nothing in the table logs; its named counters
 * count packets, not addresses.
 *
 * Commands are built only from validated addresses, numbers and fixed names, and passed to
 * `nft -f FILE` (nft reads only regular files): the file is created with O_EXCL in the helper's
 * private memory-backed folder and deleted at once. No address ever appears in nft's arguments. */
'use strict';
const {spawn} = require('child_process');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const TABLE = 'privacysafe_locker';
const FAMS = [{f: 4, sel: 'ip saddr', dsel: 'ip daddr', type: 'ipv4_addr'}, {f: 6, sel: 'ip6 saddr', dsel: 'ip6 daddr', type: 'ipv6_addr'}];
const COUNTERS = ['admin_drops', 'auto_drops', 'throttle_drops', 'conn_drops', 'global_drops'];

function runFile(dir, input, bin) {
  const file = path.join(dir, '.nft-' + crypto.randomBytes(12).toString('hex'));
  let fd;
  try { fd = fs.openSync(file, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0), 0o600); fs.writeSync(fd, input); }
  catch (e) { if (fd !== undefined) fs.closeSync(fd); try { fs.unlinkSync(file); } catch (_) {} return Promise.resolve({ok: false, out: '', err: 'nft input: ' + (e.code || e.message)}); }
  fs.closeSync(fd);
  return runRaw(['-f', file], bin).then((r) => { try { fs.unlinkSync(file); } catch (_) {} return r; });
}
function runRaw(args, bin) {
  return new Promise((resolve) => {
    let out = '', err = '', done = false, p;
    try { p = spawn(bin || process.env.LOCKER_NFT || 'nft', args, {stdio: ['ignore', 'pipe', 'pipe'], env: {PATH: '/usr/sbin:/usr/bin:/sbin:/bin'}}); }
    catch (e) { return resolve({ok: false, out: '', err: String(e.message || e)}); }
    const t = setTimeout(() => { if (!done) p.kill('SIGKILL'); }, 30000);
    p.stdout.on('data', (d) => { if (out.length < 256 * 1048576) out += d; });
    p.stderr.on('data', (d) => { if (err.length < 65536) err += d; });
    p.on('error', (e) => { done = true; clearTimeout(t); resolve({ok: false, out, err: String(e.message || e)}); });
    p.on('close', (code) => { done = true; clearTimeout(t); resolve({ok: code === 0, out, err: err.trim()}); });
  });
}

// The table, sets and rules as one transaction. Sets are declared with fixed parameters, so
// re-applying keeps the kernel's entries; rules are replaced in the same transaction.
function ruleset(c, factor) {
  const k = c.kernel, f = factor || 1, T = 'inet ' + TABLE;
  const rate = Math.max(2, Math.round(k.new_connections_per_second * f)), burst = Math.max(1, Math.round(k.burst * f));
  const out = ['add table ' + T,
    'add set ' + T + ' ports { type inet_service; }', 'flush set ' + T + ' ports',
    'add element ' + T + ' ports { ' + c.ports.join(', ') + ' }'];
  for (const n of COUNTERS) out.push('add counter ' + T + ' ' + n);
  // Each family's automatic set can hold the service-wide maximum; the helper keeps the total of
  // both under it.
  for (const {f: fam, type} of FAMS) {
    out.push('add set ' + T + ' dest' + fam + ' { type ' + type + '; }', 'flush set ' + T + ' dest' + fam);
    out.push('add set ' + T + ' trusted' + fam + ' { type ' + type + '; flags interval; }');
    out.push('add set ' + T + ' admin' + fam + ' { type ' + type + '; flags interval, timeout; }');
    out.push('add set ' + T + ' auto' + fam + ' { type ' + type + '; flags timeout; size ' + c.maximum_active_automatic_blocks + '; }');
    out.push('add set ' + T + ' rate' + fam + ' { type ' + type + '; flags dynamic, timeout; timeout 1m; size ' + c.maximum_tracked_sources + '; }');
    out.push('add set ' + T + ' conn' + fam + ' { type ' + type + '; flags dynamic; size ' + c.maximum_tracked_sources + '; }');
  }
  const dest = {4: [], 6: []};
  for (const d of c.destination_addresses || []) dest[d.includes(':') ? 6 : 4].push(d);
  for (const fam of [4, 6]) if (dest[fam].length) out.push('add element ' + T + ' dest' + fam + ' { ' + dest[fam].join(', ') + ' }');
  out.push('add chain ' + T + ' pre { type filter hook prerouting priority -150; policy accept; }', 'add chain ' + T + ' caps', 'add chain ' + T + ' locker');
  out.push('flush chain ' + T + ' pre', 'flush chain ' + T + ' caps', 'flush chain ' + T + ' locker');
  // Old chains of releases before 14h (escalation), if any, are emptied so nothing jumps there.
  const R = (chain, rule) => out.push('add rule ' + T + ' ' + chain + ' ' + rule);
  R('pre', 'iif "lo" accept');                      // Tor onion traffic and local services: never touched
  R('pre', 'fib daddr type != local accept');       // only traffic addressed to this host; never forwarded traffic
  if (c.scope !== 'host') {
    R('pre', 'meta l4proto != { tcp, udp } accept');
    R('pre', 'th dport != @ports accept');
    // Listed destination addresses: Locker's own addresses on a host with several.
    if (dest[4].length || dest[6].length) {
      for (const {f: fam, dsel} of FAMS) {
        if (dest[fam].length) R('pre', dsel + ' != @dest' + fam + ' accept');
        else R('pre', 'meta nfproto ' + (fam === 4 ? 'ipv4' : 'ipv6') + ' accept');
      }
    }
  }
  R('pre', 'jump locker');
  for (const {f: fam, sel} of FAMS) R('locker', sel + ' @trusted' + fam + ' goto caps');
  for (const {f: fam, sel} of FAMS) {
    R('locker', sel + ' @admin' + fam + ' counter name "admin_drops" drop');
    R('locker', sel + ' @auto' + fam + ' counter name "auto_drops" drop');
  }
  // Throttle: excess new connections from one address are dropped for now. This is not a block
  // and adds nothing to the automatic set: an unverified source address is never grounds for one.
  for (const {f: fam, sel} of FAMS)
    R('locker', 'ct state new add @rate' + fam + ' { ' + sel + ' limit rate over ' + rate + '/second burst ' + burst + ' packets } counter name "throttle_drops" drop');
  R('locker', 'goto caps');
  // For everyone (trusted networks too): the connection cap per address and the service-wide
  // ceiling. The ceiling is anonymous: it names no source and blocks no one.
  for (const {f: fam, sel} of FAMS)
    R('caps', 'ct state new add @conn' + fam + ' { ' + sel + ' ct count over ' + k.max_connections_per_address + ' } counter name "conn_drops" drop');
  if (k.global_new_connections_per_second)
    R('caps', 'ct state new limit rate over ' + Math.max(1, Math.round(k.global_new_connections_per_second * f)) + '/second burst ' + k.global_burst + ' packets counter name "global_drops" drop');
  return out.join('\n') + '\n';
}

function elementText(e) { return e.text + (e.timeout ? ' timeout ' + e.timeout + 's' : ''); }
// Replace the administrator and trusted sets in one transaction (elements already validated and merged).
function replaceAdmin(admin, trusted) {
  const out = [];
  for (const fam of [4, 6]) {
    out.push('flush set inet ' + TABLE + ' admin' + fam, 'flush set inet ' + TABLE + ' trusted' + fam);
    const a = admin.filter((e) => e.fam === fam), t = trusted.filter((e) => e.fam === fam);
    for (let i = 0; i < a.length; i += 1000) out.push('add element inet ' + TABLE + ' admin' + fam + ' { ' + a.slice(i, i + 1000).map(elementText).join(', ') + ' }');
    for (let i = 0; i < t.length; i += 1000) out.push('add element inet ' + TABLE + ' trusted' + fam + ' { ' + t.slice(i, i + 1000).map(elementText).join(', ') + ' }');
  }
  return out.join('\n') + '\n';
}
// Automatic blocks: [{fam, text, seconds, category}], category already checked against the fixed list.
function addAuto(items) {
  return items.map((x) => 'add element inet ' + TABLE + ' auto' + x.fam + ' { ' + x.text + ' timeout ' + x.seconds + 's comment "' + x.category + '" }').join('\n') + '\n';
}
// Delete exact elements (as the kernel lists them). `destroy` ignores an entry that expired
// meanwhile, so one timed-out entry can't abort the whole removal.
function deleteElements(list) { return list.map((x) => 'destroy element inet ' + TABLE + ' ' + x.set + ' { ' + x.key + ' }').join('\n') + '\n'; }
function flushAutomatic() {
  const out = [];
  for (const fam of [4, 6]) out.push('flush set inet ' + TABLE + ' auto' + fam, 'flush set inet ' + TABLE + ' rate' + fam);
  return out.join('\n') + '\n';
}
// Parse `nft -j list set` output into [{key, expires, timeout, comment}].
function parseSet(json) {
  const out = [];
  let doc; try { doc = JSON.parse(json); } catch (_) { return out; }
  for (const item of doc.nftables || []) for (const e of ((item.set || {}).elem || [])) {
    const el = e && e.elem ? e.elem : {val: e};
    const v = el.val;
    let key = null;
    if (typeof v === 'string') key = v;
    else if (v && v.prefix) key = v.prefix.addr + '/' + v.prefix.len;
    else if (v && v.range) key = v.range[0] + '-' + v.range[1];
    if (key) out.push({key, expires: el.expires || null, timeout: el.timeout || null, comment: el.comment || null});
  }
  return out;
}
function parseCounters(json) {
  const out = {};
  let doc; try { doc = JSON.parse(json); } catch (_) { return out; }
  for (const item of doc.nftables || []) if (item.counter) out[item.counter.name] = item.counter.packets;
  return out;
}
module.exports = {TABLE, COUNTERS, runFile, runRaw, ruleset, replaceAdmin, addAuto, deleteElements, flushAutomatic, parseSet, parseCounters};
