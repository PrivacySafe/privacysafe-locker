/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const ALLOWED = new Set(['ident','expires','views','short','short_lookup']);
function acceptField(name, value, prior, info) {
  return ALLOWED.has(name) && !Object.prototype.hasOwnProperty.call(prior, name) &&
    typeof value === 'string' && value.length <= 512 && !(info && info.valueTruncated);
}
module.exports = { acceptField };
