/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Access with Words or Emojis: no accounts, emails or passwords.
 *
 * - A sysadmin creates a one-time invitation on the server with the admin script
 *   (locker-admin.js invite). Locker stores only a hash of it, with the tier and the date by which
 *   it must be used. Established access has no time limit. Nothing about the person is stored.
 * - Redeeming it creates a grant: four Words or four Emojis (and an optional second check),
 *   generated on the server and shown once, a non-secret reference (PSF-XXXX-XXXX-XXXX) to
 *   open them on another device.
 * - Signing in shows 32 candidates per check (the same 32 for a grant every time, in a new
 *   order, so comparing challenges reveals nothing) and checks the whole choice at the end,
 *   with one generic answer for any failure, per-grant pauses that grow, and a convincing
 *   fake challenge for references that don't exist.
 * - Support (the operator's administrators) change tiers, reset allowances or end access with the
 *   admin tool, by reference. Access has no time limit: there is no renewal, suspension or resumption;
 *   problematic access is burned and a fresh invitation issued (D43).
 *
 * 4 of 32 is about 15.1 bits per check (35,960 combinations); a second check multiplies
 * that. The pauses, the per-address limits and the fixed candidate sets are what make
 * guessing impractical; they are not a substitute for a second check on sensitive use.
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const WORDS = require('../client/js/wordlist-psafe-en-v1.js').words;
const CANDIDATES = 32, PICKS = 4, CHALLENGE_MS = 10 * 60000;
const PAUSE_AFTER = 5, PAUSE_BASE_MS = 15 * 60000, PAUSE_MAX_MS = 24 * 3600000;
// Short-lived, one-use challenge nonces; no references, addresses or answers retained.
const outstanding = new Map(), MAX_CHALLENGES = 20000;
function pruneChallenges() { const t = now(); for (const [nonce, exp] of outstanding) { if (exp <= t) outstanding.delete(nonce); else break; } }
setInterval(pruneChallenges, 60000).unref();
const GID_RE = /^[a-f0-9]{64}$/;

function access() { return require('./access'); }
function emojis() { return access().EMOJI; }
function catalog(kind) { return kind === 'words' ? WORDS : emojis(); }
function dir(config) { const d = path.join(config.access.accounts_dir, 'grants'); fs.mkdirSync(d, {recursive: true, mode: 0o700}); return d; }
function file(config, gid) { if (!GID_RE.test(gid)) throw Error('Invalid grant'); return path.join(dir(config), gid + '.json'); }
function key(config, label) { return access().derive(config, label); }
function hmac(config, label, data) { return crypto.createHmac('sha256', key(config, label)).update(data).digest(); }
function b64(b) { return Buffer.from(b).toString('base64url'); }
function now() { return Date.now(); }
// Removal and reading that never confuse "absent" with "failed" (AUD-045, AUD-048).
function rmGone(p) { try { fs.unlinkSync(p); return true; } catch (e) { return e.code === 'ENOENT'; } }   // true: the file is gone
function readIfPresent(p) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }   // null only when absent
// "Is it there?" without ever mistaking an unreadable path for an absent one (AUD-056): only ENOENT is
// absence; permission, storage and other errors are thrown, so callers fail safe instead of guessing.
function present(p) { try { fs.lstatSync(p); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } }
function absentSure(p) { try { return !present(p); } catch (_) { return false; } }   // false unless conclusively absent
// Make a rename or deletion in this folder durable before it is reported. Filesystems that cannot sync a
// folder (EINVAL, ENOTSUP) are tolerated; any other failure is an error, never silently ignored.
function syncDir(d) {
  let fd; try { fd = fs.openSync(d, 'r'); fs.fsyncSync(fd); }
  catch (e) { if (e.code !== 'EINVAL' && e.code !== 'ENOTSUP') throw e; }
  finally { if (fd !== undefined) fs.closeSync(fd); }
}
function newGid() { return crypto.randomBytes(32).toString('hex'); }   // fresh randomness: never derived from an invitation (AUD-044)
// Access has no time limit: it lasts until it is deliberately ended (self-service revocation,
// support, or replacement), all through terminate(). Only invitations, tokens and files expire.
// A grant record is usable only if it is complete; anything else confers nothing.
function usable(g) { return !!(g && g.status === 'active' && typeof g.cg === 'string' && g.cg.length === 32 && g.p); }
// Committed by setup but not yet confirmed by the person: it confers no access and can't be resumed;
// the revocation code (and optional recovery) are enrolled now, and it is deleted 30 minutes after setup.
function pending(g) { return !!(g && g.status === 'pending' && Number.isFinite(g.sx) && g.sx * 1000 > now() && typeof g.cg === 'string' && g.p); }
const RECOVER_MS = 5 * 60000, ENROLL_MS = 30 * 60000;
function capAt(g, ms) { return now() + ms; }

