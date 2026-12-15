/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./contact-card.js');

const ATTACKS = ['<script>alert(1)</script>', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', '"><img src=x onerror=alert(1)>',
  'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', '\u202Eexe.jpg', 'a\u0000b', '{{constructor.constructor("alert(1)")()}}',
  '../../etc/passwd', 'https://evil.example/@x', 'user@evil.example"><svg/onload=alert(1)>', '%3Cscript%3E', '\' onmouseover=\'alert(1)'];

test('every service accepts its usual forms, including pasted profile links', () => {
  const ok = {
    email: [['Alex@Example.org', 'Alex@Example.org'], ['mailto:a@b.co', 'a@b.co']],
    phone: [['+1 (555) 010-0199', '+15550100199'], ['tel:+44 20 7946 0958', '+442079460958']],
    website: [['privacysafe.net', 'https://privacysafe.net/'], ['https://example.org/about?x=1', 'https://example.org/about?x=1']],
    psafe: [['alex @ privacysafe.example', 'alex@privacysafe.example']],
    signal: [['+1 (555) 010-0199', '+15550100199'], ['alex.42', 'alex.42']],
    radar: [['+1 (555) 010-0199', '+15550100199'], ['Alex.42', 'alex.42']],
    whatsapp: [['+44 20 7946 0958', '+442079460958'], ['https://wa.me/15550100199', '+15550100199']],
    telegram: [['@AlexRivera', 'AlexRivera'], ['https://t.me/AlexRivera', 'AlexRivera']],
    discord: [['Alex_rivera', 'alex_rivera']],
    matrix: [['@alex:matrix.org', '@alex:matrix.org'], ['alex:matrix.org', '@alex:matrix.org']],
    psocial: [['@AlexRivera', 'AlexRivera'], ['https://privacysafe.social/@AlexRivera', 'AlexRivera']],
    nostr: [['nostr:npub1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5z5tpwxqergd3c8g7rusqdknev3', 'npub1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5z5tpwxqergd3c8g7rusqdknev3'], ['NPUB1QYPQXPQ9QCRSSZG2PVXQ6RS0ZQG3YYC5Z5TPWXQERGD3C8G7RUSQDKNEV3', 'npub1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5z5tpwxqergd3c8g7rusqdknev3'], ['Alex@Example.org', 'alex@example.org']],
    bluesky: [['@alex.bsky.social', 'alex.bsky.social'], ['https://bsky.app/profile/alex.bsky.social', 'alex.bsky.social']],
    mastodon: [['@alex@mastodon.social', 'alex@mastodon.social'], ['https://Mastodon.Social/@alex', 'alex@mastodon.social']],
    threads: [['@alex.rivera', 'alex.rivera']], instagram: [['https://www.instagram.com/alex.rivera/', 'alex.rivera']],
    facebook: [['alex.rivera.1', 'alex.rivera.1']], x: [['@AlexRivera', 'AlexRivera'], ['https://twitter.com/AlexRivera', 'AlexRivera']],
    tiktok: [['@alex_rivera', 'alex_rivera']], youtube: [['@AlexRivera', 'AlexRivera']], linkedin: [['https://www.linkedin.com/in/alex-rivera/', 'alex-rivera']],
    snapchat: [['alex.rivera', 'alex.rivera']], reddit: [['u/alex_rivera', 'alex_rivera']], github: [['PrivacySafe', 'PrivacySafe']],
    twitch: [['alex_rivera', 'alex_rivera']], pinterest: [['alexrivera', 'alexrivera']]
  };
  assert.deepStrictEqual(Object.keys(ok).sort(), C.SERVICES.map((s) => s.id).sort(), 'every service is tested');
  for (const [id, cases] of Object.entries(ok)) for (const [input, want] of cases) assert.strictEqual(C.check(id, input), want, id + ' ' + input);
});

test('links come only from fixed templates and are https or mailto', () => {
  assert.strictEqual(C.link('telegram', 'AlexRivera'), 'https://t.me/AlexRivera');
  assert.strictEqual(C.link('x', 'AlexRivera'), 'https://x.com/AlexRivera');
  assert.strictEqual(C.link('mastodon', 'alex@mastodon.social'), 'https://mastodon.social/@alex');
  assert.strictEqual(C.link('matrix', '@alex:matrix.org'), 'https://matrix.to/#/%40alex%3Amatrix.org');
  assert.strictEqual(C.link('email', 'a+b@example.org'), 'mailto:a%2Bb@example.org');
  assert.strictEqual(C.link('whatsapp', '+15550100199'), 'https://wa.me/15550100199');
  assert.strictEqual(C.link('signal', '+15550100199'), 'https://signal.me/#p/%2B15550100199');
  for (const id of ['psafe', 'discord']) assert.strictEqual(C.link(id, 'anything'), null, id + ' is copy only');
  assert.strictEqual(C.link('signal', 'alex.42'), null);
  for (const s of C.SERVICES) assert.ok(s.ph && s.label && s.icon && s.max > 0, s.id);
});

