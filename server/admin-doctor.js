/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * `locker-admin doctor`: read-only checks of the installation. It changes nothing, sends nothing
 * anywhere, and reports only counts and settings: no customer data, credentials, file names or keys.
 */
'use strict';
const fs = require('fs'), path = require('path');
function mode(p) { try { return fs.statSync(p).mode & 0o777; } catch (_) { return null; } }
function check(config, serving) {
  const out = [], add = (name, ok, detail) => out.push({name, ok: !!ok, detail});
  add('Storage ownership', serving, serving ? 'checked by the running server (one server per storage folder)' : 'not checked: the server is not running');
  for (const [name, p] of [['Upload folder', config.path.store], ['Temporary folder', config.path.temp], ['Accounts folder', config.access && config.access.accounts_dir]]) {
    if (!p) continue; const m = mode(p);
    add(name + ' permissions', m !== null && (m & 0o077) === 0, m === null ? 'missing' : 'mode ' + m.toString(8));
  }
  try { const ids = fs.readdirSync(config.path.store).filter(n => require('./identifier-namespace').IDENT.test(n)); add('Lockers stored', true, String(ids.length)); } catch (_) { add('Lockers stored', false, 'upload folder unreadable'); }
  // Storage thresholds (ddos.storage_*_percent): warn at 70 and 80; new uploads wait at 85 and 90.
  try {
    const t = require('./traffic-guard').settings(config), st = fs.statfsSync(config.path.store);
    const u = (Number(st.blocks) - Number(st.bfree)) * st.bsize, av = Number(st.bavail) * st.bsize, used = u + av > 0 ? Math.floor(u * 100 / (u + av)) : 0;   // as df computes it
    const level = used >= t.storage_emergency_percent ? 'emergency: new uploads refused' : used >= t.storage_restrict_percent ? 'restricted: new uploads refused until space is freed'
      : used >= t.storage_elevated_percent ? 'elevated: plan for more storage' : used >= t.storage_warning_percent ? 'warning: watch growth' : 'normal';
    add('Storage use', used < t.storage_warning_percent, used + '% used (' + level + '; thresholds ' + [t.storage_warning_percent, t.storage_elevated_percent, t.storage_restrict_percent, t.storage_emergency_percent].join('/') + '%)');
  } catch (_) { add('Storage use', false, 'could not be measured'); }
  if (config.access && config.access.enabled) {
    const acc = config.access.accounts_dir, g = path.join(acc, 'grants');
    const names = (d) => { try { return fs.readdirSync(d); } catch (_) { return []; } };
    const logs = names(acc).concat(names(g)).filter(n => /\.(jsonl|log)$|audit|history/i.test(n));
    add('No administrative history files', logs.length === 0, logs.length ? logs.length + ' found' : 'none');
    const grants = new Set(names(g).filter(n => /^[a-f0-9]{64}\.json$/.test(n)).map(n => n.slice(0, 64)));
    let orphans = 0;
    for (const d of ['by-reference', 'by-recovery', 'by-revocation']) for (const n of names(path.join(g, d))) {
      if (n.endsWith('.tmp')) { orphans++; continue; }
      try { if (!grants.has(fs.readFileSync(path.join(g, d, n), 'utf8').trim())) orphans++; } catch (_) { orphans++; }
    }
    add('Index consistency', orphans === 0, orphans ? orphans + ' entries to tidy (run maintenance)' : 'consistent');
    const unfinished = names(g).filter(n => /\.purging$/.test(n)).length;
    add('Interrupted terminations', unfinished === 0, unfinished ? unfinished + ' to finish (run maintenance)' : 'none');
  }
  return {checks: out, healthy: out.every(c => c.ok)};
}
module.exports = {check};
