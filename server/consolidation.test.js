/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('single Node server without legacy multipart/outbound dependencies',()=>{
 const pkg=require('./package.json');
 for (const name of ['request','tmp','multer']) assert.ok(!Object.hasOwn(pkg.dependencies,name));
 assert.match(pkg.dependencies.busboy,/^1\.\d+\.\d+$/); // pinned exactly
 for(const f of fs.readdirSync(__dirname)) assert.ok(!f.endsWith('.go'));
 const code=fs.readFileSync(path.join(__dirname,'server.js'),'utf8');
 assert.match(code,/busboy = Busboy\(/);
 assert.match(code,/flags: 'wx'/);
 assert.doesNotMatch(code,/require\(['"]request['"]\)|require\(['"]tmp['"]\)/);
});