// ---------- storage ----------
function read(config, gid) {
  const f = file(config, gid), st = fs.lstatSync(f);
  if (!st.isFile() || st.isSymbolicLink()) throw Error('Unsafe grant record');
  const g = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!g || g.v !== 2) throw Error('Damaged grant record');   // v2: access without a time limit (no earlier format is kept)
  return g;
}
// Durable replace: write a new file, fsync it, rename it into place, then fsync the folder, so a
// crash or power loss leaves either the old record or the new one, never a torn one.
function durable(f, data) {   // a failed write leaves nothing behind: its temporary file is removed (AUD-057)
  const tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try {
    const fd = fs.openSync(tmp, 'wx', 0o600);
    try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    try { fs.utimesSync(tmp, 0, 0); } catch (_) {}
    fs.renameSync(tmp, f);
  } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }
  syncDir(path.dirname(f));
}
function write(config, gid, g) { durable(file(config, gid), JSON.stringify(g) + '\n'); }
function list(config) { return fs.readdirSync(dir(config)).map(n => /^([a-f0-9]{64})\.json$/.exec(n)).filter(Boolean).map(m => m[1]); }
function withGrant(config, gid, fn) { return require('./quota').withGrant(config, gid, fn); }
function reference(config, gid) { return require('./grant-limits').reference(config, access(), gid); }
// Lookup by reference is one file read, whatever the number of grants: an index named by a keyed
// hash of the reference holds the grant id, and the match is confirmed by recomputing the reference
// (a stale or forged entry can never point at the wrong grant). A scan of every grant took 2.6 s at
// 100,000 grants, beyond the 180 ms timing floor and a cheap way to load the server.
function refIndexDir(config) { return path.join(dir(config), 'by-reference'); }
function refIndexFile(config, ref) { return path.join(refIndexDir(config), hmac(config, 'grant-reference-index-v1', ref).toString('hex')); }
function indexReference(config, gid) {
  const f = refIndexFile(config, reference(config, gid)), tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try { fs.writeFileSync(tmp, gid, {flag: 'wx', mode: 0o600}); fs.renameSync(tmp, f); } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }
}
function ensureIndex(config) {
  // Installations from before the index: build it once (mkdir is the lock; a half-built index is redone).
  const d = refIndexDir(config), done = path.join(d, '.complete');
  if (present(done)) return;
  try { fs.mkdirSync(d, {mode: 0o700}); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  for (const gid of list(config)) indexReference(config, gid);
  fs.writeFileSync(done, '', {mode: 0o600});
}
function findByReference(config, ref) {
  ref = require('./codes').reference(ref);
  if (!require('./grant-limits').REF_RE.test(ref)) return null;
  ensureIndex(config);
  const raw = readIfPresent(refIndexFile(config, ref)); if (raw === null) return null;   // storage errors are thrown, never "not found" (AUD-059)
  const gid = raw.trim();
  if (!/^[a-f0-9]{64}$/.test(gid) || !present(path.join(dir(config), gid + '.json')) || reference(config, gid) !== ref) return null;
  return gid;
}

// ---------- the secret choices ----------
function seal(config, gid, kind, idx) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(config, 'grant-choices-v1'), iv);
  c.setAAD(Buffer.from(gid + '|' + kind));
  const ct = Buffer.concat([c.update(JSON.stringify(idx), 'utf8'), c.final()]);
  return {k: kind, iv: b64(iv), tag: b64(c.getAuthTag()), ct: b64(ct)};
}
function unseal(config, gid, s) {
  const d = crypto.createDecipheriv('aes-256-gcm', key(config, 'grant-choices-v1'), Buffer.from(s.iv, 'base64url'));
  d.setAAD(Buffer.from(gid + '|' + s.k)); d.setAuthTag(Buffer.from(s.tag, 'base64url'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(s.ct, 'base64url')), d.final()]).toString('utf8'));
}
function randomPicks(n, size) { const out = new Set(); while (out.size < n) out.add(crypto.randomInt(size)); return [...out]; }
// A grant's 32 candidates: its four plus 28 decoys fixed for that grant, check and credential
// generation (a random value replaced whenever the choices change), so every challenge shows the
// same set until the choices change, and then the whole set changes: comparing the old and new
// grids doesn't single out the new choices. Only the order changes between challenges.
function candidates(config, seedId, kind, secretIdx) {
  const size = catalog(kind).length, set = new Set(secretIdx || []);
  let i = 0;
  while (set.size < CANDIDATES) { const h = hmac(config, 'grant-decoys-v1', seedId + '|' + kind + '|' + (i++)); set.add(h.readUInt32BE(0) % size); }
  const arr = [...set];
  for (let j = arr.length - 1; j > 0; j--) { const k = crypto.randomInt(j + 1); [arr[j], arr[k]] = [arr[k], arr[j]]; }
  return arr.map(x => catalog(kind)[x]);
}

