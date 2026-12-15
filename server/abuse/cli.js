#!/usr/bin/env node
/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Abuse protection commands of privacysafe-locker-admin (docs/ABUSE_PROTECTION.md). They talk to
 * the guard over its owner-only admin socket; the installed command runs them as locker-guard.
 * Addresses can be given on the command line, or (better: nothing in shell history, process
 * lists or sudo logs) typed at a prompt that doesn't show them, or piped on standard input.
 * Nothing is logged here, and this tool keeps no history. */
'use strict';
const fs = require('fs'), net = require('net'), path = require('path');
const N = require('./net-addr');
const COMMANDS = new Set(['abuse-status', 'abuse-stats', 'abuse-list', 'abuse-doctor', 'block-ip', 'unblock-ip', 'block-network', 'unblock-network',
  'block-asn', 'unblock-asn', 'trust-network', 'untrust-network', 'defense-mode', 'clear-automatic', 'asn-dataset']);
const HELP = `
  abuse protection (the local guard; nothing logged, automatic blocks never saved)
    abuse-status             Backends, mode, counts of active blocks (no addresses)
    abuse-stats              Aggregate counts for the last 15 minutes
    abuse-list [--administrator]   Active blocks, with origin, reason and time left (explicit: shows addresses)
    abuse-doctor             Checks, each PASS, WARNING, FAIL, NOT CONFIGURED or NOT APPLICABLE
    block-ip [ADDR] (--duration 1h | --permanent) [--persist]
    unblock-ip [ADDR]        The rule, any automatic block of that address, and its evidence
    block-network [CIDR] (--duration 24h | --permanent) [--persist] [--allow-broad]
    unblock-network [CIDR]   The rule, automatic blocks inside it, and all evidence
    block-asn ASN (--duration 24h | --permanent) [--persist] [--yes]   Shows a preview first
    unblock-asn ASN [--clear-automatic]   The rule only; with the option also automatic blocks
                             inside its networks, and all evidence
    trust-network [CIDR] / untrust-network [CIDR]   Never blocked (narrow networks only)
    defense-mode normal | elevated --duration 1h | emergency --duration 30m
    clear-automatic [CIDR]   Lift automatic blocks (all, or inside CIDR) and clear evidence
    asn-dataset install [FILE] [--source-date YYYY-MM-DD]   (or pipe the file: < FILE)
    asn-dataset update       Fetch from asn_update_url in abuse.conf (off unless set; HTTPS, no redirects)
    asn-dataset preview ASN
    Without ADDR or CIDR you are asked for it, and it is not shown (stays out of shell history).
    Timed rules are kept in memory (they survive a guard restart, not a reboot) unless --persist;
    --permanent rules are always saved. Commands exit with status 1 when a change could not be
    confirmed in every enforcement layer.
`;
function die(m) { process.stderr.write('ERROR: ' + m + '\n'); process.exit(1); }
function conf() {
  let c = {};
  try { c = JSON.parse(fs.readFileSync(process.env.LOCKER_GUARD_CONF || '/etc/privacysafe-locker/abuse.conf', 'utf8')); } catch (_) {}
  return require('./policy').settings(c);
}
function call(cfg, cmd, args) {
  return new Promise((resolve, reject) => {
    const s = net.connect(cfg.admin_socket);
    let buf = '';
    s.on('connect', () => s.write(JSON.stringify({cmd, args}) + '\n'));
    s.on('data', (d) => { buf += d; });
    s.on('end', () => { try { const r = JSON.parse(buf); r.ok ? resolve(r.result) : reject(Error(r.error)); } catch (_) { reject(Error('No answer from the guard')); } });
    s.on('error', (e) => reject(Error(e.code === 'ENOENT' || e.code === 'ECONNREFUSED' ? 'The guard is not running (systemctl status privacysafe-locker-guard)' : e.code === 'EACCES' ? 'Permission denied: run with sudo' : e.message)));
  });
}
function hidden(q) {
  return new Promise((res) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
      let b = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', (d) => { if (b.length < 4096) b += d; }); process.stdin.on('end', () => res(b.split('\n')[0].trim())); return;
    }
    process.stderr.write(q); let v = ''; const inp = process.stdin; inp.setEncoding('utf8'); inp.setRawMode(true); inp.resume();
    const on = (chunk) => { for (const ch of chunk) {
      if (ch === '\r' || ch === '\n') { inp.setRawMode(false); inp.pause(); inp.removeListener('data', on); process.stderr.write('\n'); return res(v.trim()); }
      if (ch === '\u0003') { inp.setRawMode(false); process.stderr.write('\n'); process.exit(130); }
      if (ch === '\u007f' || ch === '\b') { v = v.slice(0, -1); continue; }
      if (ch >= ' ') v += ch; } };
    inp.on('data', on);
  });
}
function duration(t) {
  const m = /^([1-9][0-9]{0,5})([mhd])$/.exec(String(t || ''));
  if (!m) die('--duration takes a value like 30m, 6h or 7d');
  return Number(m[1]) * {m: 60, h: 3600, d: 86400}[m[2]];
}
// Requested versus effective: say what each enforcement layer confirmed; exit 1 if not applied.
function effective(res) {
  const e = res.effective || {};
  process.stdout.write('  kernel firewall: ' + e.kernel + '\n  web server copy: ' + e.web_server_policy + '\n');
  if (!res.applied) { process.stdout.write('NOT APPLIED everywhere: the rule is recorded but not confirmed in force. Run abuse-doctor.\n'); process.exitCode = 1; }
}
function sshClient() { const c = String(process.env.SSH_CLIENT || '').split(' ')[0]; return N.address(c); }
function print(x, json) {
  if (json) return process.stdout.write(JSON.stringify(x, null, 1) + '\n');
  const line = (k, v) => process.stdout.write(('  ' + k.replace(/_/g, ' ') + ':').padEnd(42) + (typeof v === 'object' ? JSON.stringify(v) : String(v)) + '\n');
  if (Array.isArray(x)) return x.forEach((y) => process.stdout.write('  ' + Object.values(y).join('  ') + '\n'));
  for (const [k, v] of Object.entries(x)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && k === 'administrator_policy') {
      process.stdout.write('  administrator policy:\n');
      for (const [k2, v2] of Object.entries(v)) line('  ' + k2, v2);
    } else line(k, v);
  }
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || !COMMANDS.has(cmd)) { process.stdout.write(HELP); return; }
  const flag = (n) => { const k = rest.indexOf('--' + n); return k >= 0 ? rest[k + 1] : undefined; };
  const has = (n) => rest.includes('--' + n);
  const VALUE = new Set(['--duration', '--source-date']), pos = [];
  for (let i = 0; i < rest.length; i++) { if (VALUE.has(rest[i])) { i++; continue; } if (!rest[i].startsWith('--')) pos.push(rest[i]); }
  const json = has('json');
  const cfg = conf();
  const target = async (kind) => pos[0] || await hidden(kind + ' (not shown): ');
  const timing = () => {
    if (has('permanent') && flag('duration')) die('Choose --duration or --permanent, not both');
    if (!has('permanent') && !flag('duration')) die('Give --duration (for example 1h) or, explicitly, --permanent');
    return has('permanent') ? {permanent: true} : {seconds: duration(flag('duration')), persist: has('persist')};
  };
  switch (cmd) {
    case 'abuse-status': return print(await call(cfg, 'status', {}), json);
    case 'abuse-stats': { const r = await call(cfg, 'stats', {}); if (json) return print(r, true); print(r.last_15_minutes, json); if (r.kernel) { process.stdout.write('  kernel counters since the rules were loaded (packets):\n'); print(r.kernel.counters || {}, json); } return; }
    case 'abuse-doctor': {
      const r = await call(cfg, 'doctor', {});
      if (json) { print(r, true); if (!r.all_ok) process.exitCode = 1; return; }
      for (const c of r.checks) process.stdout.write('  ' + c.status.padEnd(15) + c.check + (c.note ? ': ' + c.note : '') + '\n');
      process.stdout.write(r.all_ok ? (r.warnings ? '\nNo failures; ' + r.warnings + ' warning(s) above.\n' : '\nAll checks passed.\n') : '\nSome checks FAILED (see above).\n');
      if (!r.all_ok) process.exitCode = 1; return;
    }
    case 'abuse-list': {
      const r = await call(cfg, 'list', {automatic: !has('administrator')});
      if (json) return print(r, true);
      process.stdout.write('Administrator rules (' + r.administrator.length + '):\n'); r.administrator.forEach((x) => process.stdout.write('  ' + [x.type, x.value, 'expires ' + x.expires, x.saved ? 'saved' : 'until restart', x.resolved || ''].join('  ') + '\n'));
      process.stdout.write('Trusted networks (' + r.trusted.length + '): ' + r.trusted.join(', ') + '\n');
      if (!has('administrator')) { process.stdout.write('Automatic blocks (' + r.automatic.length + '):\n'); r.automatic.forEach((x) => process.stdout.write('  ' + [x.address, x.reason, x.expires_in_seconds + ' s left', x.backend].join('  ') + '\n')); }
      return;
    }
    case 'block-ip': case 'block-network': {
      const type = cmd === 'block-ip' ? 'ip' : 'network', value = await target(type === 'ip' ? 'Address' : 'Network (CIDR)');
      const t = timing(), me = sshClient(), r = N.network(type === 'ip' ? value : value, true);
      if (me && r && N.contains(r, N.network(me.text)) && !has('force')) die('That includes the address of this SSH session; add --force if you mean it, or trust-network it first');
      const res = await call(cfg, 'block', Object.assign({type, value, allow_broad: has('allow-broad')}, t));
      process.stdout.write('Rule recorded: ' + (pos[0] ? res.rule.value : '(the address you entered)') + ', expires ' + res.rule.expires + (res.rule.saved ? ', saved' : ', in memory until reboot') + '\n');
      effective(res);
      if (res.trusted_conflicts.length) process.stdout.write('Note: it overlaps trusted networks, which stay unblocked: ' + res.trusted_conflicts.join(', ') + '\n');
      return;
    }
    case 'unblock-ip': case 'unblock-network': case 'unblock-asn': {
      const type = cmd === 'unblock-ip' ? 'ip' : cmd === 'unblock-network' ? 'network' : 'asn';
      const value = type === 'asn' ? (pos[0] || die('Give the ASN, for example AS64496')) : await target(type === 'ip' ? 'Address' : 'Network (CIDR)');
      const r = await call(cfg, 'unblock', {type, value, clear_automatic: has('clear-automatic')});
      process.stdout.write('Removed ' + r.removed + ' rule(s)' + (type === 'asn' && !has('clear-automatic') ? '' : ' and ' + r.automatic_removed + ' automatic block(s)') + '. Nothing about it is kept.\n');
      if (!r.verified) { process.stdout.write('NOT CONFIRMED: ' + (r.automatic_remaining ? r.automatic_remaining + ' automatic block(s) still present; ' : '') + 'kernel: ' + r.effective.kernel + '; web server: ' + r.effective.web_server_policy + '\n'); process.exitCode = 1; }
      else process.stdout.write('Confirmed removed from every enforcement layer.\n');
      if (r.still_blocked_by.length) process.stdout.write('Still blocked by broader rules (remove those to unblock): ' + r.still_blocked_by.map((x) => x.type + ' ' + x.value).join(', ') + '\n');
      return;
    }
    case 'block-asn': {
      const value = pos[0] || die('Give the ASN, for example AS64496');
      const t = timing();
      const pv = await call(cfg, 'asn-preview', {value});
      process.stdout.write('Preview of ' + pv.asn + ': ' + pv.ipv4_prefixes + ' IPv4 prefixes (' + pv.ipv4_addresses + ' addresses), ' + pv.ipv6_prefixes + ' IPv6 prefixes; ' +
        pv.excluded_more_specific + ' more-specific routes of other networks left out; ' + pv.multi_origin_prefixes + ' prefixes shared with other origins; dataset ' + pv.dataset_age_days + ' days old.\n');
      if (pv.trusted_conflicts.length) process.stdout.write('Overlaps trusted networks (they stay unblocked): ' + pv.trusted_conflicts.join(', ') + '\n');
      if (!has('yes')) {
        if (!process.stdin.isTTY) die('Add --yes to apply without a prompt');
        const a = await new Promise((r) => { const rl = require('readline').createInterface({input: process.stdin, output: process.stderr}); rl.question('Apply this block? Type yes: ', (x) => { rl.close(); r(x.trim()); }); });
        if (a.toLowerCase() !== 'yes') die('Not applied');
      }
      const res = await call(cfg, 'block', Object.assign({type: 'asn', value}, t));
      process.stdout.write('Rule recorded: ' + res.rule.value + ', expires ' + res.rule.expires + (res.rule.saved ? ', saved' : ', in memory until reboot') + '\n');
      effective(res);
      return;
    }
    case 'trust-network': case 'untrust-network': {
      const value = await target('Network (CIDR)');
      const r = await call(cfg, cmd === 'trust-network' ? 'trust' : 'untrust', {value});
      process.stdout.write('Trusted networks: ' + r.trusted.length + '\n'); effective({applied: /^(applied|not used)/.test(r.effective.kernel) && /^written/.test(r.effective.web_server_policy), effective: r.effective}); return;
    }
    case 'defense-mode': {
      const mode = pos[0] || die('normal, elevated or emergency');
      const r = await call(cfg, 'mode', {mode, seconds: mode === 'normal' ? undefined : duration(flag('duration') || die('Give --duration (for example 30m); the mode ends by itself'))});
      process.stdout.write('Defense mode: ' + r.mode.toUpperCase() + (r.ends_in_seconds ? ' for ' + Math.round(r.ends_in_seconds / 60) + ' min, then NORMAL' : '') + '\n'); return;
    }
    case 'clear-automatic': {
      const r = await call(cfg, 'clear-automatic', pos[0] ? {value: pos[0]} : {});
      process.stdout.write('Lifted ' + r.cleared + ' automatic block(s)' + (pos[0] ? ' inside ' + pos[0] : '') + '; evidence cleared: ' + r.evidence + '.\n');
      if (r.remaining) { process.stdout.write('NOT CONFIRMED: ' + r.remaining + ' automatic block(s) still present.\n'); process.exitCode = 1; }
      return;
    }
    case 'asn-dataset': {
      const sub = pos[0];
      if (sub === 'preview') return print(await call(cfg, 'asn-preview', {value: pos[1] || die('Give the ASN')}), json);
      if (sub === 'update') {
        // A plain download of public routing data, independent of any visitor; validated by the
        // guard exactly like a file installed by hand (the last usable dataset stays otherwise).
        if (!cfg.asn_update_url) die('No asn_update_url in abuse.conf: updates are off. Install a file instead.');
        const limit = require('./asn').LIMITS.maxBytes;
        const data = await new Promise((resolve, reject) => {
          const req = require('https').get(cfg.asn_update_url, {timeout: 60000, headers: {'User-Agent': 'PrivacySafe-Locker-ASN-update'}}, (res) => {
            if (res.statusCode !== 200) { res.resume(); return reject(Error('The update server answered ' + res.statusCode + ' (redirects are not followed)')); }
            const parts = []; let n = 0;
            res.on('data', (d) => { n += d.length; if (n > limit) { req.destroy(); reject(Error('The download is larger than the limit')); } else parts.push(d); });
            res.on('end', () => resolve(Buffer.concat(parts))); res.on('error', reject);
          });
          req.on('timeout', () => req.destroy(Error('The download timed out'))); req.on('error', reject);
        });
        fs.writeFileSync(path.join(cfg.state_dir, 'asn', 'incoming'), data, {mode: 0o600});
        const r = await call(cfg, 'asn-install', {source_date: new Date().toISOString().slice(0, 10)});
        process.stdout.write('ASN dataset updated: ' + r.entries + ' prefixes (' + r.ipv4 + ' IPv4, ' + r.ipv6 + ' IPv6).\n');
        return;
      }
      if (sub !== 'install') die('asn-dataset install [FILE] | asn-dataset update | asn-dataset preview ASN');
      // The guard reads one fixed staging name only; copy the file there (this runs as locker-guard).
      const file = pos[1];
      const dest = path.join(cfg.state_dir, 'asn', 'incoming');
      const limit = require('./asn').LIMITS.maxBytes;
      let data;
      try { data = file ? fs.readFileSync(file) : fs.readFileSync(0); }
      catch (e) { die(e.code === 'EACCES' ? 'Can\'t read ' + file + ' as locker-guard: pipe it instead (privacysafe-locker-admin asn-dataset install < ' + file + ')' : e.message); }
      if (data.length > limit) die('The file is larger than ' + Math.round(limit / 1048576) + ' MB');
      fs.writeFileSync(dest, data, {mode: 0o600});
      const r = await call(cfg, 'asn-install', {source_date: flag('source-date')});
      process.stdout.write('ASN dataset installed: ' + r.entries + ' prefixes (' + r.ipv4 + ' IPv4, ' + r.ipv6 + ' IPv6), format ' + r.format + '. ASN blocks now use it.\n');
      return;
    }
  }
}
module.exports = {COMMANDS, HELP, main};
if (require.main === module) main(process.argv.slice(2)).catch((e) => die(e.message));
