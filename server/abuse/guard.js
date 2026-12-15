/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * privacysafe-locker-guard: Locker's abuse protection service (docs/ABUSE_PROTECTION.md).
 *
 * Runs as its own user (locker-guard) with no privileges or capabilities at all. It accepts:
 *   - abuse events, on events.sock (mode 0660, group locker-guard-events: the web server and the
 *     Locker services): from nginx when it refuses a completed request for exceeding a rate or
 *     connection limit, and from the application for repeated abuse it can see (upload floods,
 *     oversized uploads after a refusal, malformed requests, failed authorization floods);
 *   - administrator commands, on admin.sock (mode 0600, this user and root only).
 * With the nftables backend it hands its decisions to the enforcement helper (enforcer.js), the
 * only part with CAP_NET_ADMIN. With the HTTP backend the web server asks it about each request.
 *
 * Every automatic block rests on verified evidence: events about completed connections (a TCP
 * handshake shows the peer receives replies, so the address is not forged). Bare packets and
 * connection attempts are throttled by the kernel, never grounds for a block. The evidence in one
 * window picks the level; traffic while blocked is never evidence, so a block is never extended
 * or raised. When it ends, nothing about it remains.
 *
 * What it keeps, and for how long:
 *   - Evidence: per source, a few counters for one short window, keyed by an HMAC of the address
 *     with a random in-memory key replaced every hour. The address itself is not kept as
 *     evidence; a block uses its evidence up; nothing survives the window.
 *   - Automatic blocks: the address, a fixed reason category and the time left, in kernel memory
 *     (nftables) or this process's memory (HTTP backend), and briefly (a tenth of a second) in the
 *     queue to the helper. Deleted when they end or are removed; never written anywhere.
 *   - Administrator rules: only the rules currently in force. Permanent and --persist rules in
 *     state_dir/rules.json (0600, replaced atomically, never copied); other timed rules in
 *     policy_dir (memory-backed: they survive a guard restart, not a reboot). The current rules
 *     are also compiled into policy_dir for the web server (admin.geo for nginx, admin.json for
 *     Apache), so they stay enforced if this service stops.
 *   - The ASN dataset the administrator installed, and aggregate counts per minute for the last 15.
 * Nothing is logged: the systemd unit discards output, and this code never prints an address. */
'use strict';
const fs = require('fs'), path = require('path'), net = require('net'), http = require('http'), crypto = require('crypto'), os = require('os');
const {performance} = require('perf_hooks');
const N = require('./net-addr'), P = require('./policy'), ASN = require('./asn'), RG = require('./ranges'), PF = require('./policy-files'), EC = require('./enforce-client');

const RULE_TYPES = ['ip', 'network', 'asn'];
const MAX_DURATION_S = 365 * 86400;
const MEMORY_FS = new Set([0x01021994, 0x858458f6]);

