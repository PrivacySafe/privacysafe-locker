/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC */
/* SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=(p)=>fs.readFileSync(path.join(root,p),'utf8');
const XC=require(require('node:path').join(__dirname,'..','tools','extension-dir.js'));
test('site loads only local active assets and has no external connections',()=>{
 const html=read('client/index.html'), security=require('./security');
 assert.doesNotMatch(html,/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i);
 assert.match(security.appPolicy({}),/connect-src 'self'/);
 assert.match(security.appPolicy({}),/script-src 'self'/);
 assert.match(html,/<meta content="no-referrer" name="referrer"/);
});
test('no embedded hosted APIs, analytics, or direct third-party link sharing',()=>{
 const js=read('client/js/sharing.js'), server=read('server/server.js');
 assert.doesNotMatch(js,/wa\.me|t\.me\/share|WebToApk|mailto:|sms:|sgnl:\/\//);
 // The one https:// in sharing.js is the operator's own short-link domain (settings.json).
 assert.strictEqual(js.split("'https://' + d").length, 2);
 assert.doesNotMatch(js.replace("'https://' + d", ''),/https?:\/\//);
 assert.doesNotMatch(server,/cloudflare|plausible|fetch\(|https\.request|https\.get/i);
 assert.doesNotMatch(read('client/js/main.js'),/\$\('#footer'\)\.html\(/);
 assert.doesNotMatch(read('install.py'),/--metrics|--analytics|--cloudflare/);
});
test('links use the visited origin, or the server\'s own short-link domain on the public https site only',()=>{
 const js=read('client/js/sharing.js');
 assert.match(js,/var origin = global\.location\.origin,/);
 for (const form of ["origin + '/#' + seed", "short0 + '/#' + part", "short0 + '/s/' + code", "origin + '/#@' + ident"]) assert.ok(js.includes(form), form);
 // The short domain comes only from this server's settings, never for an onion visitor.
 assert.match(js,/s\.short_links && s\.short_links\.domain/);
 assert.match(js,/\\\.onion\$\/i\.test\(m\[1\]\)/);
 assert.doesNotMatch(js,/lockerShortDomain/);
});
test('the extension requests per-host consent and never gets browsing access',{skip:XC.SKIP},()=>{
 const m=JSON.parse(fs.readFileSync(XC.ext('manifest.json'),'utf8'));
 assert.equal(m.host_permissions,undefined);
 assert.equal(m.content_scripts,undefined);
 assert.equal(m.externally_connectable,undefined);
 assert.ok(m.optional_host_permissions.includes('https://*/*'));
 assert.match(m.content_security_policy.extension_pages,/script-src 'self'/);
});
