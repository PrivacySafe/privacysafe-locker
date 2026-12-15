/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const security = require('./security');
const {limits} = require('./size-policy');

test('only namespaced locators pass; raw locators and malformed paths do not', () => {
  for (const id of ['ABCDEFGHIJKLMNOPQRSTUV', 'abcdefghijklmnopqrstuv', '0123456789_-abcdefghij']) {
    assert.equal(id.length, 22);
    assert.equal(security.validIdent(id), false, id);
    assert.equal(security.validIdent('n1-00005000-'+'A'.repeat(22)+'.'+id), true, id);
  }
  for (const id of ['abcdefghijklmnopq.html', '../abcdefghijklmnopqr', 'abcdefghijklmnopqr.svg',
    'abcdefghijklmnopqr%2f', 'abcdefghijklmnopqr/a', 'short', '', null, 123]) {
    assert.equal(security.validIdent(id), false, String(id));
  }
});

test('download response headers forbid active content', () => {
  const headers = {};
  security.setDownloadHeaders({setHeader: (k, v) => { headers[k] = v; }});
  assert.equal(headers['Content-Type'], 'application/octet-stream');
  assert.equal(headers['Content-Disposition'], 'attachment');
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.match(headers['Content-Security-Policy'], /sandbox/);
});


test('delete key format and configuration fail closed', () => {
  assert.equal(security.validDeleteKey('a'.repeat(64)), true);
  assert.equal(security.validDeleteKey('a'.repeat(63)), false);
  assert.equal(security.validDeleteKey('Z'.repeat(64)), false);
  const config = {maximum_file_size: 26000000, delete_key: ''};
  assert.throws(() => security.validateConfiguration(config), /delete_key/);
  config.delete_key = 'a'.repeat(64);
  assert.doesNotThrow(() => security.validateConfiguration(config));
  config.maximum_file_size = -1;
  assert.throws(() => security.validateConfiguration(config), /maximum_file_size/);
});

test('advertised MB limit must allow next MB plaintext and encrypted overhead',()=>{
  const c={delete_key:'a'.repeat(64),maximum_file_size:limits(64,'MB').maxCipher,maximum_plaintext_file_size:65*1048576,display_file_size:{value:64,unit:'MB'}};   // binary: 1 MB = 1,048,576 bytes
  assert.doesNotThrow(()=>security.validateConfiguration(c));
  c.maximum_plaintext_file_size=64*1048576;
  assert.throws(()=>security.validateConfiguration(c),/display_file_size/);
  c.maximum_plaintext_file_size=65*1048576;c.maximum_file_size=65*1048576+10000;
  assert.throws(()=>security.validateConfiguration(c),/display_file_size/);
});

test('displayed units MB, KB and B require next-unit plaintext ceiling and separate ciphertext allowance',()=>{
  for(const [unit,scale] of [['MB',1048576],['KB',1024],['B',1]]){   // binary units
    const c={delete_key:'a'.repeat(64),
      maximum_plaintext_file_size:65*scale,maximum_file_size:limits(64,unit).maxCipher,
      display_file_size:{value:64,unit}};
    assert.doesNotThrow(()=>security.validateConfiguration(c));
    c.maximum_plaintext_file_size--;
    assert.throws(()=>security.validateConfiguration(c),/display_file_size/);
    c.maximum_plaintext_file_size++;
    c.display_file_size.unit='bogus';
    assert.throws(()=>security.validateConfiguration(c),/display_file_size/);
  }
});


test('GB display rounds up plaintext by exactly a tenth of a GB, never by one GB',()=>{
  const c={delete_key:'a'.repeat(64),
    maximum_plaintext_file_size:1073741824+107374182,maximum_file_size:limits(1,'GB').maxCipher,
    display_file_size:{value:1,unit:'GB'}};
  assert.doesNotThrow(()=>security.validateConfiguration(c));
  c.maximum_plaintext_file_size=2*1073741824;
  assert.throws(()=>security.validateConfiguration(c),/maximum_plaintext_file_size|display_file_size/);
  c.maximum_plaintext_file_size=1073741824+107374181;
  assert.throws(()=>security.validateConfiguration(c),/display_file_size/);
});

test('exact per-unit rounding and PLK3 overhead including byte scale',()=>{
  for (const [unit, value, plain, base] of [
    ['B',64,65,66],['KB',64,65*1024,66*1024],
    ['MB',64,65*1048576,66*1048576],['MB',100,101*1048576,102*1048576],
    ['GB',1,1073741824+107374182,1073741824+2*107374182]]) {   // binary units
    const l=limits(value,unit);
    assert.equal(l.maxPlain,plain);
    assert.equal(l.maxCipher,require('./size-policy').paddedSize(plain)+l.overhead);
    assert.equal(l.overhead,4136+16*Math.ceil(l.padded/1048576));
    const c={delete_key:'a'.repeat(64),
      maximum_plaintext_file_size:plain,maximum_file_size:l.maxCipher,
      display_file_size:{value,unit}};
    assert.doesNotThrow(()=>security.validateConfiguration(c));
    c.maximum_file_size--;
    assert.throws(()=>security.validateConfiguration(c),/display_file_size/);
  }
});

test('there are no legacy size settings: display_file_size_mb is refused', () => {
  const ok = require('./size-policy').limits(100, 'MB');
  assert.throws(() => security.validateConfiguration({delete_key: 'a'.repeat(64), display_file_size_mb: 100, maximum_plaintext_file_size: ok.maxPlain, maximum_file_size: ok.maxCipher}), /not supported/);
  assert.strictEqual(require('./size-policy').upgradeLegacy, undefined);
});
