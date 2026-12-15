// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// This repository is the authority for what the browser extension shares with the website:
// the PLK3 encryption worker, the interface text (17 languages) and the store listings.
// Writes them into an extension source tree, with shared/SHARED_MANIFEST.json recording each
// file's SHA-256, so the extension can check its copies on its own and this repository's
// client/js/extension-sync.test.js can detect divergence. No network access.
//   node tools/export-extension-shared.mjs [../privacysafe-locker-extension]
import {readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build, locales} from './build-extension-strings.mjs';
const core = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function sharedFiles() {
  const files = {'js/strings.js': build(), 'crypto/encryption.js': readFileSync(join(core, 'client/js/encryption.js'), 'utf8'), 'js/private-upload.mjs': readFileSync(join(core, 'client/js/private-upload.mjs'), 'utf8')};
  const bundle=join(core,'client/js/privacy-pass-bundle.mjs');
  if(existsSync(bundle))files['js/privacy-pass-bundle.mjs']=readFileSync(bundle,'utf8');
  for (const [dir, body] of Object.entries(locales())) files['_locales/' + dir + '/messages.json'] = body;
  return files;
}
export function manifest(files) {
  const version = JSON.parse(readFileSync(join(core, 'server/package.json'), 'utf8')).version;
  const hashes = Object.fromEntries(Object.keys(files).sort().map(f => [f, createHash('sha256').update(files[f]).digest('hex')]));
  return JSON.stringify({source: 'privacysafe-locker', source_version: version, algorithm: 'sha256', files: hashes}, null, 2) + '\n';
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const ext = resolve(process.argv[2] || join(core, '..', 'privacysafe-locker-extension'));
  if (!existsSync(join(ext, 'manifest.json'))) { console.error('Not an extension source tree: ' + ext); process.exit(2); }
  const files = sharedFiles();
  const stale=join(ext,'js/privacy-pass-bundle.mjs');if(!Object.hasOwn(files,'js/privacy-pass-bundle.mjs')&&existsSync(stale))unlinkSync(stale);
  for (const [f, body] of Object.entries(files)) { mkdirSync(dirname(join(ext, f)), {recursive: true}); writeFileSync(join(ext, f), body); }
  mkdirSync(join(ext, 'shared'), {recursive: true}); writeFileSync(join(ext, 'shared', 'SHARED_MANIFEST.json'), manifest(files));
  console.log('Exported', Object.keys(files).length, 'shared files and shared/SHARED_MANIFEST.json to', ext);
}
