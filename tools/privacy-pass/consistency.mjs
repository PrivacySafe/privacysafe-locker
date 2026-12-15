#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Authorization key-consistency monitor (anonymous upload authorization). Everyone in one 5-minute epoch must receive the same
// issuer keys; individualized keys could single out one visitor's uploads. Uses only public,
// credential-free requests: the issuer directory (/api/access/upload-token) and the upload
// service's epoch digest (/api/upload/epoch). Sends no access code, cookie or token.
//
//   node consistency.mjs [--minutes N] [--every S] [--label NAME] [--save FILE] <base URL> [...]
//   node consistency.mjs --compare FILE FILE [...]
//
// What each mode establishes (the summary at the end says which levels were reached):
//   1. local agreement: each response rebuilds to the digest the upload service publishes;
//   2. consistency over time: one digest per epoch, epochs of exactly 5 minutes, moving only
//      forward in the order they were observed, never served outside their own window;
//   3. several perspectives: two or more base URLs (for example clearnet and onion) saw the
//      same digest for the same epoch;
//   4. independent perspectives: --compare merges files saved with --save on machines on
//      different networks, run by different people if possible.
// None of these proves that the operator cannot show individualized keys to someone who was
// not observed; that needs observers the operator cannot single out (see
// docs/PRIVACY_PASS_DEPLOYMENT.md). Missing, malformed or unavailable evidence is never a pass.
// Exit status 0 only when every sample is valid and consistent; 1 otherwise; 2 on usage errors.
import {readFileSync, writeFileSync} from 'node:fs';
import {digest, canonical, parse} from '../../server/privacy-pass-lab/epoch-manifest.mjs';
import {TTL} from '../../server/privacy-pass-lab/policy.mjs';

