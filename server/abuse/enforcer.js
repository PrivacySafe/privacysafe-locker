/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * privacysafe-locker-enforce: the enforcement helper for the nftables backend
 * (docs/ABUSE_PROTECTION.md, "Privileges").
 *
 * The guard (guard.js) parses abuse events and decides; it has no privileges at all. This small
 * program is the only part that holds CAP_NET_ADMIN, and it does only this:
 *   - load Locker's own table from abuse.conf, which it reads itself (root-owned, in /etc);
 *   - add automatic blocks (validated address, 60 s to 24 h, one of the fixed categories), within
 *     the service-wide ceiling;
 *   - remove automatic blocks inside given networks, or all of them, and confirm they are gone;
 *   - replace the administrator and trusted sets as a whole, and confirm the counts;
 *   - report counts and inspect its own table for abuse-doctor.
 * It accepts a fixed set of JSON requests, one per line, on a socket that only the guard's user
 * can open (enforce.sock, mode 0660, group locker-enforce, whose only member is locker-guard), and
 * handles them one at a time. It has no other inputs: no file paths, no table or set names, no
 * nft syntax, no commands. Requests are size-limited and validated field by field; anything else
 * is refused.
 *
 * Residual privilege, stated plainly: CAP_NET_ADMIN in the host's network namespace allows far
 * more than editing one nftables table (any firewall rule, routes, interfaces). The kernel does not
 * confine it to this table. What confines this program is its small, fixed request set, its
 * systemd sandbox (no network sockets but netlink and its own Unix socket, read-only system, no
 * other capability), and that the internet-facing parsing happens elsewhere, in the unprivileged
 * guard and web server.
 *
 * Automatic blocks are kept in the kernel (with their own timeouts) and, to keep the ceiling and
 * skip duplicates without asking nft about individual addresses, in this process's memory with
 * the same end time; each is deleted when it ends or is removed. Nothing is written to disk and
 * nothing is printed. nft's input goes through a file (nft reads only regular files) created with
 * O_EXCL in a private folder that must be memory-backed (tmpfs), and deleted at once. */
'use strict';
const fs = require('fs'), path = require('path'), net = require('net');
const {performance} = require('perf_hooks');
const P = require('./policy'), N = require('./net-addr'), NFT = require('./nft');

const VERSION = 1;
const LIMITS = {line: 32 * 1048576, auto: 4096, ranges: 256, admin: 500000, trusted: 256, connections: 4};
const MEMORY_FS = new Set([0x01021994, 0x858458f6]);   // tmpfs, ramfs
const CAT = new Set(P.CATEGORIES);