// ---------- invitations (created by a sysadmin on the server) ----------
function invites(config) { const d = path.join(dir(config), 'invites'); fs.mkdirSync(d, {recursive: true, mode: 0o700}); return d; }
const INVITE_RE = /^[A-Z2-7]{4}(-[A-Z2-7]{4}){4}$/;      // made by the admin script
const SHOP_INVITE_RE = /^[A-Za-z0-9_-]{43}$/;              // made by the shop (32 random bytes)
const SHOP_INVITE_MAX_DAYS = 30;
// Both kinds are stored only as a hash: the admin script's as SHA-256 of the code, the
// shop's as the verifier the shop sends (SHA-256 of "psl-invite-v1:" + code). Locker
// never receives a shop invitation itself.
function verifierOf(code) { return SHOP_INVITE_RE.test(code) ? crypto.createHash('sha256').update('psl-invite-v1:' + code).digest('hex') : crypto.createHash('sha256').update(String(code)).digest('hex'); }
function inviteFile(config, code) { return path.join(invites(config), verifierOf(code) + '.json'); }
function setupFile(config, v) { if (!/^[a-f0-9]{64}$/.test(v)) throw Error('Invalid verifier'); return path.join(invites(config), v + '.setup'); }   // during setup only: {gid, sx}
function inviteFileByVerifier(config, v) { if (!/^[a-f0-9]{64}$/.test(v)) throw Error('Invalid verifier'); return path.join(invites(config), v + '.json'); }
// The website's management reference (random, never derived), kept only as a keyed hash.
function entHash(config, ref) { return b64(hmac(config, 'grant-entitlement-ref-v1', String(ref))); }
// Returns the invitation code (shown once to the sysadmin; only its hash is kept).
// An invitation's lifetime (default 7 days) is only for redeeming it: the access it sets up has no
// time limit.
function createInvite(config, tier, inviteTtlDays) {
  if (!require('./tiers').tierName(tier)) throw Error('Unknown tier: use Starter, Plus, Max or Pro');
  const validDays = inviteTtlDays === undefined ? 7 : inviteTtlDays;
  if (!Number.isSafeInteger(validDays) || validDays < 1 || validDays > 30) throw Error('Invitation lifetime: 1 to 30 days');
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', r = crypto.randomBytes(20); let c = '';
  for (let i = 0; i < 20; i++) c += A[r[i] & 31];
  const code = c.match(/.{4}/g).join('-'), t = Math.floor(now() / 60000) * 60;   // deadline to the minute, never later than asked
  const f = inviteFile(config, code);
  fs.writeFileSync(f, JSON.stringify({tier, exp: t + validDays * 86400, gid: newGid()}) + '\n', {flag: 'wx', mode: 0o600});
  try { fs.utimesSync(f, 0, 0); } catch (_) {}
  return code;
}
// Check an invitation and hold it for setup (setup must follow within 30 minutes).
function redeem(config, code) {
  code = require('./codes').invitation(code);   // forgiving: however it was pasted
  if (!INVITE_RE.test(code) && !SHOP_INVITE_RE.test(code)) return null;
  const raw = readIfPresent(inviteFile(config, code));   // a storage error is an error, not a used invitation
  if (raw === null) { burnSetup(config, verifierOf(code)); return null; }   // used: an unconfirmed setup is burned, never resumed
  let inv; try { inv = JSON.parse(raw); } catch (_) { return null; }
  if (!require('./tiers').tierName(inv.tier) || !(inv.exp > now() / 1000)) return null;
  // The setup token only names the invitation and a short window, never longer than the invitation itself.
  const setup = {code, exp: Math.min(now() + 30 * 60000, inv.exp * 1000)};
  const s = b64(JSON.stringify(setup));
  return s + '.' + b64(hmac(config, 'grant-setup-v1', s));
}
// Burn the unconfirmed setup started from this invitation (a reused link): grant and marker deleted.
function burnSetup(config, v) {
  const raw = readIfPresent(setupFile(config, v)); if (raw === null) return;
  let m; try { m = JSON.parse(raw); } catch (_) { m = null; }
  if (m && GID_RE.test(m.gid)) withGrant(config, m.gid, () => { let g = null; try { g = read(config, m.gid); } catch (e) { if (e.code !== 'ENOENT') throw e; } if (g && g.status === 'pending') purgeLocked(config, m.gid); });
  rmGone(setupFile(config, v));
}
function readSetup(config, token) {
  const [s, mac] = String(token || '').split('.');
  if (!s || !mac) return null;
  const a = Buffer.from(mac, 'base64url'), b = hmac(config, 'grant-setup-v1', s);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const d = JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
  return d.exp > now() ? d : null;
}
// Create the grant (access is disposable: an interrupted setup is burned, never repaired). Its id is
// the random one written into the invitation when it was made (never derived from the invitation).
// The invitation is claimed (atomic rename), the tier record and reference index are written, the
// grant is written as 'pending', a setup marker (the grant id and deadline only, nothing secret)
// replaces the invitation until confirm() deletes it, and the claim is removed. The choices are returned once, in this answer
// only. If anything interrupts setup (a crash, a lost answer, a retry), the incomplete state is
// deleted and the person asks support for a fresh invitation: maintenance deletes a stray claim and
// its records, a retried setup gets nothing, a reused invitation burns the pending grant, and a pending
// grant not confirmed within 30 minutes is deleted. confirm() makes the grant active.
function setupResponse(config, gid, g) {
  return {gid, reference: reference(config, gid), enroll: enrollToken(config, gid, g), pending: true,
    checks: [g.p].concat(g.s ? [g.s] : []).map(c => ({kind: c.k, items: unseal(config, gid, c).map(i => catalog(c.k)[i])}))};
}
function setup(config, token, primary, secondary) {
  const d = readSetup(config, token);
  if (!d || !['words', 'emojis'].includes(primary) || !['none', 'words', 'emojis'].includes(secondary)) return null;
  const v = verifierOf(d.code), inv = inviteFile(config, d.code);
  let pre; try { pre = JSON.parse(fs.readFileSync(inv, 'utf8')); } catch (_) { return null; }   // used or gone: nothing is ever re-delivered
  if (!GID_RE.test(String(pre.gid))) return null;   // every invitation carries its random grant id; nothing is derived
  const gid = pre.gid;
  return withGrant(config, gid, () => {
    let have = null; try { have = read(config, gid); } catch (e) { if (!(e && e.code === 'ENOENT')) return null; }   // unreadable or damaged: refused, never overwritten
    if (have) return null;   // retried or raced: never re-delivered (an unconfirmed setup is deleted at 30 minutes, or when its invitation is reused)
    const claimed = inv + '.' + crypto.randomBytes(6).toString('hex') + '.claimed';
    try { fs.renameSync(inv, claimed); } catch (_) { return null; }
    let cur; try { cur = JSON.parse(fs.readFileSync(claimed, 'utf8')); } catch (_) { cur = null; }
    if (!cur || !require('./tiers').tierName(cur.tier) || !(cur.exp > now() / 1000)) { rmGone(claimed); return null; }
    const p = randomPicks(PICKS, catalog(primary).length), s2 = secondary === 'none' ? null : randomPicks(PICKS, catalog(secondary).length);
    const g = {v: 2, status: 'pending', sx: Math.min(cur.exp, Math.floor((now() / 1000 + 30 * 60) / 60) * 60), eh: cur.eh || undefined, p: seal(config, gid, primary, p),
      sv: crypto.randomBytes(12).toString('hex'), cg: crypto.randomBytes(16).toString('hex'), fail: 0, pause: 0};
    if (s2) g.s = seal(config, gid, secondary, s2);
    require('./grant-limits').setTier(config, gid, cur.tier, {creating: true});   // 1. tier: its only record (never defaulted later)
    ensureIndex(config); indexReference(config, gid);           // 2. reference index
    write(config, gid, g);                                      // 3. COMMIT (durable)
    durable(setupFile(config, v), JSON.stringify({gid, sx: g.sx}) + '\n');   // 4. marker for confirm() and burn-on-reuse
    rmGone(claimed);                                            // 5. claim done
    return setupResponse(config, gid, g);
  });
}
// The person saved their choices: only pending access is confirmed, once (AUD-043). The marker is
// deleted, so this setup capability can never find the grant again; a finished setup never issues
// another session. If the answer is lost, the person signs in with their new Words or Emojis; if
// that fails, support burns the access and issues a new invitation. No answer is ever stored.
function confirm(config, token) {
  const d = readSetup(config, token); if (!d) return null;
  const v = verifierOf(d.code); let m; try { m = JSON.parse(fs.readFileSync(setupFile(config, v), 'utf8')); } catch (_) { return null; }
  if (!m || !GID_RE.test(String(m.gid))) return null;
  return withGrant(config, m.gid, () => {
    let g; try { g = read(config, m.gid); } catch (_) { return null; }
    if (!pending(g)) return null;   // finished, burned or past its deadline: the capability is spent
    if (!g.vc) return null;         // the revocation code is mandatory: enrolled before confirming (AUD-055)
    g.status = 'active'; delete g.sx; write(config, m.gid, g);
    rmGone(setupFile(config, v));   // if this fails, the grant is no longer pending, so the token still opens nothing
    return usable(g) ? {token: issue(config, m.gid, g)} : null;
  });
}

