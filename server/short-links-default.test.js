/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Short links are on by default; an explicit choice in an existing configuration is kept. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const {init_defaults} = require('./server');
function config(extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-short-default-'));
  return Object.assign({delete_key: crypto.randomBytes(32).toString('hex'), maximum_file_size: 1048576, access: {enabled: false},
    path: {store: path.join(dir, 'store'), client: path.join(__dirname, '..', 'client')}, public_origin: 'https://Locker.Example.test'}, extra);
}
test('a configuration without the key gets short links on, on its own host', () => {
  const c = config(); init_defaults(c);
  assert.deepEqual(c.short_links, {enabled: true, domain: 'locker.example.test'});
});
test('an explicit choice from an existing installation is kept on upgrade', () => {
  const off = config({short_links: {enabled: false, domain: 'locker.example.test'}}); init_defaults(off);
  assert.equal(off.short_links.enabled, false);
  const on = config({short_links: {enabled: true, domain: 's.example.test'}}); init_defaults(on);
  assert.deepEqual(on.short_links, {enabled: true, domain: 's.example.test'});
});
test('the installer writes short links on unless told otherwise', () => {
  const {execFileSync} = require('node:child_process');
  for (const [args, want] of [[[], true], [['--disable-short-links'], false]]) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-short-gen-'));
    execFileSync('python3', [path.join(__dirname, '..', 'install.py'), '--non-interactive', '--mode', 'native', '--webserver', 'nginx', '--domain', 'locker.example.test', '--output', out + '/g', ...args], {stdio: 'ignore'});
    assert.equal(JSON.parse(fs.readFileSync(out + '/g/config/server.conf', 'utf8')).short_links.enabled, want, args.join(' '));
    fs.rmSync(out, {recursive: true});
  }
});