// The private staging folder: a real directory (not a link) owned by this user, closed to others,
// on a memory-backed filesystem. Refuses to run otherwise.
function stagingDir(runtime) {
  const st = fs.lstatSync(runtime);
  if (!st.isDirectory() || st.isSymbolicLink()) throw Error('runtime folder is not a directory');
  if (typeof process.getuid === 'function' && st.uid !== process.getuid()) throw Error('runtime folder is not owned by this user');
  if (st.mode & 0o027) throw Error('runtime folder is open to others');
  const fsType = fs.statfsSync(runtime).type;
  if (!MEMORY_FS.has(fsType)) throw Error('runtime folder is not memory-backed (tmpfs); refusing to stage firewall input there');
  const stage = path.join(runtime, 'stage');
  try { fs.mkdirSync(stage, {mode: 0o700}); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const s2 = fs.lstatSync(stage);
  if (!s2.isDirectory() || s2.isSymbolicLink() || (s2.mode & 0o077) || (typeof process.getuid === 'function' && s2.uid !== process.getuid())) throw Error('staging folder is unsafe');
  for (const f of fs.readdirSync(stage)) if (f.startsWith('.nft-')) try { fs.unlinkSync(path.join(stage, f)); } catch (_) {}
  return stage;
}

function createEnforcer(opts) {
  const c = opts.config;
  const mono = opts.mono || (() => performance.now());
  const nft = opts.nft || ((args) => NFT.runRaw(args));
  const nftFile = opts.nftFile || ((text) => NFT.runFile(opts.stage, text));
  const mirror = new Map();      // address text -> {fam, until}: same lifetime as the kernel entry
  let factor = 1, tableOk = false, tableError = 'not loaded yet', lastAdmin = null, adminCounts = {4: 0, 6: 0, trusted: 0};

  function sweep() { const t = mono(); for (const [k, v] of mirror) if (v.until <= t) mirror.delete(k); }
  async function listSet(name) { return NFT.parseSet((await nft(['-j', 'list', 'set', 'inet', NFT.TABLE, name])).out); }
  async function setup() {
    // A table from a release before 14h (escalation sets) is replaced: its automatic entries are
    // dropped, as on a reboot.
    const t = await nft(['-j', 'list', 'table', 'inet', NFT.TABLE]);
    if (t.ok && /"name"\s*:\s*"(l[1-5]_[46]|esc[46]|hold[46]|esc[1-4]_[46])"/.test(t.out)) await nft(['delete', 'table', 'inet', NFT.TABLE]);
    let r = await nftFile(NFT.ruleset(c, factor));
    if (!r.ok && /exists|mismatch|File exists/i.test(r.err)) {   // set parameters changed: recreate
      await nft(['delete', 'table', 'inet', NFT.TABLE]);
      r = await nftFile(NFT.ruleset(c, factor));
    }
    tableOk = r.ok; tableError = r.ok ? null : (r.err.slice(0, 300) || 'nft failed');
    if (r.ok && lastAdmin) await nftFile(lastAdmin);
    mirror.clear();
    if (r.ok) for (const fam of [4, 6]) for (const e of await listSet('auto' + fam)) {
      const a = N.address(e.key);
      if (a && e.expires) mirror.set(a.text, {fam, until: mono() + e.expires * 1000});
    }
    return r.ok;
  }
  function active() { sweep(); return mirror.size; }
  function range(x) { const r = N.network(String(x)); if (!r) throw Error('invalid network'); return r; }

  async function handle(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) throw Error('invalid request');
    switch (m.op) {
      case 'hello': return {version: VERSION, table_loaded: tableOk};
      case 'mode': {
        if (!(m.name in P.MODES)) throw Error('invalid mode');
        factor = P.MODES[m.name];
        return {table_loaded: await setup()};
      }
      case 'auto-add': {
        if (!Array.isArray(m.items) || m.items.length > LIMITS.auto) throw Error('invalid items');
        sweep();
        const add = [], t = mono(); let existing = 0, invalid = 0, capacity = 0;
        for (const it of m.items) {
          if (!Array.isArray(it) || it.length !== 3) { invalid++; continue; }
          const a = N.address(it[0]), s = it[1], cat = it[2];
          if (!a || N.special(N.network(a.text)) || !Number.isSafeInteger(s) || s < 60 || s > P.MAX_AUTOMATIC_SECONDS || !CAT.has(cat)) { invalid++; continue; }
          const cur = mirror.get(a.text);
          if ((cur && cur.until > t) || add.some((x) => x.text === a.text)) { existing++; continue; }
          if (mirror.size + add.length >= c.maximum_active_automatic_blocks) { capacity++; continue; }
          add.push({fam: a.fam, text: a.text, seconds: s, category: cat});
        }
        if (!add.length) return {added: 0, existing, invalid, refused_capacity: capacity};
        if (!tableOk) throw Error('table not loaded');
        const r = await nftFile(NFT.addAuto(add));
        if (!r.ok) throw Error('nft refused the automatic blocks');
        for (const x of add) mirror.set(x.text, {fam: x.fam, until: t + x.seconds * 1000});
        return {added: add.length, existing, invalid, refused_capacity: capacity};
      }
      case 'auto-remove': {
        if (!Array.isArray(m.ranges) || !m.ranges.length || m.ranges.length > LIMITS.ranges) throw Error('invalid ranges');
        const rs = m.ranges.map(range);
        const hit = (key) => { const x = N.network(key, true); return x && rs.some((r) => N.overlaps(x, r)); };
        const del = []; let removed = 0;
        for (const fam of [4, 6]) for (const set of ['auto' + fam, 'rate' + fam]) for (const e of await listSet(set)) if (hit(e.key)) { del.push({set, key: e.key}); if (set.startsWith('auto')) removed++; }
        if (del.length) { const r = await nftFile(NFT.deleteElements(del)); if (!r.ok) throw Error('nft refused the removal'); }
        for (const [k] of mirror) if (hit(k)) mirror.delete(k);
        let remaining = 0;
        for (const fam of [4, 6]) for (const e of await listSet('auto' + fam)) if (hit(e.key)) remaining++;
        return {removed, remaining};
      }
      case 'auto-flush': {
        const r = await nftFile(NFT.flushAutomatic());
        if (!r.ok) throw Error('nft refused the flush');
        const n = mirror.size; mirror.clear();
        let remaining = 0; for (const fam of [4, 6]) remaining += (await listSet('auto' + fam)).length;
        return {removed: n, remaining};
      }
      case 'admin-replace': {
        if (!Array.isArray(m.admin) || m.admin.length > LIMITS.admin || !Array.isArray(m.trusted) || m.trusted.length > LIMITS.trusted) throw Error('invalid rules');
        const admin = m.admin.map((x) => {
          if (!Array.isArray(x) || x.length !== 2) throw Error('invalid rule');
          const r = range(x[0]);
          if (N.special(r) || r.len === 0) throw Error('invalid rule');
          if (!Number.isSafeInteger(x[1]) || x[1] < 0 || x[1] > 366 * 86400) throw Error('invalid rule time');
          return {fam: r.fam, text: r.text, timeout: x[1]};
        });
        const trusted = m.trusted.map((x) => { const r = range(x); if (N.special(r)) throw Error('invalid trusted network'); return {fam: r.fam, text: r.text}; });
        if (!tableOk) throw Error('table not loaded');
        const text = NFT.replaceAdmin(admin, trusted);
        const r = await nftFile(text);
        if (!r.ok) throw Error('nft refused the administrator rules');
        lastAdmin = text;
        const counts = {4: (await listSet('admin4')).length, 6: (await listSet('admin6')).length, trusted: (await listSet('trusted4')).length + (await listSet('trusted6')).length};
        adminCounts = counts;
        const want4 = admin.filter((x) => x.fam === 4).length, want6 = admin.length - want4;
        return {applied: counts[4] === want4 && counts[6] === want6 && counts.trusted === trusted.length, admin_elements: counts[4] + counts[6], trusted_elements: counts.trusted};
      }
      case 'counts': {
        const k = await nft(['-j', 'list', 'counters', 'table', 'inet', NFT.TABLE]);
        sweep();
        let v4 = 0; for (const v of mirror.values()) if (v.fam === 4) v4++;
        return {automatic: {4: v4, 6: mirror.size - v4}, capacity: c.maximum_active_automatic_blocks, admin_elements: adminCounts[4] + adminCounts[6], counters: NFT.parseCounters(k.out), table_loaded: tableOk};
      }
      case 'list-auto': {
        const out = [];
        for (const fam of [4, 6]) for (const e of await listSet('auto' + fam)) out.push({address: e.key, reason: e.comment || 'unknown', expires_in_seconds: e.expires});
        return {automatic: out};
      }
      case 'inspect': {
        const t = await nft(['-j', 'list', 'table', 'inet', NFT.TABLE]);
        const v = await nft(['--version']);
        let sets = [], rules = '';
        try { for (const it of JSON.parse(t.out).nftables || []) { if (it.set) sets.push(it.set); if (it.rule) rules += JSON.stringify(it.rule.expr) + '\n'; } } catch (_) {}
        const autoSets = sets.filter((s) => /^auto[46]$/.test(s.name));
        let untimed = 0; for (const fam of [4, 6]) for (const e of await listSet('auto' + fam)) if (!e.expires) untimed++;
        const read = (f) => { try { return fs.readFileSync(f, 'utf8').trim(); } catch (_) { return null; } };
        return {
          nft_version: v.ok ? v.out.trim() : null,
          table_loaded: t.ok && tableOk, table_error: tableError,
          scope: c.scope, ports: c.ports, destination_addresses: c.destination_addresses,
          local_only: /"fib"/.test(rules), port_scoped: /"dport"/.test(rules),
          automatic_sets_have_timeouts: autoSets.length === 2 && autoSets.every((s) => (s.flags || []).includes('timeout')) && untimed === 0,
          logging_rules: /"log"/.test(rules),
          automatic_blocks: active(), capacity: c.maximum_active_automatic_blocks,
          admin_elements: adminCounts[4] + adminCounts[6],
          syncookies: read('/proc/sys/net/ipv4/tcp_syncookies'),
          conntrack: {count: Number(read('/proc/sys/net/netfilter/nf_conntrack_count')) || null, max: Number(read('/proc/sys/net/netfilter/nf_conntrack_max')) || null},
          staging_memory_backed: MEMORY_FS.has(fs.statfsSync(opts.stage).type)
        };
      }
      default: throw Error('unknown request');
    }
  }
  return {handle, setup, sweep, active, _mirror: mirror};
}

