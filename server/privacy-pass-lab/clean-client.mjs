// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Returns the trees to the source-only configuration: removes the generated bundle from the
// web client and the extension, and the license texts only the bundle needs.
import {rmSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {remove} from './bundle-licenses.mjs';
const lab = dirname(fileURLToPath(import.meta.url));
for (const p of ['../../client/js/privacy-pass-bundle.mjs', '../../../privacysafe-locker-extension/js/privacy-pass-bundle.mjs']) rmSync(resolve(lab, p), {force: true});
remove();
console.log('Privacy Pass bundle and its license texts removed');