const opts = {credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error'};
const MAX = 262144, B64 = /^[A-Za-z0-9_-]+$/, DIGEST = /^[A-Za-z0-9_-]{43}$/;
// A response's Date may lag or lead its window by this much (clock granularity, slow links).
export const GRACE = 10000;

async function body(r, what) {
  if (!r || r.status !== 200) throw Error(what + ' answered ' + (r ? r.status : 'nothing'));
  if (!/^application\/json\b/i.test(r.headers.get('content-type') || '')) throw Error(what + ' is not JSON');
  const t = await r.text(); if (t.length > MAX) throw Error(what + ' is too large');
  try { return JSON.parse(t); } catch { throw Error(what + ' is malformed'); }
}

// One observation: both services must answer validly, or this throws.
export async function sample(base, request = fetch, now = () => Date.now()) {
  const url = new URL(base);
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw Error('base must be an origin, like https://locker.example/');
  const observed = now();
  const r1 = await request(new URL('/api/access/upload-token', url), opts), d = await body(r1, 'issuer directory');
  if (!d || d.mode !== 'private-token' || !d.manifest_window || typeof d.issuer !== 'string' || typeof d.origin !== 'string' ||
      typeof d.challenge !== 'string' || !B64.test(d.challenge) || !Array.isArray(d.classes)) throw Error('no valid split authorization directory at ' + url.origin);
  const ch = Buffer.from(d.challenge, 'base64url'), at = 4 + Buffer.byteLength(d.issuer, 'ascii');
  if (ch[at] !== 32 || ch.length < at + 33) throw Error('malformed challenge at ' + url.origin);
  const w = d.manifest_window;
  const m = {v: 1, issuer: d.issuer, origin: d.origin, context: ch.subarray(at + 1, at + 33).toString('base64url'), not_before: w.not_before,
    not_after: w.not_after, classes: d.classes.map(c => ({cap: c && c.cap, key: c && c.key}))};
  try { parse(canonical(m)); } catch (e) { throw Error('invalid keys or window at ' + url.origin + ': ' + e.message); }
  const r2 = await request(new URL('/api/upload/epoch', url), opts), e = await body(r2, 'upload service epoch digest');
  if (!e || typeof e.digest !== 'string' || !DIGEST.test(e.digest)) throw Error('upload service published no valid digest at ' + url.origin);
  const served = Date.parse(r1.headers.get('date') || '');
  if (!Number.isFinite(served)) throw Error('issuer directory has no Date header at ' + url.origin);
  return {base: url.origin, observed, served, window: [m.not_before, m.not_after], digest: digest(m), published: e.digest, classes: m.classes.length};
}

// Pure check over samples in the order they were observed. Returns a list of problems.
export function judge(samples, ttl = TTL) {
  const problems = [], byWindow = new Map(), lastByBase = new Map();
  if (!samples.length) problems.push('no valid samples');
  for (const s of samples) {
    const tag = (s.label ? s.label + ' ' : '') + s.base;
    if (typeof s.published !== 'string' || !DIGEST.test(s.published)) problems.push(tag + ': no valid digest from the upload service');
    else if (s.published !== s.digest) problems.push(tag + ': directory and upload service disagree for window ' + s.window[0]);
    if (s.window[1] - s.window[0] !== ttl) problems.push(tag + ': window ' + s.window[0] + ' lasts ' + (s.window[1] - s.window[0]) + ' ms, not ' + ttl);
    if (!Number.isFinite(s.served) || s.served < s.window[0] - GRACE || s.served > s.window[1] + GRACE) problems.push(tag + ': served window ' + s.window[0] + ' outside its own time (server time ' + s.served + ')');
    // Progression in observation order, per perspective, before anything is grouped or sorted.
    const last = lastByBase.get(tag);
    if (last && s.window[0] < last.window[0]) problems.push(tag + ': went back from window ' + last.window[0] + ' to ' + s.window[0]);
    if (last && s.window[0] === last.window[0] && s.digest !== last.digest) problems.push(tag + ': window ' + s.window[0] + ' changed keys between requests');
    lastByBase.set(tag, s);
    const seen = byWindow.get(s.window[0]);
    if (seen && seen.digest !== s.digest) problems.push('window ' + s.window[0] + ': ' + seen.tag + ' and ' + tag + ' see different keys');
    if (seen && seen.end !== s.window[1]) problems.push('window ' + s.window[0] + ': two different end times');
    if (!seen) byWindow.set(s.window[0], {digest: s.digest, tag, end: s.window[1], views: new Set([tag])}); else seen.views.add(tag);
  }
  const starts = [...byWindow.keys()].sort((a, b) => a - b);
  for (let i = 1; i < starts.length; i++) {
    if (starts[i] < byWindow.get(starts[i - 1]).end) problems.push('windows ' + starts[i - 1] + ' and ' + starts[i] + ' overlap');
  }
  return [...new Set(problems)];
}

// Which assurance levels the samples reach (only meaningful when judge() found no problems).
export function levels(samples) {
  const windows = new Map(), labels = new Set();
  for (const s of samples) { const t = (s.label ? s.label + ' ' : '') + s.base; (windows.get(s.window[0]) || windows.set(s.window[0], new Set()).get(s.window[0])).add(t); labels.add(s.label || 'this computer'); }
  const shared = [...windows.values()].filter(v => v.size > 1).length;
  return {samples: samples.length, epochs: windows.size, perspectivesPerEpochMax: Math.max(0, ...[...windows.values()].map(v => v.size)),
    sharedEpochs: shared, independentObservers: labels.size};
}

export function summary(samples, problems, incomplete) {
  if (problems.length || incomplete) return 'Result: INCONSISTENT OR INCOMPLETE (not a pass)';
  const l = levels(samples), out = ['Result: consistent within what was observed:',
    '  local agreement (directory matches the published digest): yes, ' + l.samples + ' samples',
    '  consistency over time: ' + l.epochs + ' epoch(s)' + (l.epochs < 2 ? ' (run longer than 5 minutes to see an epoch change)' : ''),
    '  several perspectives on the same epoch: ' + (l.sharedEpochs ? 'yes, ' + l.sharedEpochs + ' epoch(s), up to ' + l.perspectivesPerEpochMax + ' views' : 'no'),
    '  independent observers (--compare): ' + (l.independentObservers > 1 ? l.independentObservers : 'no, one computer'),
    '  not established: that visitors who were not observed get the same keys (a dishonest operator could single them out)'];
  return out.join('\n');
}

async function main(argv) {
  let minutes = 0, every = 30, label = '', save = '', compare = false; const args = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--minutes') minutes = Number(argv[++i]);
    else if (argv[i] === '--every') every = Number(argv[++i]);
    else if (argv[i] === '--label') label = String(argv[++i] || '');
    else if (argv[i] === '--save') save = String(argv[++i] || '');
    else if (argv[i] === '--compare') compare = true;
    else args.push(argv[i]);
  }
  if (compare) {
    if (args.length < 1) { console.error('Usage: node consistency.mjs --compare FILE [FILE ...]'); return 2; }
    let samples = [], incomplete = false;
    for (const f of args) {
      let j; try { j = JSON.parse(readFileSync(f, 'utf8')); } catch { console.log('UNREADABLE ' + f); incomplete = true; continue; }
      if (!j || !Array.isArray(j.samples) || j.incomplete !== false) { console.log('INCOMPLETE ' + f); incomplete = true; }
      samples = samples.concat((j && j.samples || []).map(s => ({...s, label: s.label || f})));
    }
    // Different files are different observers; within each file, order is the observation order.
    const problems = judge(samples);
    for (const p of problems) console.log('INCONSISTENT ' + p);
    console.log(summary(samples, problems, incomplete));
    return problems.length || incomplete ? 1 : 0;
  }
  if (!args.length || !(minutes >= 0) || !(every >= 5) || label.length > 64) { console.error('Usage: node consistency.mjs [--minutes N] [--every S] [--label NAME] [--save FILE] <base URL> [...]'); return 2; }
  const samples = [], printed = new Set(), end = Date.now() + minutes * 60000; let incomplete = false;
  for (;;) {
    for (const b of args) {
      try {
        const s = await sample(b); if (label) s.label = label; samples.push(s);
        const key = s.base + ' ' + s.window[0];
        if (!printed.has(key)) { printed.add(key); console.log(new Date(s.window[0]).toISOString() + '  ' + s.digest + '  ' + s.classes + ' classes  ' + s.base); }
      } catch (e) { console.log('UNCHECKED ' + b + ': ' + (e && e.message || 'error')); incomplete = true; }
    }
    if (Date.now() >= end) break;
    await new Promise(r => setTimeout(r, every * 1000));
  }
  const problems = judge(samples);
  for (const p of problems) console.log('INCONSISTENT ' + p);
  if (save) writeFileSync(save, JSON.stringify({v: 1, incomplete: incomplete || problems.length > 0, samples}) + '\n');
  console.log(summary(samples, problems, incomplete));
  return problems.length || incomplete ? 1 : 0;
}
if (import.meta.url === 'file://' + process.argv[1]) process.exit(await main(process.argv.slice(2)));
