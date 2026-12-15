// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const P=require('./provisioning');
test('Nearby signaling is absent from the server and the beta is on by default (operators can turn it off)',()=>{
 const fs=require('node:fs'),path=require('node:path');
 assert.equal(fs.existsSync(path.join(__dirname,'nearby.js')),false);
 assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'server.js'),'utf8'),/\/api\/nearby/);
 assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname,'server.conf.example'))).nearby.enabled,true);   // owner decision 30 Nov 2026: on by default, marked beta
});
test('provisioning keeps no replay records and writes nothing about requests to disk',()=>{
 const fs=require('node:fs'),path=require('node:path');
 assert.equal(P.sealReplay,undefined); assert.equal(P.openReplay,undefined); assert.equal(P.sweep,undefined,'no earlier records exist to clean up');
 assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'provisioning.js'),'utf8'),/writeFileSync|renameSync/,'nothing about requests is written to disk');
});

test('large files: the upload deadline follows the declared size and stays capped', () => {
  const tg = require('./traffic-guard');
  assert.strictEqual(tg.uploadDeadlineSeconds({maximum_file_size: 104857600}), 1800 + 800);
  assert.strictEqual(tg.uploadDeadlineSeconds({maximum_file_size: 2147483648}), 1800 + 16384);
  assert.strictEqual(tg.uploadDeadlineSeconds({maximum_file_size: 2147483648, ddos: {min_upload_bytes_per_second: 16384}}), 21600, 'six-hour default cap');
  assert.strictEqual(tg.uploadDeadlineSeconds({maximum_file_size: 2147483648}, 1048576), 1808, 'a 1 MiB upload gets its own short deadline');
  assert.strictEqual(tg.uploadDeadlineSeconds({maximum_file_size: 1048576}, 99999999999), 1800 + 9, 'a declaration cannot exceed the ceiling');
  assert.throws(() => tg.uploadDeadlineSeconds({maximum_file_size: 1, ddos: {min_upload_bytes_per_second: 1}}));
  const server = {}; tg.applyServerTimeouts(server, {maximum_file_size: 2147483648});
  assert.strictEqual(server.requestTimeout, (1800 + 16384) * 1000);
});