// One request at a time, service-wide: requests from all connections are queued in order.
function server(e) {
  let chain = Promise.resolve(), conns = 0;
  const s = net.createServer((conn) => {
    if (++conns > LIMITS.connections) { conns--; return conn.destroy(); }
    let buf = '';
    conn.setEncoding('utf8');
    conn.on('data', (d) => {
      buf += d;
      if (buf.length > LIMITS.line) { buf = ''; return conn.destroy(); }
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        chain = chain.then(async () => {
          let out;
          try { out = {ok: true, result: await e.handle(JSON.parse(line))}; }
          catch (err) { out = {ok: false, error: String(err && err.message || 'failed').slice(0, 200)}; }
          if (!conn.destroyed) conn.write(JSON.stringify(out) + '\n');
        });
      }
    });
    conn.on('close', () => { conns--; });
    conn.on('error', () => {});
  });
  s.maxConnections = LIMITS.connections;
  return s;
}

async function main(confPath, runtime) {
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(confPath || '/etc/privacysafe-locker/abuse.conf', 'utf8')); }
  catch (err) { if (err.code !== 'ENOENT') { process.stderr.write('abuse.conf: ' + err.message + '\n'); process.exit(2); } }
  const config = P.settings(raw);
  if (config.backend !== 'nftables') { process.stderr.write('backend is not nftables; the enforcement helper is not needed\n'); process.exit(0); }
  const dir = runtime || path.dirname(config.enforcer_socket);
  const stage = stagingDir(dir);
  const e = createEnforcer({config, stage});
  await e.setup();
  const sock = path.join(dir, 'enforce.sock');
  try { fs.unlinkSync(sock); } catch (_) {}
  const old = process.umask(0o117);
  const s = server(e);
  await new Promise((resolve, reject) => { s.once('error', reject); s.listen(sock, resolve); });
  process.umask(old);
  fs.chmodSync(sock, 0o660);
  setInterval(() => e.sweep(), 10000).unref();
  // Reload the table if something removed it (re-applies the administrator sets it last received).
  setInterval(async () => { const r = await NFT.runRaw(['list', 'tables']); if (r.ok && !r.out.includes(NFT.TABLE)) e.setup().catch(() => {}); }, 60000).unref();
  process.stdout.write('privacysafe-locker-enforce ready\n');
}
module.exports = {createEnforcer, server, stagingDir, LIMITS};
if (require.main === module) main(process.argv[2], process.argv[3]).catch((err) => { process.stderr.write('enforce: ' + (err && err.message) + '\n'); process.exit(1); });