function createGuard(opts) {
  const c = opts.config;
  const mono = opts.mono || (() => performance.now());
  const wall = opts.wall || (() => Date.now());
  const dir = c.state_dir, pdir = c.policy_dir;
  const kernel = c.backend === 'nftables';
  let key = crypto.randomBytes(32), keyBorn = mono();
  const seen = new Map();                 // fingerprint -> {cats: {cat: {start, n, window}}, last}
  const blocks = new Map();               // HTTP backend only: address text -> {fam, level, until, cat}
  let rules = [], volatile = [], trusted = [];   // administrator state (requested)
  let compiled = RG.compile([], [], wall()), nextEnd = Infinity;
  let asn = {data: null, meta: null, error: null};
  let mode = {name: 'normal', until: 0};
  const minutes = [];                     // [{t, n}] last 15 one-minute buckets, aggregate only
  const asnCache = new Map();             // ASN rule -> its resolved ranges (rebuilt when the dataset changes)
  const ends = [];                        // HTTP backend: end times (numbers only) of active blocks
  // Effective state: what the enforcement layers actually hold, as last confirmed.
  const effective = {kernel: kernel ? 'not applied yet' : 'not used', web_server_policy: 'not written yet', helper: kernel ? 'not connected' : 'not used'};
  const client = kernel ? (opts.client || EC.createClient({socketPath: c.enforcer_socket, mono,
    onConnect: () => { resync().catch(() => {}); },
    onAdded: (r) => { if (r.added) stat('blocks_issued', r.added); if (r.refused_capacity) stat('block_capacity', r.refused_capacity); },
    onFailure: () => stat('enforcement_failures')})) : null;

  // ---------- aggregate statistics (no addresses) ----------
  function bucket() {
    const t = Math.floor(wall() / 60000);
    if (!minutes.length || minutes[minutes.length - 1].t !== t) { minutes.push({t, n: {}}); while (minutes.length > 15) minutes.shift(); }
    return minutes[minutes.length - 1].n;
  }
  function stat(name, k) { const b = bucket(); b[name] = (b[name] || 0) + (k || 1); }
  function stats() {
    const now = Math.floor(wall() / 60000), sum = {};
    for (const m of minutes) if (now - m.t < 15) for (const [k, v] of Object.entries(m.n)) sum[k] = (sum[k] || 0) + v;
    return sum;
  }

  // ---------- evidence ----------
  function fingerprint(text) {
    const t = mono();
    if (t - keyBorn >= 3600000) { key.fill(0); key = crypto.randomBytes(32); keyBorn = t; seen.clear(); }
    return crypto.createHmac('sha256', key).update(text).digest('base64url').slice(0, 22);
  }
  function factor() { return P.MODES[mode.name] || 1; }
  function isTrusted(a) { return trusted.some((x) => x.lo <= a.n && a.n <= x.hi && x.fam === a.fam); }
  function sweep() {
    const t = mono(), w = wall();
    for (const [fp, e] of seen) if (t - e.last > 600000 || Object.values(e.cats).every((x) => t - x.start > x.window)) seen.delete(fp);
    for (const [addr, b] of blocks) if (b.until <= t) blocks.delete(addr);
    while (ends.length && ends[0] <= t) ends.shift();
    if (mode.name !== 'normal' && mode.until <= t) setMode('normal', 0).catch(() => {});
    if (w >= nextEnd) {   // a timed rule ended: drop it and rebuild (the lookup already ignores it)
      volatile = volatile.filter((r) => r.expires === null || r.expires > w);
      const keep = rules.filter((r) => r.expires === null || r.expires > w);
      if (keep.length !== rules.length) { rules = keep; persist(); }
      saveVolatile();
      applyAdmin().catch(() => {});
    }
  }
  // One abuse event for a source (a completed connection or request). Returns the level if this
  // event led to a block decision.
  function event(src, cat) {
    if (!P.CATEGORIES.includes(cat)) return null;
    const throttled = {'request-flood': 1, 'download-flood': 1, 'upload-flood': 1, 'authorization-flood': 1}[cat];
    stat(cat === 'connection-flood' ? 'connections_rejected' : throttled ? 'requests_throttled' : 'abuse_events');
    if (!c.automatic_blocking) return null;
    const a = N.address(src);
    if (!a) return null;
    if (N.special(N.network(a.text)) || isTrusted(a)) return null;
    if (!kernel) { const b = blocks.get(a.text); if (b && b.until > mono()) return null; }   // blocked traffic is not evidence
    const fp = fingerprint(a.text), t = mono(), th = c.thresholds[cat];
    let e = seen.get(fp);
    if (!e) {
      if (seen.size >= c.maximum_tracked_sources) { stat('evidence_capacity'); return null; }   // bounded: new sources wait; existing blocks stay
      e = {cats: {}, last: t}; seen.set(fp, e);
    }
    e.last = t;
    let w = e.cats[cat];
    if (!w || t - w.start > th.window_seconds * 1000) w = e.cats[cat] = {start: t, n: 0, window: th.window_seconds * 1000};
    w.n++;
    // A decision needs a minimum observation period (unless a full severe count is already in):
    // a short burst alone never blocks. Then the pace over the observed time picks the level.
    const f = factor(), elapsed = t - w.start;
    const severeN = Math.max(3, Math.ceil(th.severe_events * f)), normalN = Math.max(3, Math.ceil(th.events * f));
    let level = 0;
    if (w.n >= severeN) level = th.severe_level;
    else if (w.n >= normalN && elapsed >= P.MIN_OBSERVATION_SECONDS * 1000) level = w.n * th.window_seconds * 1000 / elapsed >= severeN ? th.severe_level : th.level;
    if (!level) return null;
    seen.delete(fp);   // the evidence is used up: a later block needs fresh evidence
    return block(a, level, cat) ? level : null;
  }
  function block(a, level, cat) {
    const seconds = Math.min(c.levels_seconds[level - 1], P.MAX_AUTOMATIC_SECONDS);
    if (kernel) {
      if (!client.add(a, seconds, cat)) { stat('enforcement_backlog'); return false; }
      return true;
    }
    if (blocks.size >= c.maximum_active_automatic_blocks) { stat('block_capacity'); return false; }
    const until = mono() + seconds * 1000;
    blocks.set(a.text, {fam: a.fam, level, until, cat});
    let i = ends.length; ends.push(until); while (i > 0 && ends[i - 1] > until) { ends[i] = ends[i - 1]; i--; } ends[i] = until;
    stat('blocks_issued');
    return true;
  }
  // HTTP-level enforcement: is this source blocked right now? Administrator rules first (compiled
  // lookup, which checks each rule's end time itself), then automatic blocks.
  function check(src) {
    stat('http_checks');
    const a = N.address(src);
    if (!a) return false;
    if (N.special(N.network(a.text)) || isTrusted(a)) return false;
    if (RG.lookup(compiled, a, wall())) { stat('admin_refusals'); return true; }
    const b = blocks.get(a.text);
    if (!b) return false;
    if (b.until <= mono()) { blocks.delete(a.text); return false; }
    stat('automatic_refusals');
    return true;
  }

  // ---------- administrator rules ----------
  function rulesFile() { return path.join(dir, 'rules.json'); }
  function volatileFile() { return path.join(pdir, 'volatile.json'); }
  function writeAtomic(file, body, mode) {
    const tmp = file + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    const fd = fs.openSync(tmp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0), mode);
    try { fs.fchmodSync(fd, mode); fs.writeSync(fd, body); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }   // the exact mode, whatever the umask
    try { fs.renameSync(tmp, file); } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }   // atomic; no .bak, no old copies
  }
  function persist() {
    writeAtomic(rulesFile(), JSON.stringify({v: 1, rules: rules.map((r) => ({type: r.type, value: r.value, expires: r.expires})), trusted: trusted.map((x) => x.text)}) + '\n', 0o600);
  }
  function saveVolatile() {
    try {
      if (!volatile.length) { try { fs.unlinkSync(volatileFile()); } catch (_) {} return; }
      writeAtomic(volatileFile(), JSON.stringify({v: 1, rules: volatile.map((r) => ({type: r.type, value: r.value, expires: r.expires}))}) + '\n', 0o600);
    } catch (_) { stat('policy_write_failures'); }
  }
  function readRules(file, keepTrusted) {
    let doc = {v: 1, rules: [], trusted: []};
    try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw Error(path.basename(file) + ' is unreadable: ' + e.message); }
    const w = wall(), out = [];
    for (const r of doc.rules || []) {
      let v; try { v = normalizeRule(r.type, r.value); } catch (_) { continue; }
      if (r.expires !== null && !(Number.isSafeInteger(r.expires) && r.expires > 0)) continue;
      if (r.expires !== null && r.expires <= w) continue;   // ended while stopped: gone, not restored
      out.push({type: r.type, value: v.value, expires: r.expires});
    }
    if (keepTrusted) { trusted = []; for (const t of doc.trusted || []) { const n = N.network(t); if (n && !N.special(n)) trusted.push(n); } }
    return {out, dropped: (doc.rules || []).length - out.length};
  }
  function loadRules() {
    const p = readRules(rulesFile(), true); rules = p.out; if (p.dropped) persist();
    const v = readRules(volatileFile(), false); volatile = v.out; if (v.dropped) saveVolatile();
  }
  function normalizeRule(type, value) {
    if (!RULE_TYPES.includes(type)) throw Error('Rule type must be ip, network or asn');
    if (type === 'asn') { const n = ASN.asnOf(value); if (!n) throw Error('Not a usable ASN (AS64496 style; reserved and private numbers refused)'); return {value: 'AS' + n, asn: n}; }
    const r = type === 'ip' ? (N.address(value) && N.network(N.address(value).text)) : N.network(value);
    if (!r) throw Error(type === 'ip' ? 'Not an IP address' : 'Not a network in CIDR form with zero host bits (for example 192.0.2.0/24)');
    return {value: r.text, range: r};
  }
  function ruleRanges(r) {
    if (r.type !== 'asn') return [N.network(r.value)];
    if (!asn.data) return [];
    if (!asnCache.has(r.value)) asnCache.set(r.value, ASN.resolve(asn.data, Number(r.value.slice(2))).ranges);
    return asnCache.get(r.value);
  }
  // Compile the rules (requested) into the lookup, the web server's policy files and, with
  // nftables, the kernel sets (effective). Returns what was confirmed.
  async function applyAdmin() {
    const w = wall(), all = [...rules, ...volatile];
    compiled = RG.compile(all.map((r) => ({ranges: ruleRanges(r), expires: r.expires})), trusted, w);
    nextEnd = all.reduce((m, r) => (r.expires !== null && r.expires < m ? r.expires : m), Infinity);
    const els = RG.elements(compiled, w);
    writePolicy(els);
    if (!kernel) return {kernel: 'not used', web_server_policy: effective.web_server_policy};
    try {
      const r = await client.request({op: 'admin-replace', admin: els.map((e) => [e.text, e.timeout]), trusted: trusted.map((t) => t.text)}, 120000);
      effective.kernel = r.applied ? 'applied (' + r.admin_elements + ' elements, ' + r.trusted_elements + ' trusted)' : 'MISMATCH: the kernel holds a different number of elements';
    } catch (e) { effective.kernel = 'NOT APPLIED: ' + e.message; }
    return {kernel: effective.kernel, web_server_policy: effective.web_server_policy};
  }
  // The web server's copy of the administrator rules in force: nginx (geo and map, which ends each
  // timed rule by itself) and Apache (JSON). Only explicit administrator rules, never automatic blocks.
  function writePolicy(els) {
    try {
      fs.mkdirSync(pdir, {recursive: true, mode: 0o750});
      const r = PF.render(els.map((e) => [e.text, e.end]), wall());
      PF.write(pdir, r);
      effective.web_server_policy = 'written (' + r.count + ' elements)';
      effective.generation = r.generation;
    } catch (e) { effective.web_server_policy = 'NOT WRITTEN: ' + (e.code || e.message); stat('policy_write_failures'); }
  }
  // Requested (the rules), generated (the policy files), loaded (what nginx accepted, from the
  // reload unit) and effective (the kernel, the lookup): four separate answers.
  function policyState() {
    const st = PF.loadState(c.policy_state_dir), gen = PF.read(pdir);
    let loaded;
    if (!st) loaded = 'not reported yet (the reload unit has not run since boot)';
    else if (st.status === 'inactive') loaded = 'not used (nginx is not running; Apache reads admin.json itself)';
    else if (st.status === 'failed') loaded = 'FAILED: nginx did not accept generation ' + st.generation + (st.at ? ' at ' + st.at : '') + '; it keeps the previous one, whose timed blocks still end on time';
    else if (st.generation === gen.generation) loaded = 'loaded (generation ' + st.generation + (st.at ? ', ' + st.at : '') + ')';
    else loaded = 'PENDING: nginx holds generation ' + st.generation + ', the current one is ' + gen.generation;
    return {requested: rules.length + volatile.length + ' rule(s)', generated: gen.generation ? 'generation ' + gen.generation + ' (' + gen.ranges.length + ' elements, ' + gen.generated + ')' : 'none', loaded_by_web_server: loaded, kernel: effective.kernel};
  }
  async function resync() {
    effective.helper = 'connected';
    if (mode.name !== 'normal') await client.request({op: 'mode', name: mode.name}).catch(() => {});
    await applyAdmin();
  }
  function ownAddresses() {
    if (opts.ownAddresses) return opts.ownAddresses.map((x) => N.network(x));
    const out = [];
    for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) { const a = N.address(i.address); if (a) out.push(N.network(a.text)); }
    return out;
  }
  async function adminBlock(a) {
    const v = normalizeRule(a.type, a.value);
    const range = v.range;
    if (range) {
      if (N.special(range)) throw Error('Loopback, link-local and unspecified addresses carry local services and are never blocked');
      if (range.len === 0) throw Error('Blocking every address is refused');
      const broad = range.len < (range.fam === 4 ? 8 : 16);
      if (broad && !a.allow_broad) throw Error('That network is broader than a /' + (range.fam === 4 ? 8 : 16) + '; repeat with --allow-broad if you really mean it');
      if (ownAddresses().some((x) => N.overlaps(x, range)) && !a.allow_broad) throw Error('That range includes this server\'s own address; refused (use --allow-broad to override)');
    }
    if (a.type === 'asn' && !asn.data) throw Error('No ASN dataset is installed, so the ASN can\'t be turned into networks; install one first (asn-dataset install)');
    if (a.type === 'asn' && !ruleRanges({type: 'asn', value: v.value}).length) throw Error(v.value + ' originates no prefixes in the installed dataset');
    let expires = null;
    if (a.permanent === true) { if (a.seconds !== undefined) throw Error('Choose --duration or --permanent, not both'); }
    else {
      if (!Number.isSafeInteger(a.seconds) || a.seconds < 60 || a.seconds > MAX_DURATION_S) throw Error('Give --duration (1m to 365d) or, explicitly, --permanent');
      expires = wall() + a.seconds * 1000;
    }
    if (rules.length + volatile.length >= c.maximum_admin_rules) throw Error('Too many administrator rules (' + c.maximum_admin_rules + ')');
    const rec = {type: a.type, value: v.value, expires};
    const persistent = a.permanent === true || a.persist === true;
    // Replace an identical rule rather than stacking copies.
    rules = rules.filter((r) => !(r.type === rec.type && r.value === rec.value));
    volatile = volatile.filter((r) => !(r.type === rec.type && r.value === rec.value));
    (persistent ? rules : volatile).push(rec);
    persist(); saveVolatile();
    const eff = await applyAdmin();
    const span = ruleRanges(rec);
    const applied = kernel ? /^applied/.test(eff.kernel) : /^written/.test(eff.web_server_policy);
    return {applied, effective: eff, rule: describe(rec, persistent), trusted_conflicts: trusted.filter((t) => span.some((x) => N.overlaps(x, t))).map((t) => t.text)};
  }
  // Unblock semantics (docs/ABUSE_PROTECTION.md, "Removing blocks"):
  //   ip       the rule, any automatic block of that address, and its evidence
  //   network  the rule, automatic blocks inside it, and all evidence (evidence is keyed by an
  //            HMAC that can't be matched to a network, so the whole short-lived table is cleared)
  //   asn      the rule only; with clear_automatic also automatic blocks inside its networks and all evidence
  async function adminUnblock(a) {
    const v = normalizeRule(a.type, a.value);
    const before = rules.length + volatile.length;
    const asnRanges = a.type === 'asn' ? ruleRanges({type: 'asn', value: v.value}) : [];
    rules = rules.filter((r) => !(r.type === a.type && r.value === v.value));
    volatile = volatile.filter((r) => !(r.type === a.type && r.value === v.value));
    persist(); saveVolatile();
    const eff = await applyAdmin();
    let automatic = {removed: 0, remaining: 0};
    if (a.type !== 'asn') automatic = await forgetAutomatic([v.range]);
    else if (a.clear_automatic === true && asnRanges.length) automatic = await forgetAutomatic(asnRanges);
    const span = a.type === 'asn' ? asnRanges : [v.range];
    // Is the address or network still blocked by another rule? (The compiled lookup is the effective policy.)
    const still = [...rules, ...volatile].filter((r) => ruleRanges(r).some((x) => span.some((s) => N.overlaps(x, s)))).map((r) => describe(r, rules.includes(r)));
    const removedOk = kernel ? /^applied/.test(eff.kernel) : /^written/.test(eff.web_server_policy);
    return {removed: before - rules.length - volatile.length, automatic_removed: automatic.removed, automatic_remaining: automatic.remaining,
      verified: removedOk && automatic.remaining === 0, effective: eff, still_blocked_by: still};
  }
  // Lift automatic blocks inside these ranges, cancel queued decisions there, and forget evidence.
  async function forgetAutomatic(ranges) {
    const one = ranges.length === 1 && ranges[0].len === N.BITS[ranges[0].fam];
    if (one) seen.delete(fingerprint(N.toText(ranges[0].fam, ranges[0].lo))); else seen.clear();
    let removed = 0, remaining = 0;
    if (kernel) {
      client.cancel(ranges);
      const nets = ranges.flatMap((x) => N.cidrs(x)).map((b) => b.text);
      for (let i = 0; i < nets.length; i += 256) {
        const r = await client.request({op: 'auto-remove', ranges: nets.slice(i, i + 256)});
        removed += r.removed; remaining += r.remaining;
      }
    } else {
      for (const [addr, b] of blocks) { const x = N.network(addr); if (x && ranges.some((r) => N.overlaps(x, r))) { blocks.delete(addr); removed++; } }
    }
    return {removed, remaining};
  }
  function describe(r, persistent) {
    return {type: r.type, value: r.value, origin: 'administrator', expires: r.expires === null ? 'never' : new Date(r.expires).toISOString(), saved: !!persistent};
  }
  async function trust(a, add) {
    const r = N.network(a.value);
    if (!r) throw Error('Not a network in CIDR form (a single address is fine)');
    if (N.special(r)) throw Error('Loopback and local addresses are handled already');
    if (add && r.len < (r.fam === 4 ? 16 : 32)) throw Error('Trusted networks must be narrow (at most a /16 for IPv4, a /32 for IPv6)');
    trusted = trusted.filter((x) => x.text !== r.text);
    if (add) { if (trusted.length >= 256) throw Error('At most 256 trusted networks'); trusted.push(r); }
    persist();
    const eff = await applyAdmin();
    if (add) await forgetAutomatic([r]);
    return {trusted: trusted.map((x) => x.text), effective: eff};
  }
  async function clearAutomatic(a) {
    if (a.value) {
      const r = N.network(a.value);
      if (!r) throw Error('Not a network in CIDR form (a single address is fine)');
      const x = await forgetAutomatic([r]);
      return {cleared: x.removed, remaining: x.remaining, evidence: r.len === N.BITS[r.fam] ? 'that address' : 'all (cleared)'};
    }
    seen.clear(); const n = blocks.size; blocks.clear(); ends.length = 0;
    if (!kernel) return {cleared: n, remaining: 0, evidence: 'all (cleared)'};
    client.cancel();
    const r = await client.request({op: 'auto-flush'});
    return {cleared: r.removed, remaining: r.remaining, evidence: 'all (cleared)'};
  }

  // ---------- kernel ----------
  async function kernelCounts() {
    if (!kernel) return null;
    try { return await client.request({op: 'counts'}); } catch (e) { return {error: e.message}; }
  }
  async function setMode(name, seconds) {
    if (!(name in P.MODES)) throw Error('Mode: normal, elevated or emergency');
    if (name !== 'normal' && !(Number.isSafeInteger(seconds) && seconds >= 60 && seconds <= 86400)) throw Error('Elevated and emergency modes need --duration (1m to 24h); they end by themselves');
    mode = {name, until: name === 'normal' ? 0 : mono() + seconds * 1000};
    let applied = true;
    if (kernel) { try { await client.request({op: 'mode', name}); } catch (_) { applied = false; } }
    return {mode: name, ends_in_seconds: name === 'normal' ? null : seconds, kernel_throttles_updated: kernel ? applied : 'not used'};
  }

  // ---------- ASN data ----------
  function asnDir() { return path.join(dir, 'asn'); }
  function loadAsn() {
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(asnDir(), 'meta.json'), 'utf8'));
      asn = {data: ASN.load(fs.readFileSync(path.join(asnDir(), 'current.dat'))), meta, error: null};
    } catch (e) { asn = {data: null, meta: null, error: e.code === 'ENOENT' ? 'no dataset installed' : 'installed dataset unreadable: ' + e.message}; }
    asnCache.clear();
  }
  async function asnInstall(a) {
    // The administrator tool has placed the file at the one fixed staging name; never another path.
    const incoming = path.join(asnDir(), 'incoming');
    let text;
    try {
      const raw = fs.readFileSync(incoming);
      if (raw.length > ASN.LIMITS.maxBytes) throw Error('Dataset is too large');
      text = raw[0] === 0x1f && raw[1] === 0x8b ? require('zlib').gunzipSync(raw, {maxOutputLength: ASN.LIMITS.maxBytes}).toString('utf8') : raw.toString('utf8');
    } finally { try { fs.unlinkSync(incoming); } catch (_) {} }
    const parsed = ASN.parse(text);
    text = null;
    const info = ASN.validate(parsed, {minEntries: c.asn_min_entries});   // throws: the last usable dataset stays
    const meta = Object.assign(info, {installed_at: new Date(wall()).toISOString(), source_date: /^\d{4}-\d{2}-\d{2}$/.test(a.source_date || '') ? a.source_date : null});
    writeAtomic(path.join(asnDir(), 'current.dat'), ASN.serialize(parsed.data), 0o600);
    writeAtomic(path.join(asnDir(), 'meta.json'), JSON.stringify(meta) + '\n', 0o600);
    asn = {data: parsed.data, meta, error: null}; asnCache.clear();
    await applyAdmin();   // ASN rules now resolve to the new data
    return meta;
  }
  function asnAgeDays() {
    if (!asn.meta) return null;
    const d = Date.parse(asn.meta.source_date || asn.meta.installed_at);
    return Number.isFinite(d) ? (wall() - d) / 86400000 : null;
  }

  // ---------- administrator commands ----------
  async function admin(cmd, a) {
    a = a || {};
    switch (cmd) {
      case 'block': return adminBlock(a);
      case 'unblock': return adminUnblock(a);
      case 'trust': return trust(a, true);
      case 'untrust': return trust(a, false);
      case 'mode': return setMode(String(a.mode || ''), a.seconds);
      case 'clear-automatic': return clearAutomatic(a);
      case 'asn-install': return asnInstall(a);
      case 'asn-preview': {
        const n = ASN.asnOf(a.value); if (!n) throw Error('Not a usable ASN');
        if (!asn.data) throw Error('No ASN dataset is installed');
        return ASN.preview(asn.data, n, trusted, asnAgeDays());
      }
      case 'status': return status();
      case 'stats': return {last_15_minutes: stats(), kernel: await kernelCounts()};
      case 'list': return list(a);
      case 'doctor': return doctor();
      default: throw Error('Unknown command');
    }
  }
  async function list(a) {
    // Explicit operation: shows current blocks only; there is no history to show.
    const out = {administrator: [...rules.map((r) => describe(r, true)), ...volatile.map((r) => describe(r, false))], automatic: [], trusted: trusted.map((x) => x.text)};
    for (const r of out.administrator) if (r.type === 'asn') { const rr = ruleRanges(r); r.resolved = rr.length ? rr.flatMap(N.cidrs).length + ' networks' : 'UNRESOLVED (no dataset entry)'; }
    if (a.automatic !== false) {
      if (kernel) {
        const r = await client.request({op: 'list-auto'});
        for (const e of r.automatic) out.automatic.push({address: e.address, origin: 'automatic', reason: e.reason, expires_in_seconds: e.expires_in_seconds, backend: 'nftables'});
      } else {
        const t = mono();
        for (const [addr, b] of blocks) if (b.until > t) out.automatic.push({address: addr, origin: 'automatic', reason: b.cat, expires_in_seconds: Math.ceil((b.until - t) / 1000), backend: 'http'});
      }
    }
    return out;
  }
  async function status() {
    const k = await kernelCounts();
    const auto = kernel ? (k && k.automatic) || null : {4: [...blocks.values()].filter((b) => b.fam === 4).length, 6: [...blocks.values()].filter((b) => b.fam === 6).length};
    const count = (t) => [...rules, ...volatile].filter((r) => r.type === t).length;
    return {
      automatic_protection: c.automatic_blocking ? 'enabled (verified evidence only)' : 'disabled (administrator blocks only)',
      defense_mode: mode.name.toUpperCase() + (mode.name === 'normal' ? '' : ' (ends in ' + Math.ceil((mode.until - mono()) / 60000) + ' min)'),
      network_firewall_backend: kernel ? (k && k.table_loaded ? 'nftables (scope: ' + (c.scope === 'host' ? 'every port of this host' : 'traffic to this host on ports ' + c.ports.join(', ') + (c.destination_addresses.length ? ' at ' + c.destination_addresses.length + ' listed address(es)' : '')) + ')' : 'nftables: NOT ACTIVE (' + ((k && k.error) || 'table not loaded') + ')') : 'none (HTTP-level enforcement only)',
      enforcement_helper: kernel ? (client.connected() ? 'connected' : 'NOT CONNECTED') : 'not used',
      http_blocklist_enforcement: kernel ? 'not needed (kernel)' : 'enabled (web server asks this service)',
      administrator_rules_in_kernel: effective.kernel, administrator_rules_for_web_server: effective.web_server_policy,
      administrator_policy: policyState(),
      active_automatic_ipv4_blocks: auto ? auto[4] : 'unknown', active_automatic_ipv6_blocks: auto ? auto[6] : 'unknown',
      automatic_block_capacity: c.maximum_active_automatic_blocks + ' (IPv4 and IPv6 together)',
      active_administrative_ip_blocks: count('ip'), active_administrative_network_blocks: count('network'), active_administrative_asn_blocks: count('asn'),
      unresolved_asn_blocks: [...rules, ...volatile].filter((r) => r.type === 'asn' && !ruleRanges(r).length).length,
      trusted_networks: trusted.length,
      asn_dataset: asn.meta ? asn.meta.entries + ' prefixes, ' + Math.floor(asnAgeDays()) + ' days old' + (asnAgeDays() > c.asn_max_age_days ? ' (STALE)' : '') : asn.error,
      tracked_sources: seen.size,
      last_15_minutes: stats(),
      persistent_visitor_logging: 'disabled', external_reputation_lookups: 'disabled'
    };
  }
  async function doctor() {
    const out = [];
    const add = (check, status, note) => out.push({check, status, note: note || ''});
    const s = stats();
    if (kernel) {
      let ins = null;
      try { ins = await client.request({op: 'inspect'}); } catch (e) { add('enforcement helper (the only part with CAP_NET_ADMIN)', 'FAIL', e.message + '; systemctl status privacysafe-locker-enforce'); }
      if (ins) {
        add('enforcement helper (the only part with CAP_NET_ADMIN)', 'PASS', ins.nft_version || '');
        add('Locker nftables table loaded', ins.table_loaded ? 'PASS' : 'FAIL', ins.table_error || '');
        add('only traffic addressed to this host (no forwarded traffic)', ins.local_only ? 'PASS' : 'FAIL');
        if (c.scope === 'host') add('scope', 'WARNING', 'every port of this host (an explicit choice): other services here are affected too');
        else add('scope: Locker ports ' + c.ports.join(', ') + (c.destination_addresses.length ? ' at ' + c.destination_addresses.join(', ') : ' on every local address'), ins.port_scoped ? 'PASS' : 'FAIL',
          c.destination_addresses.length ? '' : 'other services on ports ' + c.ports.join('/') + ' of this host share these limits; list Locker\'s addresses in destination_addresses to narrow it');
        add('every automatic entry has a timeout', ins.automatic_sets_have_timeouts ? 'PASS' : 'FAIL');
        add('no logging rules in the table', ins.logging_rules ? 'FAIL' : 'PASS');
        add('automatic blocks within capacity', ins.automatic_blocks < 0.8 * ins.capacity ? 'PASS' : 'WARNING', ins.automatic_blocks + ' of ' + ins.capacity);
        add('administrator rules in the kernel', /^applied/.test(effective.kernel) ? 'PASS' : 'FAIL', effective.kernel);
        add('SYN cookies (protection against forged connection floods)', ins.syncookies === '1' || ins.syncookies === '2' ? 'PASS' : ins.syncookies === null ? 'NOT APPLICABLE' : 'WARNING', ins.syncookies === '0' ? 'net.ipv4.tcp_syncookies is 0; set it to 1' : '');
        if (ins.conntrack.count !== null && ins.conntrack.max) add('connection tracking table', ins.conntrack.count < 0.8 * ins.conntrack.max ? 'PASS' : 'WARNING', ins.conntrack.count + ' of ' + ins.conntrack.max);
        add('firewall input staged in memory only (tmpfs)', ins.staging_memory_backed ? 'PASS' : 'FAIL');
      }
      add('enforcement queue', (s.enforcement_backlog || s.enforcement_failures) ? 'WARNING' : 'PASS', (s.enforcement_backlog || 0) + ' dropped, ' + (s.enforcement_failures || 0) + ' failed batches in 15 min');
    } else {
      add('HTTP-level enforcement (no kernel firewall)', s.http_checks ? 'PASS' : 'WARNING', s.http_checks ? s.http_checks + ' checks from the web server in 15 min' : 'no checks from the web server in 15 minutes (fine on an idle site; verify-install.sh sends one)');
    }
    add('administrator rules for the web server (kept if this service stops)', /^written/.test(effective.web_server_policy) ? 'PASS' : 'FAIL', effective.web_server_policy);
    const ps = policyState();
    add('nginx loaded the current administrator policy', /^loaded/.test(ps.loaded_by_web_server) ? 'PASS' : /^not used/.test(ps.loaded_by_web_server) ? 'NOT APPLICABLE' : /^FAILED/.test(ps.loaded_by_web_server) ? 'FAIL' : 'WARNING', ps.loaded_by_web_server);
    add('timed administrator blocks end without this service', fs.existsSync(path.join(pdir, 'admin.map')) ? 'PASS' : 'FAIL', 'nginx compares each end time with its own clock; the kernel entries carry their own timeouts; Apache checks the end time at lookup');
    add('automatic blocking', c.automatic_blocking ? 'PASS' : 'NOT CONFIGURED', c.automatic_blocking ? 'verified evidence only' : 'off: administrator blocks only');
    const asnRules = [...rules, ...volatile].filter((r) => r.type === 'asn');
    if (!asn.meta) add('ASN dataset', asnRules.length ? 'FAIL' : 'NOT APPLICABLE', asnRules.length ? asn.error : 'not installed (needed only for ASN blocks)');
    else add('ASN dataset', asnAgeDays() <= c.asn_max_age_days ? 'PASS' : 'WARNING', asn.meta.entries + ' prefixes, ' + Math.floor(asnAgeDays()) + ' days old' + (asnAgeDays() > c.asn_max_age_days ? ' (older than ' + c.asn_max_age_days + ' days)' : ''));
    const unresolved = asnRules.filter((r) => !ruleRanges(r).length);
    add('every ASN block resolves to networks', !asnRules.length ? 'NOT APPLICABLE' : unresolved.length ? 'FAIL' : 'PASS', unresolved.length ? unresolved.map((r) => r.value).join(', ') + ' NOT ENFORCED' : '');
    add('evidence table within bounds', seen.size < 0.8 * c.maximum_tracked_sources ? 'PASS' : 'WARNING', seen.size + ' of ' + c.maximum_tracked_sources);
    try { const st = fs.statSync(dir); add('state folder private (0700)', (st.mode & 0o077) === 0 ? 'PASS' : 'FAIL'); } catch (e) { add('state folder', 'FAIL', e.code); }
    try { const st = fs.statSync(rulesFile()); add('rules file private (0600)', (st.mode & 0o077) === 0 ? 'PASS' : 'FAIL'); } catch (e) { add('rules file', e.code === 'ENOENT' ? 'NOT APPLICABLE' : 'FAIL', e.code === 'ENOENT' ? 'no saved rules' : e.code); }
    try { add('policy folder memory-backed (tmpfs)', MEMORY_FS.has(fs.statfsSync(pdir).type) ? 'PASS' : 'WARNING', pdir); } catch (e) { add('policy folder', 'FAIL', e.code); }
    let caps = null; try { caps = /^CapEff:\s*([0-9a-f]+)/m.exec(fs.readFileSync('/proc/self/status', 'utf8'))[1]; } catch (_) {}
    add('this service runs without root and without capabilities', (typeof process.getuid !== 'function' || process.getuid() !== 0) && (caps === null || /^0+$/.test(caps)) ? 'PASS' : 'FAIL', caps === null ? '' : 'CapEff ' + caps);
    return {checks: out, all_ok: !out.some((x) => x.status === 'FAIL'), warnings: out.filter((x) => x.status === 'WARNING').length};
  }

  // Aggregate events from the Locker services (no source): counted, nothing else.
  const AGG = {'admission-refused': 'uploads_refused', 'capacity': 'capacity_events', 'upload-suspended': 'uploads_suspended', 'global-limit': 'global_limit_refusals'};
  function aggregate(name) { if (AGG[name]) stat(AGG[name]); }
  return {event, check, admin, sweep, aggregate, applyAdmin, loadRules, loadAsn, mode: () => ({mode: mode.name, factor: factor()}),
    close: () => { if (client) client.close(); },
    _seen: seen, _blocks: blocks, _compiled: () => compiled, _rules: () => ({rules, volatile, trusted}), _client: client};
}