test('script, javascript: and markup injection is refused in every field', () => {
  for (const s of C.SERVICES) for (const a of ATTACKS) {
    const v = C.check(s.id, a);
    if (v !== null) {
      const u = C.link(s.id, v);
      assert.ok(!/[<>"'`]|javascript:|data:|vbscript:/i.test(v + (u || '')), s.id + ' let through ' + JSON.stringify(a) + ' as ' + v);
    }
  }
  assert.strictEqual(C.check('website', 'javascript:alert(1)'), null);
  assert.strictEqual(C.check('website', 'http://example.org'), null, 'http websites are refused');
  assert.strictEqual(C.check('website', 'https://user:pw@example.org'), null);
  assert.strictEqual(C.check('website', 'https://localhost/'), null);
  assert.strictEqual(C.check('website', 'https://127.0.0.1/'), null);
  assert.strictEqual(C.check('website', 'https://example.org:8443/'), null);
  // Names and notes are plain text: kept as text, invisible characters removed.
  const card = C.normalize({name: '<b>Alex</b>\u202E', note: 'Hi <script>x</script>\n\n\n\nthere', items: []});
  assert.strictEqual(card.name, '<b>Alex</b>');
  assert.strictEqual(card.note, 'Hi <script>x</script>\n\nthere');
});

test('decrypted cards are parsed strictly; unknown services, bad values and duplicates are dropped', () => {
  const json = JSON.stringify({v: 1, name: 'Alex Rivera', note: 'Say hi', photo: '/9j/AAAA', items: [
    {s: 'psafe', v: 'alex@privacysafe.example'}, {s: 'evil', v: 'x'}, {s: 'x', v: 'javascript:alert(1)'}, {s: 'telegram', v: '@AlexRivera'},
    {s: 'telegram', v: 'AlexRivera'}, {s: '__proto__', v: 'x'}, {s: 'website', v: 'https://example.org'}, null, 'text', {s: 'x', v: ['a']}]});
  const card = C.parse(json);
  assert.deepStrictEqual(card.items, [{s: 'psafe', v: 'alex@privacysafe.example'}, {s: 'telegram', v: 'AlexRivera'}, {s: 'website', v: 'https://example.org/'}]);
  assert.strictEqual(card.photo, '/9j/AAAA');
  assert.strictEqual(C.parse('{"v":2,"name":"x"}'), null);
  assert.strictEqual(C.parse('not json'), null);
  assert.strictEqual(C.parse('[]'), null);
  assert.strictEqual(C.parse(JSON.stringify({v: 1})), null, 'an empty card is refused');
  assert.strictEqual(C.parse('x'.repeat(C.LIMITS.json + 1)), null);
  const many = {v: 1, name: 'n', items: Array.from({length: 80}, (_, i) => ({s: 'github', v: 'user' + i}))};
  assert.strictEqual(C.parse(JSON.stringify(many)).items.length, C.LIMITS.items);
});

test('photos must be base64 JPEG within the size limit', () => {
  assert.ok(C.validPhoto('/9j/4AAQ'));
  for (const bad of ['iVBORw0K', '/9j/<svg', 'data:image/jpeg;base64,/9j/', '/9j/4AA', '', 42, '/9j/' + 'A'.repeat(C.LIMITS.photoBase64)])
    assert.ok(!C.validPhoto(bad), String(bad).slice(0, 20));
  assert.strictEqual(C.normalize({name: 'x', photo: 'PHN2Zz4='}).photo, undefined);
});

test('vCard output is escaped, folded and well formed', () => {
  const v = C.toVCard({name: 'Rivera, Alex; "AR"', note: 'line one\nline two', photo: '/9j/' + 'A'.repeat(300), items: [
    {s: 'email', v: 'alex@example.org'}, {s: 'website', v: 'https://example.org'}, {s: 'telegram', v: 'AlexRivera'},
    {s: 'psafe', v: 'alex@privacysafe.example'}, {s: 'discord', v: 'alex_rivera'}, {s: 'whatsapp', v: '+15550100199'}]});
  assert.ok(v.startsWith('BEGIN:VCARD\r\nVERSION:4.0\r\n') && v.endsWith('END:VCARD\r\n'));
  assert.ok(v.includes('FN:Rivera\\, Alex\\; "AR"'));
  assert.ok(v.includes('NOTE:line one\\nline two'));
  assert.ok(v.includes('EMAIL:alex@example.org'));
  assert.ok(v.includes('URL;TYPE=telegram:https://t.me/AlexRivera'));
  assert.ok(v.includes('TEL;TYPE=cell:+15550100199'));
  for (const line of v.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'line too long: ' + line.slice(0, 30));
  assert.ok(!/\r\n(?! |$)[^A-Z]/.test(v.replace(/\r\n /g, '')), 'continuations are joined with a space');
  assert.strictEqual(C.fileName({name: 'Alex/Rivera'}), 'AlexRivera.vcf');
  assert.strictEqual(C.fileName({}), 'Contact.vcf');
});

test('Copy all text lists each way to reach the person', () => {
  const t = C.toText({name: 'Alex Rivera', items: [{s: 'x', v: 'AlexRivera'}, {s: 'psafe', v: 'alex@privacysafe.example'}]});
  assert.strictEqual(t, 'Alex Rivera\n\nX: @AlexRivera (https://x.com/AlexRivera)\nPrivacySafe: alex@privacysafe.example');
});

test('Crypto & Payments entries are checked when made and when opened', () => {
  const sol = 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN';
  const card = C.normalize({name: 'Sam', pay: [{a: 'btc', v: '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', l: 'Tips'}, {a: 'btc', v: 'not an address'}, {a: 'made-up', v: sol}, {a: 'cia-sol', v: sol}]});
  assert.deepEqual(card.pay, [{a: 'btc', v: '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', l: 'Tips'}, {a: 'cia-sol', v: sol}]);
  // A card with only a payment method is still a card.
  assert.ok(C.normalize({pay: [{a: 'sol', v: sol}]}));
  // Round trip, and a tampered entry in the encrypted JSON is dropped on open.
  assert.deepEqual(C.parse(C.serialize(card)), card);
  const bad = JSON.parse(C.serialize(card)); bad.pay[0].v = '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN3';
  assert.deepEqual(C.parse(JSON.stringify(bad)).pay, [{a: 'cia-sol', v: sol}]);
  // AUD-079: exports leave payment information out unless it is asked for.
  assert.doesNotMatch(C.toText(card), /1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2|PAYMENT/);
  assert.doesNotMatch(C.toVCard(card), /1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2|PAYMENT/);
  assert.doesNotMatch(C.toVCard(card, {pay: 'yes'}), /PAYMENT/, 'only an explicit true opts in');
  assert.match(C.toText(card, {pay: true}), /Bitcoin \(Tips\): 1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2/);
  assert.match(C.toVCard(card, {pay: true}), /X-PRIVACYSAFE-PAYMENT;TYPE=btc:1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2/);
  const F = require('./contact-files.js');
  assert.doesNotMatch(F.toHTML(card, {}, {}).replace(/%[0-9A-F]{2}/g, c => String.fromCharCode(parseInt(c.slice(1), 16))), /1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2/);
  assert.match(F.toHTML(card, {}, {pay: true}).replace(/%[0-9A-F]{2}/g, c => String.fromCharCode(parseInt(c.slice(1), 16))), /1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2/);
  assert.doesNotMatch(F.toMarkdown(card, {}), /1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2/);
  // No payment entry ever ends up in the scan-to-save QR vCard.
  assert.doesNotMatch(C.qrVCard(card).text, /1BvBM/);
});
test('Nostr: public keys pass their checksum and link to a Nostr app; private keys and typos are refused', () => {
  const npub = 'npub1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5z5tpwxqergd3c8g7rusqdknev3';
  assert.strictEqual(C.check('nostr', npub), npub);
  assert.strictEqual(C.link('nostr', npub), 'nostr:' + npub);
  assert.strictEqual(C.check('nostr', npub.slice(0, -1) + 'q'), null, 'bad checksum');
  assert.strictEqual(C.check('nostr', 'nsec1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5z5tpwxqergd3c8g7rusqdknev3'), null, 'never a private key');
  assert.strictEqual(C.link('nostr', 'alex@example.org'), null, 'a NIP-05 name is shown, not linked');
  assert.strictEqual(C.service('psafe').label, 'PrivacySafe');
  assert.strictEqual(C.service('psocial').label, 'PSF Social');
});
