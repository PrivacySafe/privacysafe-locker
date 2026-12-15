// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Cross-component tests (site and extension encrypt and decrypt the same format, share the
// same link and access-code rules) need the extension's source tree. It is found at
// LOCKER_EXTENSION_DIR, or as the sibling folder ../privacysafe-locker-extension. When it is
// absent (this repository published alone) those tests are skipped with this reason.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const EXT = process.env.LOCKER_EXTENSION_DIR || path.join(__dirname, '..', '..', 'privacysafe-locker-extension');
const HAVE_EXT = fs.existsSync(path.join(EXT, 'manifest.json'));
const SKIP = HAVE_EXT ? false : 'cross-component: extension source not found (set LOCKER_EXTENSION_DIR or place privacysafe-locker-extension beside this repository)';
module.exports = {EXT, HAVE_EXT, SKIP, ext: (p) => path.join(EXT, p)};