// ---------- sockets ----------
function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let n = 0; const parts = [];
    req.on('data', (d) => { n += d.length; if (n > max) { reject(Error('too large')); req.destroy(); } else parts.push(d); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}
// events.sock: nginx (refusals), the Locker services (events, mode) and, without nftables, the
// web server's per-request check. Small, bounded requests; answers at once. No event waits for
// the firewall: decisions are queued (bounded) and applied in batches.
function eventsServer(g) {
  const s = http.createServer({maxHeaderSize: 4096}, async (req, res) => {
    const peer = String(req.headers['x-locker-peer'] || '');
    try {
      let m;
      if (req.method === 'POST' && (m = /^\/nginx\/([a-z-]{1,32})$/.exec(req.url))) {
        // nginx has refused this request for a limit; it reports the TCP peer it saw. Answer the
        // refusal nginx sends on (429), whether or not this event leads to a block.
        g.event(peer, m[1]);
        res.writeHead(429, {'Retry-After': '5', 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8'});
        return res.end('Too many requests. Please try again in a moment.\n');
      }
      if (req.method === 'POST' && req.url === '/event') {
        const body = JSON.parse(await readBody(req, 512) || '{}');
        if (body.src) g.event(String(body.src), String(body.category || ''));
        else if (/^[a-z-]{1,32}$/.test(String(body.aggregate || ''))) g.aggregate(String(body.aggregate));
        res.writeHead(204); return res.end();
      }
      if (req.method === 'GET' && req.url === '/check') { res.writeHead(g.check(peer) ? 403 : 204, {'Cache-Control': 'no-store'}); return res.end(); }
      if (req.method === 'GET' && req.url === '/mode') { res.writeHead(200, {'Content-Type': 'application/json'}); return res.end(JSON.stringify(g.mode())); }
      res.writeHead(404); res.end();
    } catch (_) { if (!res.headersSent) res.writeHead(400); res.end(); }
  });
  s.headersTimeout = 2000; s.requestTimeout = 3000; s.keepAliveTimeout = 5000; s.maxConnections = 1024; s.maxRequestsPerSocket = 0;
  return s;
}
// admin.sock: one JSON command per connection, as the Locker admin socket does.
function adminServer(g) {
  return net.createServer((conn) => {
    let buf = '';
    conn.setTimeout(180000, () => conn.destroy());
    conn.on('data', async (d) => {
      buf += d; if (buf.length > 65536) return conn.destroy();
      const nl = buf.indexOf('\n'); if (nl < 0) return;
      conn.pause();
      let out;
      try { const req = JSON.parse(buf.slice(0, nl)); out = {ok: true, result: await g.admin(String(req.cmd || ''), req.args || {})}; }
      catch (e) { out = {ok: false, error: String(e && e.message || 'Failed').slice(0, 300)}; }
      conn.end(JSON.stringify(out) + '\n');
    });
    conn.on('error', () => {});
  });
}
function listenUnix(server, file, mode) {
  try { fs.unlinkSync(file); } catch (_) {}
  const old = process.umask(0o177);
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(file, () => { try { fs.chmodSync(file, mode); } catch (_) {} process.umask(old); resolve(); });
  });
}

async function main(confPath) {
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(confPath || '/etc/privacysafe-locker/abuse.conf', 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') { process.stderr.write('abuse.conf: ' + e.message + '\n'); process.exit(2); } }
  const config = P.settings(raw);
  fs.mkdirSync(path.join(config.state_dir, 'asn'), {recursive: true, mode: 0o700});
  fs.chmodSync(config.state_dir, 0o700); fs.chmodSync(path.join(config.state_dir, 'asn'), 0o700);
  fs.mkdirSync(path.dirname(config.events_socket), {recursive: true, mode: 0o750});
  if (path.dirname(config.admin_socket) !== path.dirname(config.events_socket)) {
    fs.mkdirSync(path.dirname(config.admin_socket), {recursive: true, mode: 0o700});
    fs.chmodSync(path.dirname(config.admin_socket), 0o700);
  }
  const g = createGuard({config});
  g.loadRules(); g.loadAsn();
  await g.applyAdmin();
  const ev = eventsServer(g), ad = adminServer(g);
  await listenUnix(ev, config.events_socket, 0o660);
  await listenUnix(ad, config.admin_socket, 0o600);
  setInterval(() => { try { g.sweep(); } catch (_) {} }, 10000).unref();
  process.stdout.write('privacysafe-locker-guard ready\n');
}
module.exports = {createGuard, eventsServer, adminServer, main};
if (require.main === module) main(process.argv[2]).catch((e) => { process.stderr.write('guard: ' + (e && e.message) + '\n'); process.exit(1); });
