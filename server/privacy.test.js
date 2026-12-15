/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const code=f=>fs.readFileSync(path.join(root,f),'utf8');
test('never put deletion secrets in URL or accepted GET route',()=>{
 const server=code('server/server.js'),ui=code('client/js/download.js');
 assert.match(server,/app\.post\('\/del'/);
 assert.doesNotMatch(server,/app\.get\('\/del'/);
 assert.doesNotMatch(ui,/del\?delkey=/);
 assert.match(ui,/method: 'POST'/);
 assert.match(ui,/JSON\.stringify\(\{ident:ident,delkey:delkey\}\)/);
});
test('no share-fragment logging, no direct sender tracking',()=>{
 const ui=code('client/js/download.js');
 assert.doesNotMatch(ui,/console\.log\(contentroot\)/);
 const server=code('server/server.js'),meta=code('server/locker-meta.js');
 assert.doesNotMatch(server,/fields\.owner|limits\.created_at/);
 assert.deepEqual(Object.keys(require('./locker-meta').fromRequest({lifecycle:{retention_seconds:3600},maximum_file_size:1024},{},Date.now())).sort(),['expires','opened','views']);
 assert.doesNotMatch(meta,/\b(uploader_email|uploader_id|created_at)\s*:/);
});
test('application has no metrics adapter or installer telemetry option',()=>{
 assert.doesNotMatch(code('client/index.html'),/metrics-config|js\/metrics\.js/);
 assert.doesNotMatch(code('install.py'),/--metrics|--matomo|--metrics-endpoint/);
 assert.doesNotMatch(code('deploy/docker-compose.yml'),/metrics-config/);
 assert.doesNotMatch(require('./security').appPolicy({}),/https:\/\/.*connect-src/);
 const conf=JSON.parse(code('server/server.conf.example'));
 assert.doesNotMatch(code('server/server.js'),/api\.cloudflare\.com|cf_invalidate/);
 assert.equal(conf['cloudflare-cache-invalidate'],undefined);
 assert.equal(conf.short_links.enabled,false);
 assert.match(code('install.py'),/short_enabled = not a\.disable_short_links/);
});
