// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Builds client/js/payments.js (one file, no network access, no eval) from src/.
// Explicit step with the pinned esbuild; never fetches anything.
import {build, version} from 'esbuild';
import {writeFileSync, renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
if (version !== '0.25.12') throw Error('Pinned esbuild 0.25.12 required');
const out = await build({entryPoints: [resolve(here, 'src/index.mjs')], bundle: true, platform: 'browser', format: 'iife', globalName: 'lockerPayments',
  target: 'es2020', minify: false, write: false, legalComments: 'inline', charset: 'utf8', logLevel: 'warning',
  // Split so license tools don't read this line itself as a license tag.
  banner: {js: '/*\n * SPDX-' + 'FileCopyrightText: 2026 Ivy Cyber LLC\n * SPDX-' + 'FileCopyrightText: 2022 Paul Miller (paulmillr.com)\n * SPDX-' + 'License-Identifier: AGPL-3.0-or-later AND MIT\n *\n * PrivacySafe Locker payments core, built from client/payments/src with @noble/hashes,\n * @noble/curves and @scure/base (MIT). Generated: do not edit.\n */'},
  footer: {js: 'if(typeof module!=="undefined"&&module.exports)module.exports=lockerPayments;else if(typeof self!=="undefined")self.lockerPayments=lockerPayments;'}});
const js = out.outputFiles[0].text;
if (/\beval\(|new Function\(|fetch\(|XMLHttpRequest|WebSocket|importScripts/.test(js)) throw Error('Bundle must not contain network or eval calls');
// The extension doesn't show contact cards yet; when it does, add it to
// tools/export-extension-shared.mjs like the Privacy Pass bundle.
const targets = [resolve(here, '../js/payments.js')];
for (const dest of targets) { writeFileSync(dest + '.tmp', js); renameSync(dest + '.tmp', dest); }
console.log('payments.js', js.length, 'bytes ->', targets.length, 'targets');
