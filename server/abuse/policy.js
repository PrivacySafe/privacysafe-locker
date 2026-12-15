/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Abuse protection policy: the guard's configuration (/etc/privacysafe-locker/abuse.conf), its
 * defaults and validation. There is deliberately no setting to keep automatic blocks, expired
 * addresses or visitor logs: forgetting is not optional. */
'use strict';
// Fixed reason categories; nothing else is ever recorded about a block.
const CATEGORIES = ['request-flood', 'connection-flood', 'upload-flood', 'download-flood', 'protocol-abuse',
  'resource-exhaustion', 'authorization-flood', 'slow-connection-abuse'];
// Automatic block levels, in seconds: 5 min, 15 min, 1 h, 6 h and 24 h. The strength of fresh,
// verified evidence within one window picks the level (see THRESHOLDS); traffic from a source while
// it is blocked is never evidence (ordinary retries and forged packets look alike there), so a
// block is never extended or raised, and when it ends nothing about it remains. With the default
// thresholds the longest automatic block is 1 hour; no setting allows more than 24 hours.
const LEVELS = [300, 900, 3600, 21600, 86400];
const MAX_AUTOMATIC_SECONDS = 86400;
// Evidence must span at least this long before it can lead to a block (a full severe count excepted).
const MIN_OBSERVATION_SECONDS = 10;
// Evidence needed within a short window, per category: events from the web server or the
// application for one source, about completed connections (the TCP handshake proves the peer can
// receive replies, so the address is not forged). Thresholds are far above anything one person or a shared address
// produces; the severe count jumps straight to a longer level.
const THRESHOLDS = {
  'request-flood':        {window_seconds: 60, events: 120, level: 1, severe_events: 1200, severe_level: 3},
  'connection-flood':     {window_seconds: 60, events: 60,  level: 1, severe_events: 600,  severe_level: 3},
  'download-flood':       {window_seconds: 60, events: 120, level: 1, severe_events: 1200, severe_level: 3},
  'upload-flood':         {window_seconds: 60, events: 30,  level: 2, severe_events: 300,  severe_level: 3},
  'authorization-flood':  {window_seconds: 60, events: 60,  level: 2, severe_events: 600,  severe_level: 3},
  'protocol-abuse':       {window_seconds: 60, events: 60,  level: 1, severe_events: 600,  severe_level: 2},
  'resource-exhaustion':  {window_seconds: 60, events: 10,  level: 2, severe_events: 100,  severe_level: 3},
  'slow-connection-abuse':{window_seconds: 60, events: 30,  level: 1, severe_events: 300,  severe_level: 2}
};
const MODES = {normal: 1, elevated: 0.5, emergency: 0.25};   // evidence needed, as a share of the normal thresholds
const DEFAULTS = {
  backend: 'nftables',                 // or 'http' (no kernel firewall: Docker, shared hosts)
  // nftables only. 'locker': only traffic addressed to this host (never forwarded traffic), to
  // these ports and, if listed, these destination addresses. 'host': every port of this host
  // (an explicit advanced choice, never a default).
  scope: 'locker',
  ports: [80, 443],
  destination_addresses: [],
  automatic_blocking: true,
  automatic_network_blocking: false,   // fixed off: not implemented (prefix-wide automatic blocks)
  automatic_asn_blocking: false,       // fixed off: not implemented (ASN-wide automatic blocks)
  levels_seconds: LEVELS,
  // Kernel throttles (nftables only). They drop excess new connections at once and block no one:
  // a new connection's source address is not yet verified, so it is never grounds for a block.
  kernel: {new_connections_per_second: 30, burst: 90, max_connections_per_address: 256,
           // Service-wide (no source involved): new connections to Locker's ports from everyone together. 0 = off.
           global_new_connections_per_second: 2000, global_burst: 4000},
  thresholds: THRESHOLDS,
  maximum_active_automatic_blocks: 65536,   // service-wide, IPv4 and IPv6 together
  maximum_tracked_sources: 65536,
  maximum_admin_rules: 10000,
  events_socket: '/run/privacysafe-locker-guard/events.sock',
  // The events folder holds the events socket only (a container may mount it); the administrator
  // socket has a private folder of its own (0700).
  admin_socket: '/run/privacysafe-locker-guard-admin/admin.sock',
  state_dir: '/var/lib/privacysafe-locker-guard',
  // Memory-backed (tmpfs, created at boot): the administrator's current rules compiled for the web
  // server (nginx geo file, a JSON copy for Apache) and timed rules not saved to disk.
  policy_dir: '/run/privacysafe-locker-guard-policy',
  // Written by the web server's reload unit (root-owned): which generation of the policy nginx
  // accepted, or failed to load. Read only, for abuse-status and abuse-doctor.
  policy_state_dir: '/run/privacysafe-locker-policy-state',
  enforcer_socket: '/run/privacysafe-locker-enforce/enforce.sock',
  asn_max_age_days: 30,
  asn_min_entries: 1000,
  asn_update_url: ''
};
const KEYS = new Set(Object.keys(DEFAULTS));
// Settings of earlier releases that no longer do anything (blocked traffic no longer escalates).
const RETIRED_KERNEL = new Set(['escalate_per_second', 'escalate_burst']);
function int(v, lo, hi, name) { if (!Number.isSafeInteger(v) || v < lo || v > hi) throw Error('abuse.conf: ' + name + ' must be a whole number from ' + lo + ' to ' + hi); return v; }

