// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// License texts that must travel with the generated Privacy Pass bundle (REUSE 3.3).
// install() runs with build-client.mjs; remove() runs before a source-only package is made
// and deletes only the texts install() wrote, matched by content.
import {existsSync, readFileSync, writeFileSync, unlinkSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const lab = dirname(fileURLToPath(import.meta.url)), core = resolve(lab, '../..'), ext = resolve(core, '../privacysafe-locker-extension');
const BSD2 = `Copyright (c) <year> <owner>

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`;
function texts() {
  const read = p => { if (!existsSync(p)) throw Error('License text unavailable: ' + p); return readFileSync(p, 'utf8'); };
  return {'0BSD': read(resolve(lab, 'vendor/privacypass-ts-0.9.0/node_modules/tslib/LICENSE.txt')), 'MPL-2.0': read('/usr/share/common-licenses/MPL-2.0'),
    'BSD-2-Clause': BSD2, 'Apache-2.0': read(resolve(core, 'LICENSES/Apache-2.0.txt')), 'MIT': read(resolve(core, 'LICENSES/MIT.txt')), 'BSD-3-Clause': read(resolve(core, 'LICENSES/BSD-3-Clause.txt'))};
}
const NEEDED = ['0BSD', 'MPL-2.0', 'BSD-2-Clause', 'Apache-2.0', 'MIT', 'BSD-3-Clause'];
const trees = () => [core, ...(existsSync(resolve(ext, 'manifest.json')) ? [ext] : [])];
export function install() {
  const t = texts();
  for (const tree of trees()) for (const id of NEEDED) { const p = resolve(tree, 'LICENSES', id + '.txt'); if (!existsSync(p)) writeFileSync(p, t[id], {flag: 'wx'}); }
}
export function remove() {
  let t; try { t = texts(); } catch { t = null; }
  for (const tree of trees()) for (const id of NEEDED) {
    const p = resolve(tree, 'LICENSES', id + '.txt');
    if (!existsSync(p)) continue;
    const original = (id === 'Apache-2.0' || id === 'MIT' || id === 'BSD-3-Clause') && tree === core;  // canonical texts the core already uses
    if (!original && t && readFileSync(p, 'utf8') === t[id]) unlinkSync(p);
  }
}