// ---------- account recovery: a 24-word phrase, shown once ----------
// The phrase (256 random bits as 24 words with a checksum) is made and kept on the person's device.
// The server receives only a verifier, HKDF-SHA-512 of the phrase's entropy (one-way), and stores a
// keyed hash of it plus an index entry named by another keyed hash, so recovery is one file read and
// a leaked database with its key still gives nothing to guess against (256 bits). No identity data:
// nothing ties the phrase to a person, and nothing can ever show it again.
const VERIFIER_RE = /^[A-Za-z0-9_-]{43}$/;   // 32 bytes, base64url
function recDir(config) { const d = path.join(dir(config), 'by-recovery'); fs.mkdirSync(d, {recursive: true, mode: 0o700}); return d; }
function recName(config, verifier) { return hmac(config, 'grant-recovery-index-v1', verifier).toString('hex'); }
function hasRecovery(config, gid) { try { return !!read(config, gid).rc; } catch (_) { return false; } }
// Signed short-lived capabilities (enrollment, recovery). A MAC is not encryption: they carry only a
// grant id, markers and a deadline, and are handled as bearer secrets (never in URLs or logs).
function signCap(config, label, d) { const s = b64(JSON.stringify(d)); return s + '.' + b64(hmac(config, label, s)); }
function openCap(config, label, token) {
  const [s, mac] = String(token || '').split('.'); if (!s || !mac || s.length > 2000) return null;
  const x = Buffer.from(mac, 'base64url'), y = hmac(config, label, s);
  if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return null;
  let d; try { d = JSON.parse(Buffer.from(s, 'base64url').toString('utf8')); } catch (_) { return null; }
  return d && GID_RE.test(String(d.r)) && d.exp > now() ? d : null;
}
// Enrollment happens during setup only, with the capability setup itself issued (30 minutes, capped by
// the setup deadline), and only while the setup is pending: confirming ends it for good, and an ordinary
// session can never install recovery or revocation authority (AUD-026, AUD-055).
function enrollToken(config, gid, g) { return signCap(config, 'grant-enroll-v1', {r: gid, cg: g.cg, exp: capAt(g, ENROLL_MS)}); }
function setRecovery(config, enroll, verifier) {
  const d = openCap(config, 'grant-enroll-v1', enroll);
  if (!d || !VERIFIER_RE.test(String(verifier || ''))) return null;
  return withGrant(config, d.r, () => {
    let g; try { g = read(config, d.r); } catch (_) { return null; }
    if (!pending(g) || g.cg !== d.cg || g.rc) return false;   // pending setup only, set once (AUD-055)
    const name = recName(config, verifier), f = path.join(recDir(config), name), tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    try { fs.writeFileSync(tmp, d.r, {flag: 'wx', mode: 0o600}); fs.linkSync(tmp, f); } finally { try { fs.unlinkSync(tmp); } catch (_) {} }
    try { g.rc = b64(hmac(config, 'grant-recovery-v1', verifier)); g.ri = name; write(config, d.r, g); }
    catch (e) { try { fs.unlinkSync(f); } catch (_) {} throw e; }   // no orphaned index
    return true;
  });
}
// Start recovery: the same answer for every failure (no match, ended, malformed).
function recoverStart(config, verifier) {
  if (!VERIFIER_RE.test(String(verifier || ''))) return null;
  const ri = readIfPresent(path.join(recDir(config), recName(config, verifier)));   // storage errors are thrown, never "no match" (AUD-059)
  if (ri === null) return null;
  const gid = ri.trim();
  if (!GID_RE.test(gid)) return null;
  return withGrant(config, gid, () => {
    let g; try { g = read(config, gid); } catch (e) { if (e && e.code && e.code !== 'ENOENT') throw e; return null; }
    const a = Buffer.from(String(g.rc || ''), 'base64url'), b = hmac(config, 'grant-recovery-v1', verifier);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b) || !usable(g)) return null;
    // Five minutes, capped by the access deadline, bound to the current session marker, credential
    // generation and enrollment: any change (rekey, burn, expiry) makes it useless (AUD-023).
    return {reference: reference(config, gid), token: signCap(config, 'grant-recover-v2', {r: gid, sv: g.sv, cg: g.cg, rc: g.rc, exp: capAt(g, RECOVER_MS)})};
  });
}
// Choose new Access Words or Emojis after recovery: new choices and a new credential generation
// (so the whole grid changes), and a new session marker (every device signed out, the token spent).
function rekey(config, token, primary, secondary) {
  if (!['words', 'emojis'].includes(primary) || !['none', 'words', 'emojis'].includes(secondary)) return null;
  const d = openCap(config, 'grant-recover-v2', token); if (!d) return null;
  return withGrant(config, d.r, () => {
    let g; try { g = read(config, d.r); } catch (_) { return null; }
    if (!usable(g) || g.sv !== d.sv || g.cg !== d.cg || !g.rc || g.rc !== d.rc) return null;
    const p = randomPicks(PICKS, catalog(primary).length), s2 = secondary === 'none' ? null : randomPicks(PICKS, catalog(secondary).length);
    g.p = seal(config, d.r, primary, p); if (s2) g.s = seal(config, d.r, secondary, s2); else delete g.s;
    g.sv = crypto.randomBytes(12).toString('hex'); g.cg = crypto.randomBytes(16).toString('hex'); g.fail = 0; g.pause = 0; write(config, d.r, g);
    return {gid: d.r, reference: reference(config, d.r), token: issue(config, d.r, g),
      checks: [{kind: primary, items: p.map(i => catalog(primary)[i])}].concat(s2 ? [{kind: secondary, items: s2.map(i => catalog(secondary)[i])}] : [])};
  });
}

