/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const names = require('./ai-agent-names.json');
// Product boundaries prevent e.g. Code from matching an unrelated longer word.
// Policy-only REP tokens are not actual HTTP agent names.
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = new RegExp('(?:^|[^a-z0-9_])(?:' + names.filter(s => !s.startsWith('__usage_')).map(escape).join('|') + ')(?:$|[^a-z0-9_])', 'i');
const robots = 'noindex, nofollow, noarchive, nocache, nosnippet, noimageindex, noai, noimageai';
function blocked(ua) { return typeof ua === 'string' && pattern.test(ua); }
function middleware(req,res,next) {
    res.setHeader('X-Robots-Tag', robots);
    // Always allow discovery of the exclusion policy itself, never consume views for rejected requests.
    // robots.txt and llms.txt are how agents learn the policy: always readable.
    if (req.path !== '/robots.txt' && req.path !== '/llms.txt' && blocked(req.get('User-Agent'))) {
        res.setHeader('Cache-Control','no-store');
        return res.status(403).type('text/plain').send('Forbidden');
    }
    next();
}
module.exports = {blocked,middleware,robots};
