/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),limits=require('./upload-limit');
test('per-account upload attempts receive 429 without affecting other accounts',()=>{
 const mw=limits.create({upload_rate_limit:{max_requests:2,window_seconds:60}},r=>r.account);
 function attempt(account){const r={account,ip:'127.0.0.1'},headers={};const res={setHeader:(k,v)=>headers[k]=v,status(n){this.code=n;return this},json(body){this.body=body;return this}};let next=false;mw(r,res,()=>next=true);return {next,code:res.code,headers};}
 assert.equal(attempt('a@example.org').next,true);assert.equal(attempt('a@example.org').next,true);
 assert.equal(attempt('a@example.org').code,429);assert.equal(attempt('b@example.org').next,true);
});
test('invalid rate limit configuration fails closed',()=>{
 assert.throws(()=>limits.validate({upload_rate_limit:{max_requests:0}}));
 assert.throws(()=>limits.validate({upload_rate_limit:{window_seconds:0}}));
});
