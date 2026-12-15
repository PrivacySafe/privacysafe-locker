// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-070 upload role: verifies anonymous tokens against the issuer's public epoch manifest
// only. Fail closed in every doubtful case: no manifest, an unreadable or invalid one, one
// from before this process (or a previous process) started, a future-dated, out-of-order,
// overlapping or expired one, or two different manifests for the same epoch.
//
// AUD-073: an epoch's spent-token set lives as long as the process. A manifest that
// disappears and comes back (identical or not) never gets a fresh, empty set: the epoch's
// state is kept, or the epoch stays refused. Time only moves forward here, so a clock set
// back never revives an expired epoch. A restart cannot revive spent tokens either: the
// newest epoch seen is written to stateFile (one number, nothing about tokens or people),
// and a new process refuses that epoch and every older one.
// AUD-075: nothing thrown while reading or checking a manifest escapes; it means refusal.
// Durability: the state file is written, synced, renamed and its folder synced before the
// epoch is accepted; any failure there refuses the epoch (no state, no tokens).
import {readFileSync, writeFileSync, renameSync, openSync, fsyncSync, closeSync, unlinkSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomBytes} from 'node:crypto';
import {load, digest} from './epoch-manifest.mjs';
import {createRedemption, MAX_SPENT, TTL} from './policy.mjs';
export const SKEW = 5000;   // the issuer and upload services share one host clock; small jitter only

function readState(file) {
  if (!file) return null;
  let s; try { s = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e && e.code === 'ENOENT') return null; throw Error('Verifier state unreadable'); }
  if (!s || Object.keys(s).join() !== 'v,high,seen' || s.v !== 1 || !Number.isSafeInteger(s.high) || !Number.isSafeInteger(s.seen)) throw Error('Verifier state invalid');
  return s;
}
function writeState(file, high, seen) {
  if (!file) return;
  const tmp = file + '.' + randomBytes(6).toString('hex');
  writeFileSync(tmp, JSON.stringify({v: 1, high, seen}), {mode: 0o600});
  try {
    const fd = openSync(tmp, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); }
    renameSync(tmp, file);
  } catch (e) { try { unlinkSync(tmp); } catch {} throw e; }
  // The rename itself must reach the disk before any token of the new epoch is accepted:
  // after a power loss, an older state file plus a clock set back could otherwise accept a
  // manifest whose tokens were already spent. Sync the folder too; if that fails, the caller
  // refuses the epoch.
  const dir = openSync(dirname(file), 'r'); try { fsyncSync(dir); } finally { closeSync(dir); }
}

export function createVerifier({manifestDir, stateFile = null, startedAt = Date.now(), clock = () => Date.now(), issuer = null, origin = null}) {
  // A previous process's newest epoch, and the latest time it saw. Unreadable state: refuse to start.
  const prior = readState(stateFile);
  let seen = Math.max(Number.isFinite(clock()) ? clock() : 0, prior ? prior.seen : 0);
  const now = () => { const t = clock(); if (Number.isFinite(t) && t > seen) seen = t; return seen; };
  // Manifests published before this point may have had tokens spent in a process we cannot see.
  const floor = Math.max(startedAt, prior ? prior.high + 1 : -Infinity);
  let high = prior ? prior.high : -Infinity;   // newest epoch accepted (its not_before); never decreases
  let highEnd = -Infinity;                      // its not_after
  let epoch = null;                             // the newest epoch's state: kept while the process lives
  let poisoned = false;                         // the newest epoch's manifest was replaced by a different one

  function check() {
    const t = now();
    let m; try { m = load(manifestDir); } catch { return null; }       // missing or invalid: refuse, keep state
    if ((issuer && m.issuer !== issuer) || (origin && m.origin !== origin)) return null;
    if (!(m.not_after - m.not_before > 0 && m.not_after - m.not_before <= TTL)) return null;
    if (m.not_before < floor) return null;                              // before this process: spent tokens unknown
    if (m.not_before > t + SKEW) return null;                           // future-dated
    if (t >= m.not_after) return null;                                  // expired (time never goes back here)
    const d = digest(m);
    if (m.not_before === high) {                                        // the newest epoch again
      if (poisoned || !epoch || epoch.digest !== d) { poisoned = true; return null; }
      return epoch;                                                     // same state: spent tokens stay spent
    }
    if (m.not_before < high) return null;                               // older than one already seen
    if (m.not_before < highEnd - SKEW) return null;                     // overlaps the previous epoch
    // A newer epoch: the previous one is retired for good.
    const redemption = createRedemption({entries: m.classes.map(c => ({cap: c.cap, spki: Buffer.from(c.key, 'base64url')})),
      issuer: m.issuer, origin: m.origin, context: Buffer.from(m.context, 'base64url'), clock: now, ttl: m.not_after - t, maxSpent: MAX_SPENT});
    writeState(stateFile, m.not_before, t);   // before any token of this epoch is accepted
    high = m.not_before; highEnd = m.not_after; poisoned = false;
    epoch = Object.freeze({digest: d, notBefore: m.not_before, notAfter: m.not_after, manifest: m, redemption});
    return epoch;
  }
  function refresh() { try { return check(); } catch { return null; } }
  return Object.freeze({refresh, current: refresh});
}
