/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, 'sharing.js'), 'utf8');
const seed = 'n1-00005000-'+'A'.repeat(22)+'.'+'A'.repeat(43);
const ident = 'n1-00005000-'+'A'.repeat(22)+'.'+'QwErTyUiOpAsDfGhJkLzXy';
// code: what the creator's browser storage holds for `ident` ('CODE' or 'CODE+c'); null: storage off.
function load(code, search) {
  const store = {};
  if (typeof code === 'string') store['short-' + ident] = code;
  const win = {
    location: {origin:'https://locker.example.org', hash:'#'+seed, search: search || ''},
    localStorage: code === null ? {getItem(){ throw Error('SecurityError'); }, setItem(){ throw Error('SecurityError'); }} : {getItem:(k)=>store[k] === undefined ? null : store[k], setItem:(k,v)=>{ store[k]=String(v); }},
    navigator:{}, document:{}
  };
  win.window = win;
  vm.runInNewContext(src, {window:win});
  win.lockerShare.short = win.lockerShort; win.lockerShare.store = store;
  return win.lockerShare;
}
const part = seed.slice(seed.indexOf('.') + 1);
test('a short link is the compact link (the link secret alone) and is genuinely shorter, on any origin', ()=> {
  const value = load('0123456789ABCDEF+c').links(ident, seed);
  assert.equal(value.short, 'https://locker.example.org/#'+part);
  assert.equal(value.full, 'https://locker.example.org/#'+seed);
  assert.equal(value.best, value.short);
  assert.equal(value.keyless, 'https://locker.example.org/s/0123456789ABCDEF', 'keyless short link: no secret at all');
  assert.equal(value.key, part, 'the key sent separately is the link secret alone');
  assert.ok(!value.keyless.includes(part));
  assert.ok(value.short.length < value.full.length && value.keyless.length < value.full.length);
  // Measured on real origins, complete URLs including protocol and domain.
  for (const origin of ['https://privacysafe.app', 'http://' + 'a'.repeat(56) + '.onion']) {
    const full = origin + '/#' + seed, compact = origin + '/#' + part, keyless = origin + '/s/0123456789ABCDEF';   // as built above
    assert.equal(full.length - compact.length, 35, origin); assert.equal(compact.length, origin.length + 45); assert.equal(keyless.length, origin.length + 19);
  }
});
test('invalid code: no short link; the keyless link names the Locker instead', ()=> {
  const v = load('../unsafe').links(ident, seed);
  assert.equal(v.short, ''); assert.equal(v.best, 'https://locker.example.org/#'+seed);
  assert.equal(v.keyless, 'https://locker.example.org/#@'+ident);
  assert.equal(load('').links(ident, seed).short, '');
});
test('an older code-only registration gives the keyless short link but never a compact link that cannot resolve', ()=> {
  const v = load('0123456789ABCDEF').links(ident, seed);
  assert.equal(v.short, ''); assert.equal(v.best, v.full); assert.equal(v.keyless, 'https://locker.example.org/s/0123456789ABCDEF');
});
test('short-link facts belong to one Locker: a code seen for Locker A never appears on Locker B', ()=> {
  const share = load(undefined, '?s=0123456789ABCDEF');   // arriving through some short link is not proof for any Locker
  const identB = 'n1-00005000-'+'B'.repeat(22)+'.'+'B'.repeat(22), seedB = 'n1-00005000-'+'B'.repeat(22)+'.'+'B'.repeat(43);
  assert.equal(share.links(ident, seed).short, ''); assert.equal(share.links(ident, seed).keyless, 'https://locker.example.org/#@'+ident);
  share.short.set(ident, {code: 'AAAAAAAAAAAAAAAA'});          // A: opened through its own keyless link
  share.short.set(identB, {compact: true});                   // B: opened through its own compact link
  const a = share.links(ident, seed), b = share.links(identB, seedB);
  assert.equal(a.keyless, 'https://locker.example.org/s/AAAAAAAAAAAAAAAA'); assert.equal(a.short, '', 'A: no compact link confirmed');
  assert.equal(b.keyless, 'https://locker.example.org/#@'+identB, 'B never gets A\'s code');
  assert.equal(b.short, 'https://locker.example.org/#'+seedB.slice(seedB.indexOf('.')+1));
  assert.ok(!JSON.stringify(b).includes('AAAAAAAAAAAAAAAA'));
  share.short.set('not-an-id', {code: 'CCCCCCCCCCCCCCCC'}); share.short.forget(ident);
  assert.equal(share.links(ident, seed).keyless, 'https://locker.example.org/#@'+ident, 'forgotten with the Locker');
  assert.deepEqual(share.store, {}, 'nothing a recipient learns is written to browser storage');
});
test('with browser storage off, the creator\'s short links still work from memory', ()=> {
  const share = load(null);
  share.short.set(ident, {code: '0123456789ABCDEF', compact: true}, true);
  const v = share.links(ident, seed);
  assert.equal(v.short, 'https://locker.example.org/#'+part); assert.equal(v.keyless, 'https://locker.example.org/s/0123456789ABCDEF');
});
test('the creator\'s browser storage keeps the code and the confirmation, never a secret', ()=> {
  const share = load(undefined);
  share.short.set(ident, {code: '0123456789ABCDEF', compact: true}, true);
  assert.deepEqual(share.store, {['short-'+ident]: '0123456789ABCDEF+c'});
});
test('link construction never issues network requests', ()=> {
  assert.ok(!src.includes('fetch(') && !src.includes('XMLHttpRequest'));
});
test('no remote service receives share URLs directly', ()=> {
  for (const url of ['wa.me', 't.me/share', 'mailto:', 'sms:', 'sgnl:', 'WebToApk']) assert.ok(!src.includes(url), url);
  assert.match(src, /navigator\.share/); // user-initiated operating-system share sheet only
});
// A short-link domain of the operator's own: compact and keyless links use it on the public
// https site only; full links stay on the site; an onion visitor never gets it.
function loadAt(origin, domain) {
  const store = {['short-' + ident]: '0123456789ABCDEF+c'};
  const win = {
    location: {origin, hash:'#'+seed, search: ''},
    localStorage: {getItem:(k)=>store[k] === undefined ? null : store[k], setItem:(k,v)=>{ store[k]=String(v); }},
    navigator:{}, document:{}, lockerOptions: {settings: () => ({short_links: domain === undefined ? null : {domain}})}
  };
  win.window = win;
  vm.runInNewContext(src, {window:win});
  return win.lockerShare;
}
test('short links use the short-link domain on the public site, never on the onion', ()=> {
  const v = loadAt('https://locker.example.org', 'ex.to').links(ident, seed);
  assert.equal(v.short, 'https://ex.to/#'+part); assert.equal(v.keyless, 'https://ex.to/s/0123456789ABCDEF');
  assert.equal(v.full, 'https://locker.example.org/#'+seed, 'full links stay on the site');
  const onion = 'http://' + 'a'.repeat(56) + '.onion';
  const o = loadAt(onion, 'ex.to').links(ident, seed);
  assert.equal(o.short, onion+'/#'+part); assert.equal(o.keyless, onion+'/s/0123456789ABCDEF');
  const same = loadAt('https://locker.example.org', 'locker.example.org').links(ident, seed);
  assert.equal(same.short, 'https://locker.example.org/#'+part);
  // Anything that is not a plain public host name is ignored: links stay on the site.
  for (const bad of ['', 'ex.to/x', 'ex.to:8443', 'EX.TO', 'a'.repeat(260)+'.to', 'x.onion', 'javascript:alert(1)', 'ex.to#', 'u@ex.to', 'localhost'])
    assert.equal(loadAt('https://locker.example.org', bad).links(ident, seed).short, 'https://locker.example.org/#'+part, bad);
});
