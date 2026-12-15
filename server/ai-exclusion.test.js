/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ai = require('./ai-exclusion');
const names = require('./ai-agent-names.json');
test('all supplied agent names, including punctuation and mixed case, match', () => {
    for (const name of names.filter(n => !n.startsWith('__usage_'))) {
        assert.ok(ai.blocked('Mozilla/5.0 (compatible; '+name.toUpperCase()+'/1.0)'),name);
    }
});
test('ordinary browsers, Tor, CLI and integrations are not categorically blocked', () => {
    for (const ua of ['Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36','curl/8.5.0','WordPress/6.8','Decode/1.0',undefined]) assert.equal(ai.blocked(ua),false,ua);
});
function run(url,ua) {
    const result={headers:{},next:false};
    const res={setHeader(k,v){result.headers[k]=v;},status(n){result.status=n;return this;},type(){return this;},send(s){result.body=s;return this;}};
    ai.middleware({path:url,get(){return ua;}},res,()=>{result.next=true;}); return result;
}
test('blocked agents never reach content or state-changing endpoints',()=>{
    for (const url of ['/','/s/secret','/store/secret','/up','/access/challenge','/nearby/send','/settings.json']) {
        const r=run(url,'GPTBot/1.0'); assert.equal(r.status,403); assert.equal(r.next,false); assert.equal(r.headers['Cache-Control'],'no-store'); assert.match(r.headers['X-Robots-Tag'],/nosnippet/);
    }
});
test('robots policy is discoverable by blocked agents and excludes every crawler',()=>{
    assert.equal(run('/robots.txt','GPTBot').next,true);
    const body=fs.readFileSync(path.join(__dirname,'../client/robots.txt'),'utf8');
    // Search engines: the public About page only. AI agents: nothing (their group above disallows /).
    assert.match(body,/User-agent: \*\nAllow: \/about\/\nAllow: \/sitemap\.xml\nAllow: \/llms\.txt\nDisallow: \/\n/);
    assert.match(body,/User-agent: ZanistaBot\nAllow: \/llms\.txt\nDisallow: \/\n/);
    assert.equal(run('/llms.txt','GPTBot').next,true,'the plain summary is readable by agents');
    assert.equal(run('/about/','GPTBot').status,403,'nothing else is');
    for (const name of names) assert.ok(body.includes('User-agent: '+name+'\n'),name);
});
test('middleware precedes short links, download counters and static serving',()=>{
    const body=fs.readFileSync(path.join(__dirname,'server.js'),'utf8');
    const i=body.indexOf("app.use(require('./ai-exclusion').middleware)"); assert.ok(i>=0);
    for(const route of ["app.get('/s/", "app.get('/store/", 'express.static(config.path.client', 'access.install(app, config)']) assert.ok(body.indexOf(route)>i,route);
});
test('AI permissions are denied in server and primary reverse proxy policy',()=>{
    for(const file of ['security.js','../deploy/webservers/nginx.conf.template','../deploy/webservers/apache.conf.template']) {
        const body=fs.readFileSync(path.join(__dirname,file),'utf8');
        for(const api of ['language-model','summarizer','writer','rewriter','proofreader','translator','language-detector']) assert.ok(body.includes(api+'=()'),file+': '+api);
    }
});