function settings(input) {
  const u = input === undefined ? {} : input;
  if (!u || typeof u !== 'object' || Array.isArray(u)) throw Error('abuse.conf must be a JSON object');
  for (const k of Object.keys(u)) if (!KEYS.has(k)) throw Error('abuse.conf: unknown setting ' + k);
  const c = JSON.parse(JSON.stringify(DEFAULTS));
  for (const k of Object.keys(u)) {
    if (k === 'kernel' || k === 'thresholds') continue;
    c[k] = u[k];
  }
  if (!['nftables', 'http'].includes(c.backend)) throw Error('abuse.conf: backend must be "nftables" or "http"');
  if (c.scope === 'locker-ports') c.scope = 'locker';   // the name used before 14h
  if (!['locker', 'host'].includes(c.scope)) throw Error('abuse.conf: scope must be "locker" or "host"');
  if (!Array.isArray(c.ports) || !c.ports.length || c.ports.length > 16) throw Error('abuse.conf: ports must list 1 to 16 ports');
  c.ports.forEach((p) => int(p, 1, 65535, 'ports'));
  if (!Array.isArray(c.destination_addresses) || c.destination_addresses.length > 64) throw Error('abuse.conf: destination_addresses must list at most 64 addresses');
  const N = require('./net-addr');
  c.destination_addresses = c.destination_addresses.map((x) => { const a = N.address(x); if (!a || N.special(N.network(a.text))) throw Error('abuse.conf: destination_addresses: ' + String(x).slice(0, 60) + ' is not a usable address of this server'); return a.text; });
  if (typeof c.automatic_blocking !== 'boolean') throw Error('abuse.conf: automatic_blocking must be true or false');
  if (c.automatic_network_blocking !== false || c.automatic_asn_blocking !== false)
    throw Error('abuse.conf: automatic network and ASN blocking are not available; block networks and ASNs explicitly');
  if (!Array.isArray(c.levels_seconds) || c.levels_seconds.length !== 5) throw Error('abuse.conf: levels_seconds must list 5 durations');
  c.levels_seconds.forEach((s, i) => { int(s, 60, MAX_AUTOMATIC_SECONDS, 'levels_seconds'); if (i && s < c.levels_seconds[i - 1]) throw Error('abuse.conf: levels_seconds must not decrease'); });
  const k = Object.assign({}, DEFAULTS.kernel);
  for (const [key, v] of Object.entries(u.kernel || {})) {
    if (RETIRED_KERNEL.has(key)) continue;
    if (!(key in DEFAULTS.kernel)) throw Error('abuse.conf: unknown kernel setting ' + key);
    k[key] = v;
  }
  int(k.new_connections_per_second, 2, 100000, 'kernel.new_connections_per_second'); int(k.burst, 1, 1000000, 'kernel.burst');
  int(k.max_connections_per_address, 8, 1000000, 'kernel.max_connections_per_address');
  int(k.global_new_connections_per_second, 0, 10000000, 'kernel.global_new_connections_per_second'); int(k.global_burst, 1, 100000000, 'kernel.global_burst');
  c.kernel = k;
  const t = JSON.parse(JSON.stringify(THRESHOLDS));
  for (const [cat, v] of Object.entries(u.thresholds || {})) {
    if (!CATEGORIES.includes(cat)) throw Error('abuse.conf: unknown threshold category ' + cat);
    for (const key of Object.keys(v || {})) if (!(key in THRESHOLDS[cat])) throw Error('abuse.conf: unknown threshold setting ' + cat + '.' + key);
    Object.assign(t[cat], v);
  }
  for (const [cat, v] of Object.entries(t)) {
    int(v.window_seconds, 5, 600, cat + '.window_seconds'); int(v.events, 3, 1000000, cat + '.events');
    int(v.level, 1, 5, cat + '.level'); int(v.severe_events, v.events, 10000000, cat + '.severe_events'); int(v.severe_level, v.level, 5, cat + '.severe_level');
  }
  c.thresholds = t;
  int(c.maximum_active_automatic_blocks, 128, 1048576, 'maximum_active_automatic_blocks');
  int(c.maximum_tracked_sources, 128, 1048576, 'maximum_tracked_sources');
  int(c.maximum_admin_rules, 1, 100000, 'maximum_admin_rules');
  for (const key of ['events_socket', 'admin_socket', 'state_dir', 'policy_dir', 'policy_state_dir', 'enforcer_socket'])
    if (typeof c[key] !== 'string' || !/^\/[A-Za-z0-9._/-]{1,200}$/.test(c[key]) || c[key].includes('..')) throw Error('abuse.conf: ' + key + ' must be an absolute path');
  int(c.asn_max_age_days, 1, 365, 'asn_max_age_days'); int(c.asn_min_entries, 1, 10000000, 'asn_min_entries');
  if (c.asn_update_url !== '' && !/^https:\/\/[^\s"'<>`\\]{1,500}$/.test(c.asn_update_url)) throw Error('abuse.conf: asn_update_url must be empty or an https: address');
  return c;
}
module.exports = {settings, DEFAULTS, CATEGORIES, LEVELS, MODES, MAX_AUTOMATIC_SECONDS, MIN_OBSERVATION_SECONDS};