// ---------- signing in ----------
function challenge(config, ref) {
  const gid = findByReference(config, ref);
  let checks, gen;
  // Only complete, current access shows its real candidates; ended or unknown codes get the same
  // kind of stable fake challenge.
  let g = null;
  if (gid) { try { const x = read(config, gid); g = usable(x) ? x : null; } catch (_) { g = null; } }
  if (g) {
    // Decoys are domain-separated by slot (first or second check) and credential generation, for
    // real and unknown codes alike, so two checks of the same kind never reveal whether a code exists.
    checks = [g.p].concat(g.s ? [g.s] : []).map((s, slot) => ({kind: s.k, items: candidates(config, gid + '|' + g.cg + '|slot' + slot, s.k, unseal(config, gid, s))}));
    gen = b64(hmac(config, 'grant-challenge-gen-v1', gid + '|' + g.cg)).slice(0, 22);
  } else {
    // Unknown reference: a stable, convincing challenge, so existence isn't revealed.
    const fake = b64(hmac(config, 'grant-fake-v1', require('./codes').reference(ref)));
    const h = hmac(config, 'grant-fake-shape-v1', fake);
    const k1 = h[0] & 1 ? 'words' : 'emojis', k2 = [null, 'words', 'emojis'][h[1] % 3];
    checks = [k1].concat(k2 ? [k2] : []).map((k, slot) => ({kind: k, items: candidates(config, 'fake' + fake + '|slot' + slot, k, null)}));
    gen = b64(hmac(config, 'grant-challenge-gen-v1', 'fake|' + fake)).slice(0, 22);
  }
  pruneChallenges();
  if (outstanding.size >= MAX_CHALLENGES) throw Error('Too many challenges');
  const nonce = crypto.randomBytes(16).toString('base64url'), exp = now() + CHALLENGE_MS;
  outstanding.set(nonce, exp);
  const c = b64(JSON.stringify({r: require('./codes').reference(ref), exp, nonce, gen}));
  return {cid: c + '.' + b64(hmac(config, 'grant-challenge-v1', c)), checks};
}
function answer(config, cid, picks) {
  const [c, mac] = String(cid || '').split('.');
  if (!c || !mac) return {ok: false};
  const a = Buffer.from(mac, 'base64url'), b = hmac(config, 'grant-challenge-v1', c);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return {ok: false};
  const d = JSON.parse(Buffer.from(c, 'base64url').toString('utf8'));
  if (!(d.exp > now()) || outstanding.get(d.nonce) !== d.exp) return {ok: false};
  // One answer per challenge, right or wrong: clients fetch a fresh challenge to try again.
  outstanding.delete(d.nonce);
  const gid = findByReference(config, d.r);
  if (!gid) return {ok: false};
  return withGrant(config, gid, () => {
    let g; try { g = read(config, gid); } catch (_) { return {ok: false}; }
    if (!usable(g)) return {ok: false};
    if (d.gen !== b64(hmac(config, 'grant-challenge-gen-v1', gid + '|' + g.cg)).slice(0, 22)) return {ok: false};   // challenge from an older generation
    if (g.pause > now()) return {ok: false, paused: true};
    const want = [g.p].concat(g.s ? [g.s] : []).map(s => unseal(config, gid, s).map(i => catalog(s.k)[i]).sort().join('\n'));
    const got = (Array.isArray(picks) ? picks : []).map(x => Array.isArray(x) ? x.map(String).sort().join('\n') : '');
    let match = got.length === want.length;
    want.forEach((w, i) => { const x = Buffer.from(w), y = Buffer.from(got[i] || ''); match = (x.length === y.length && crypto.timingSafeEqual(x, y)) && match; });
    if (!match) {
      g.fail = (g.fail || 0) + 1;
      // The pause ends on a whole minute, rounded up (never shorter): no more precision than it needs.
      if (g.fail >= PAUSE_AFTER) g.pause = Math.ceil((now() + Math.min(PAUSE_MAX_MS, PAUSE_BASE_MS * Math.pow(2, g.fail - PAUSE_AFTER))) / 60000) * 60000;
      write(config, gid, g); return {ok: false};
    }
    outstanding.delete(d.nonce);
    // Reset failures only when there are any: rewriting an unchanged record would still refresh the
    // file's filesystem times and so reveal when this access signed in.
    if (g.fail || g.pause) { g.fail = 0; g.pause = 0; write(config, gid, g); }
    return {ok: true, token: issue(config, gid, g)};
  });
}
function issue(config, gid, g) {
  const p = b64(JSON.stringify({h: gid, v: g.sv, g: 1, exp: capAt(g, access().policy(config).upload_token_minutes * 60000)}));
  return p + '.' + crypto.createHmac('sha256', access().sessionKeyFor(config)).update(p).digest('base64url');
}
// Is this session still good? (grant active, access not ended, not signed out by support)
function sessionOk(config, gid, sv) {
  let g; try { g = read(config, gid); } catch (_) { return false; }
  return usable(g) && g.sv === sv;
}

