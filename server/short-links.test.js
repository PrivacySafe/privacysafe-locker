/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const sl=require('./short-links');
test('optional self-hosted short alias stores only an object identifier, never a key',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'locker-sh-'));
  try {const c={public_origin:'https://privacysafe.locker',short_links:{enabled:true,domain:'short.example.org'},path:{short_links:path.join(dir,'short'),store: path.join(dir, 'store'),client:path.join(dir,'client'),reservations:path.join(dir,'res'),temp:path.join(dir,'tmp')}};
  fs.mkdirSync(c.path.short_links);sl.validate(c); const ident='n1-00005000-'+'A'.repeat(22)+'.'+'abcdefghijklmnopqrstuv';
  const code=sl.create(c,ident);assert.match(code,/^[A-Za-z0-9_-]{16}$/);
  assert.equal(sl.resolve(c,code),ident);assert.equal(sl.matchesHost(c,'short.example.org'),true);assert.equal(sl.matchesHost(c,'attacker.invalid'),false);
  assert.equal(fs.readFileSync(path.join(c.path.short_links,code),'utf8'),ident+'\n');
  assert.equal(sl.resolve(c,'../../passwd'),null);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