// ---------- ending access: one terminate() for every path ----------
// Self-service revocation, support (CLI or WordPress) and replacement all end access here, after
// checking their own authorization. The gate closes first (the grant file is atomically renamed out
// of use), then everything for that access is deleted: grant, sealed choices, generation values,
// reference, recovery and revocation indexes, limits and allowance. No tombstone, history or
// old-to-new mapping is kept, and previously shared files are never touched. An interrupted
// termination is finished by cleanup and never restores access.
// Disposable writes are synchronous under exclusive serving-process ownership. Their contents may be
// empty or truncated; never reconstruct ownership from them. Only known runtime names are removed.
function temporaryFiles(config) {
  const hex = '[a-f0-9]{64}', suffix = '\\.[a-f0-9]{12}\\.tmp$';
  const rules = [[dir(config), hex + '\\.json(?:\\.cleanup)?'], [config.access.accounts_dir, hex + '\\.(?:limits|quota)'],
    ...[refIndexDir(config), recDir(config), revDir(config), mgmtDir(config)].map(d => [d, hex]),
    [invites(config), hex + '(?:\\.(?:json|setup))?']];
  const out = [];
  for (const [d, pattern] of rules) {
    let names; try { names = fs.readdirSync(d); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
    const rx = new RegExp('^' + pattern + suffix);
    for (const n of names) if (rx.test(n)) out.push(path.join(d, n));
  }
  return out;
}
function oldLocks(config) {
  const d = config.access.accounts_dir;
  return fs.readdirSync(d).filter(n => /^[a-f0-9]{64}\.quota\.lock$/.test(n)).map(n => path.join(d, n));
}
function removeOldLock(p) { try { fs.rmdirSync(p); return true; } catch (e) { return e.code === 'ENOENT'; } }
function related(config, gid) {
  const acc = config.access.accounts_dir, out = new Set(temporaryFiles(config));
  for (const f of [path.join(dir(config), gid + '.json'), path.join(dir(config), gid + '.json.purging'), path.join(acc, gid + '.limits'), path.join(acc, gid + '.quota')]) if (present(f)) out.add(f);
  const dirs = [[refIndexDir(config), null], [recDir(config), null], [revDir(config), null], [mgmtDir(config), 'g'], [invites(config), 'gid']];
  for (const [d, field] of dirs) {
    let names; try { names = fs.readdirSync(d); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
    for (const n of names) {
      const valid = d === invites(config) ? /^[a-f0-9]{64}\.(?:json|setup|json\.[a-f0-9]{12}\.claimed)$/.test(n) : /^[a-f0-9]{64}$/.test(n);
      if (!valid) continue;
      const f = path.join(d, n); let raw;
      try { if (!fs.lstatSync(f).isFile()) throw Error('Unsafe access index'); raw = fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
      const owner = field ? JSON.parse(raw)[field] : raw.trim();
      if (!GID_RE.test(String(owner))) throw Error('Malformed access index');
      if (owner === gid) out.add(f);
    }
  }
  return [...out];
}
function purgeLocked(config, gid) {
  if (!GID_RE.test(gid)) return {disabled: false, complete: false};
  const f = path.join(dir(config), gid + '.json'), gone = f + '.purging', todo = f + '.cleanup';
  try { fs.renameSync(f, gone); } catch (e) { if (e.code !== 'ENOENT') throw e; }   // 1. disabled: the gate closes (if this fails, access is unchanged: an error)
  syncDir(dir(config));                                                           //    durable before anything is reported
  // 2. An empty marker meaning only "termination unfinished" (maintenance finishes it). It holds nothing, and
  //    if it can't be written nothing is lost: the records are found again by their content.
  try {
    let fd; try { fd = fs.openSync(todo, 'wx', 0o600); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    if (fd !== undefined) { try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } }
    syncDir(dir(config));
  } catch (_) {}
  require('./quota').forget(config, gid); // discard only in-memory reservations
  let ok = rmGone(gone);
  try { for (const p of oldLocks(config)) if (!removeOldLock(p)) ok = false; } catch (_) { ok = false; }                                                          // 3. the credentials first
  let left; try { left = related(config, gid); } catch (_) { left = null; ok = false; }
  for (const p of left || []) if (!rmGone(p)) ok = false;                         // 4. everything else that names the grant
  for (const d of [dir(config), config.access.accounts_dir, refIndexDir(config), recDir(config), revDir(config), mgmtDir(config), invites(config)]) {
    try { syncDir(d); } catch (e) { if (e.code !== 'ENOENT') ok = false; }        // every folder touched, synced before "complete"
  }
  // 5. Complete only when a fresh look finds nothing left (never on the strength of a list).
  let rest; try { rest = related(config, gid); } catch (_) { rest = null; }
  const complete = ok && Array.isArray(rest) && rest.length === 0 && absentSure(gone) && absentSure(path.join(config.access.accounts_dir, gid + '.quota.lock'));
  if (complete && !rmGone(todo)) return {disabled: true, complete: false};
  try { if (complete) syncDir(dir(config)); } catch (_) { return {disabled: true, complete: false}; }
  return {disabled: true, complete};
}
function terminate(config, gid) { return withGrant(config, gid, () => purgeLocked(config, gid)); }   // -> {disabled, complete}

// ---------- self-service revocation ----------
// A 256-bit code made on the person's device at setup and shown once. It can only end access (never
// open it, recover it or touch files), works without support, WordPress or email, and is enrolled
// during setup with the setup capability, before setup can be confirmed (it is mandatory). The server keeps a keyed hash of a one-way verifier and an index entry,
// both deleted by terminate().
function revDir(config) { const d = path.join(dir(config), 'by-revocation'); fs.mkdirSync(d, {recursive: true, mode: 0o700}); return d; }
function revName(config, verifier) { return hmac(config, 'grant-revocation-index-v2', verifier).toString('hex'); }
function setRevocation(config, enroll, verifier) {
  const d = openCap(config, 'grant-enroll-v1', enroll);
  if (!d || !VERIFIER_RE.test(String(verifier || ''))) return null;
  return withGrant(config, d.r, () => {
    let g; try { g = read(config, d.r); } catch (_) { return null; }
    if (!pending(g) || g.cg !== d.cg || g.vc) return false;   // pending setup only, set once (AUD-055)
    const name = revName(config, verifier), f = path.join(revDir(config), name), tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    try { fs.writeFileSync(tmp, d.r, {flag: 'wx', mode: 0o600}); fs.linkSync(tmp, f); } finally { try { fs.unlinkSync(tmp); } catch (_) {} }
    try { g.vc = b64(hmac(config, 'grant-revocation-v2', verifier)); g.vi = name; write(config, d.r, g); }
    catch (e) { try { fs.unlinkSync(f); } catch (_) {} throw e; }
    return true;
  });
}
// Revoke. Reports exactly what happened: {disabled: true, complete} once the access can no longer be
// used (the gate has closed), with complete false if deleting its records must still finish (cleanup
// finishes it, and a repeated revocation retries it); false for a code that matches nothing current;
// an error if the gate couldn't close (access unchanged). Success is never shown before the gate closes.
function revoke(config, verifier) {
  if (!VERIFIER_RE.test(String(verifier || ''))) return false;
  const vi = readIfPresent(path.join(revDir(config), revName(config, verifier)));   // storage errors are thrown ("try again later"), never "invalid code" (AUD-059)
  if (vi === null) return false;
  const gid = vi.trim();
  if (!GID_RE.test(gid)) return false;
  return withGrant(config, gid, () => {
    const f = path.join(dir(config), gid + '.json'), gone = f + '.purging';
    // Storage errors are thrown ("try again later"), never reported as "no match" (AUD-056).
    let g = null; for (const p of [f, gone]) { const raw = readIfPresent(p); if (raw !== null) { try { g = JSON.parse(raw); } catch (_) {} break; } }
    if (!g) return false;
    const a = Buffer.from(String(g.vc || ''), 'base64url'), b = hmac(config, 'grant-revocation-v2', verifier);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    let r = null, failed = null; try { r = purgeLocked(config, gid); } catch (e) { failed = e; }
    if (present(f)) throw failed || Error('Gate did not close');   // access unchanged: an error, never success
    return {disabled: true, complete: !failed && !!(r && r.complete)};
  });
}
// ---------- the shop's provisioning interface (server/provisioning.js) ----------
// An invitation from a website (the WordPress plugin): only its verifier, tier and redeem-by time.
// Its grant id and management reference are fresh random values, so an old verifier can never
// rebuild a terminated identity (AUD-044); the reference is kept here only as a keyed hash.
function shopInvite(config, cmd) {
  const v = cmd.invitation_verifier, f = inviteFileByVerifier(config, v), exp = Math.floor(Date.parse(cmd.invitation_expires_at) / 60000) * 60;   // to the minute, never later than asked
  if (!(exp > now() / 1000) || exp > now() / 1000 + SHOP_INVITE_MAX_DAYS * 86400) throw Error('Invitation expiry out of range');
  if (readIfPresent(f) !== null || readIfPresent(setupFile(config, v)) !== null) throw Error('Invitation already exists');
  const gid = newGid(), ref = crypto.randomBytes(32).toString('base64url'), eh = entHash(config, ref);
  const tmp = f + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify({tier: cmd.tier, exp, eh, gid}) + '\n', {flag: 'wx', mode: 0o600}); try { fs.utimesSync(tmp, 0, 0); } catch (_) {} fs.linkSync(tmp, f); } finally { rmGone(tmp); }
  mgmtIndex(config, eh, v, gid);
  return ref;
}

// Admin tool: cancel an unused invitation (one made with `invite`). Active access is never touched.
function cancelInvite(config, code) {
  code = require('./codes').invitation(code);
  if (!INVITE_RE.test(code) && !SHOP_INVITE_RE.test(code)) throw Error('That is not an invitation');
  const raw = readIfPresent(inviteFile(config, code)); if (raw === null) return false;   // no unused invitation
  let inv = {}; try { inv = JSON.parse(raw); } catch (_) {}
  if (!rmGone(inviteFile(config, code))) throw Error('The invitation could not be removed');
  if (inv.eh && !rmGone(path.join(mgmtDir(config), mgmtName(config, inv.eh)))) throw Error('The invitation index could not be removed');
  return true;
}

// ---------- administration by management reference (the WordPress plugin) ----------
// Each provisioned access has an opaque management reference (returned when its invitation is made;
// derived with a server key, kept here only as a keyed hash). An index entry named by another keyed
// hash holds the invitation's verifier; the grant id derives from it, so the entry needs no update
// at setup. Access made with the admin tool has none, so WordPress can neither see nor manage it.
// There is no listing. terminate() removes the entry; nothing records that the access existed.
function mgmtDir(config) { const d = path.join(dir(config), 'by-management'); fs.mkdirSync(d, {recursive: true, mode: 0o700}); return d; }
function mgmtName(config, eh) { return hmac(config, 'grant-management-index-v1', String(eh)).toString('hex'); }
function mgmtIndex(config, eh, verifier, gid) { durable(path.join(mgmtDir(config), mgmtName(config, eh)), JSON.stringify({v: verifier, g: gid}) + '\n'); }
function managed(config, ref) {   // -> {verifier, gid}, or null only when the index is conclusively absent (AUD-048)
  if (!/^[A-Za-z0-9_-]{43}$/.test(String(ref || ''))) return null;
  const raw = readIfPresent(path.join(mgmtDir(config), mgmtName(config, entHash(config, ref))));   // permission and storage errors are thrown
  if (raw === null) return null;
  let m = null; try { m = JSON.parse(raw); } catch (_) {}
  if (m && /^[a-f0-9]{64}$/.test(String(m.v)) && GID_RE.test(String(m.g))) return {verifier: m.v, gid: m.g};
  throw Error('Damaged management record');   // obsolete or malformed: rejected, never reconstructed
}
function managedStatus(config, ref) {
  const m = managed(config, ref); if (!m) return {status: 'none'};
  const ir = readIfPresent(inviteFileByVerifier(config, m.verifier));
  if (ir !== null) { const inv = JSON.parse(ir); if (inv.exp > now() / 1000) return {status: 'invitation_pending', tier: inv.tier}; }
  let g = null; try { g = read(config, m.gid); } catch (e) { if (e.code !== 'ENOENT') throw e; }   // unreadable is an error, never "none"
  if (usable(g)) return {status: 'active', tier: require('./grant-limits').policy(config, m.gid).tier};
  if (pending(g)) return {status: 'setup_pending', tier: require('./grant-limits').policy(config, m.gid).tier};
  forgetManaged(config, ref, m);
  return {status: 'none'};
}
// A status or management answer of "none" also removes Locker's own management index entry once
// everything it names is conclusively gone (the same test as maintenance), so a stale reference
// does not wait for the next sweep. Errors leave it for maintenance; nothing is recorded.
function forgetManaged(config, ref, m) {
  try {
    const f = inviteFileByVerifier(config, m.verifier), ir = readIfPresent(f);
    if (ir !== null) {   // an invitation past its redeem-by date goes too (as maintenance would); a damaged one is left alone
      let inv = null; try { inv = JSON.parse(ir); } catch (_) {}
      if (!inv || inv.exp > now() / 1000) return;
      rmGone(f);
    }
    const alive = present(inviteFileByVerifier(config, m.verifier)) || present(setupFile(config, m.verifier)) ||
      present(path.join(dir(config), m.gid + '.json')) || present(path.join(dir(config), m.gid + '.json.purging'));
    if (!alive) rmGone(path.join(mgmtDir(config), mgmtName(config, entHash(config, ref))));
  } catch (_) {}
}
function managedTier(config, ref, tier) {
  if (!require('./tiers').tierName(tier)) throw Error('Unknown tier');
  const m = managed(config, ref); if (!m) throw Error('Not found');
  const f = inviteFileByVerifier(config, m.verifier), ir = readIfPresent(f);
  const inv = ir === null ? null : JSON.parse(ir);
  if (inv && inv.exp > now() / 1000) { inv.tier = tier; durable(f, JSON.stringify(inv) + '\n'); return managedStatus(config, ref); }
  withGrant(config, m.gid, () => {
    const g = read(config, m.gid); if (!usable(g) && !pending(g)) throw Error('Not found');
    require('./grant-limits').setTier(config, m.gid, tier);   // the tier record only; the allowance keeps its current state
  });
  return managedStatus(config, ref);
}
// Expire: the same terminate() as every other ending; an unused invitation is canceled instead.
function managedExpire(config, ref) {
  const m = managed(config, ref); if (!m) return {status: 'none'}; // current association absent, not a statement about local cleanup
  if (!rmGone(inviteFileByVerifier(config, m.verifier))) throw Error('The invitation could not be removed');
  burnSetup(config, m.verifier);
  // Always the authoritative termination, under the grant's lock: a record that can't be inspected is an
  // error, never "absent" (AUD-056). The management index goes only once access is disabled.
  const r = terminate(config, m.gid);
  if (!r.disabled) throw Error('Access could not be disabled');
  const removed = rmGone(path.join(mgmtDir(config), mgmtName(config, entHash(config, ref))));
  return r.complete && removed ? {status: 'none'} : {status: 'disabled', cleanup: 'pending'};   // disabled now; cleanup finishes it
}
// Abandon an unsent shop invitation by its verifier (the plugin lost Locker's answer, so it never
// learned the management reference and never sent the email). Deleted at once rather than left to
// expire: an abandoned invitation has no purpose. Only unredeemed invitations; access is never
// touched (that is expire). It is found by its verifier; the invitation holds the keyed hash of its random
// management reference, so both go and nothing extra is stored.
function shopAbandon(config, verifier) {
  if (!/^[a-f0-9]{64}$/.test(String(verifier || ''))) throw Error('Invalid verifier');
  const ir = readIfPresent(inviteFileByVerifier(config, verifier));
  if (ir === null) { if (readIfPresent(setupFile(config, verifier)) !== null) throw Error('Setup in progress: expire it instead'); return {status: 'none'}; }
  let inv = {}; try { inv = JSON.parse(ir); } catch (_) {}
  if (GID_RE.test(String(inv.gid)) && present(path.join(dir(config), inv.gid + '.json'))) throw Error('Already set up: expire it instead');
  if (!rmGone(inviteFileByVerifier(config, verifier))) throw Error('The invitation could not be removed');
  if (inv.eh && !rmGone(path.join(mgmtDir(config), mgmtName(config, inv.eh)))) throw Error('The invitation index could not be removed');
  return {status: 'none'};
}
function managedCancel(config, ref) {
  const m = managed(config, ref); if (!m) return {status: 'none'};
  let g = null; try { g = read(config, m.gid); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (g || readIfPresent(setupFile(config, m.verifier)) !== null) throw Error('Already set up: expire it instead');
  if (!rmGone(inviteFileByVerifier(config, m.verifier))) throw Error('The invitation could not be removed');
  if (!rmGone(path.join(mgmtDir(config), mgmtName(config, entHash(config, ref))))) throw Error('The invitation index could not be removed');
  return {status: 'none'};
}
function info(config, gid) {
  const g = read(config, gid);
  // Only what support needs now: whether it exists and is set up, and its tier. Never how the person
  // authenticates, whether they made a recovery phrase or revocation code, or what they did before.
  return {reference: reference(config, gid), status: usable(g) ? 'active' : 'incomplete', tier: require('./grant-limits').policy(config, gid).tier};   // the authoritative tier (AUD-060)
}
// Remove invitations past their redeem-by date.
// Expired invitations are removed. A claim older than ten minutes was interrupted (a setup that
// finished removes its claim): if its grant exists the claim is simply removed, otherwise the
// invitation is put back so the customer can try again. Run by the server's periodic cleanup.
function cleanupInvites(config) {
  let n = 0; const dirp = invites(config);
  for (const name of fs.readdirSync(dirp)) {
    const f = path.join(dirp, name);
    try {
      const m = /^([a-f0-9]{64})\.json\.[a-f0-9]{12}\.claimed$/.exec(name);
      if (m) {
        if (now() - fs.statSync(f).mtimeMs < 10 * 60000) continue;
        // An interrupted setup: the claim is deleted, never restored; a grant it left behind is burned.
        let c = {}; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) {}
        if (GID_RE.test(String(c.gid))) withGrant(config, c.gid, () => { let g = null; try { g = read(config, c.gid); } catch (_) {} if (g && g.status === 'pending') purgeLocked(config, c.gid); });
        fs.unlinkSync(f); n++; continue;
      }
      const sm = /^([a-f0-9]{64})\.setup$/.exec(name);
      if (sm) {   // a setup marker lives only while its grant is pending
        // A storage error skips the marker; only a marker that was read and names no live setup goes (AUD-056).
        let mk = {}; try { mk = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e && e.code) continue; }
        let g = null; if (GID_RE.test(String(mk.gid))) { try { g = read(config, mk.gid); } catch (e) { if (e && e.code && e.code !== 'ENOENT') continue; } }
        if (!pending(g)) { if (g && g.status === 'pending') withGrant(config, mk.gid, () => purgeLocked(config, mk.gid)); fs.unlinkSync(f); n++; }
        continue;
      }
      if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;   // abandoned temporary files
      if (!(JSON.parse(fs.readFileSync(f, 'utf8')).exp > now() / 1000)) { fs.unlinkSync(f); n++; }
    } catch (_) {}
  }
  return n;
}
// Maintenance: never ends access by age. It removes unreadable grant records, finishes terminations
// interrupted by a crash, and deletes index entries whose access is gone. Each step is isolated.
function cleanupGrants(config) {
  let n = 0;
  for (const gid of list(config)) {
    try { withGrant(config, gid, () => {
      let g = null, damaged = false;
      try { g = read(config, gid); } catch (e) { if (e && e.code) return; damaged = true; }   // a storage error (EIO, EACCES...) leaves it alone until storage recovers (AUD-056)
      // Burned: records that were read but are not a usable grant, and setups never confirmed by their deadline.
      // Active access never ends by age, and never because storage could not be read for a moment.
      if (damaged || (g.status === 'pending' && !pending(g))) { purgeLocked(config, gid); n++; } }); } catch (_) {}
  }
  for (const name of fs.readdirSync(dir(config))) {   // finish interrupted terminations (access is already disabled)
    const m = /^([a-f0-9]{64})\.json\.(purging|cleanup)$/.exec(name);
    if (m) { try { if (terminate(config, m[1]).complete) n++; } catch (_) {} }
  }
  { let names = []; try { names = fs.readdirSync(mgmtDir(config)); } catch (_) {}
    for (const name of names) { const f = path.join(mgmtDir(config), name); try {
      if (name.endsWith('.tmp')) continue;
      let mi = null; try { mi = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) {}
      if (!mi || !/^[a-f0-9]{64}$/.test(String(mi.v)) || !GID_RE.test(String(mi.g))) continue;   // malformed: left for a person to look at, never guessed
      // present() throws on errors, so an index is removed only when everything it names is conclusively gone (AUD-056).
      const alive = present(inviteFileByVerifier(config, mi.v)) || present(setupFile(config, mi.v)) || present(path.join(dir(config), mi.g + '.json')) || present(path.join(dir(config), mi.g + '.json.purging'));
      if (!alive && now() - fs.statSync(f).mtimeMs > 10 * 60000) { fs.unlinkSync(f); n++; } } catch (_) {} } }
  for (const [d, valid] of [[refIndexDir(config), (x) => GID_RE.test(x)], [recDir(config), (x) => GID_RE.test(x)], [revDir(config), (x) => GID_RE.test(x)]]) {
    let names = []; try { names = fs.readdirSync(d); } catch (_) {}
    for (const name of names) {
      const f = path.join(d, name);
      try {
        if (name.endsWith('.tmp')) continue;
        const gid = fs.readFileSync(f, 'utf8').trim();
        if (!valid(gid)) continue;   // malformed: left alone
        if (!present(path.join(dir(config), gid + '.json')) && !present(path.join(dir(config), gid + '.json.purging'))) { fs.unlinkSync(f); n++; }   // only conclusively orphaned
      } catch (_) {}
    }
  }
  // Exclusive ownership and synchronous writes mean these cannot be active at this boundary.
  try { for (const f of temporaryFiles(config)) if (rmGone(f)) n++; } catch (_) {}
  try { for (const f of oldLocks(config)) if (removeOldLock(f)) n++; } catch (_) {}
  // Tier and allowance records left by a setup interrupted before its commit (no grant, no claim).
  const acc = config.access.accounts_dir;
  for (const name of fs.readdirSync(acc)) {
    const m = /^([a-f0-9]{64})\.(limits|quota)$/.exec(name); if (!m) continue;
    const f = path.join(acc, name);
    try {
      if (present(path.join(dir(config), m[1] + '.json')) || present(path.join(dir(config), m[1] + '.json.purging'))) continue;
      if (now() - fs.statSync(f).mtimeMs < 10 * 60000) continue;   // a setup may still be running
      fs.unlinkSync(f); n++;
    } catch (_) {}
  }
  n += require('./quota').sweepFull(config, access());
  return n;
}
function enabled(config) { return !!(config.access && config.access.enabled); }
module.exports = {cancelInvite, managedStatus, managedTier, managedExpire, managedCancel, shopAbandon, confirm, pending, hasRecovery, setRecovery, recoverStart, rekey, setRevocation, revoke, terminate, usable, cleanupGrants, enabled, createInvite, shopInvite, redeem, setup, challenge, answer, sessionOk, info, findByReference, list, cleanupInvites, SHOP_INVITE_MAX_DAYS, CANDIDATES, PICKS};
