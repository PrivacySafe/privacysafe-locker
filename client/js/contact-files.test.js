/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const zlib = require('zlib');
const C = require('./contact-card.js');
const F = require('./contact-files.js');

const CARD = C.normalize({name: 'Alex Rivera', note: 'Say hi at the meetup.\n1. bring cards\n- and *stars* [here]\n\nSecond paragraph # not a heading', photo: '/9j/4AAQ',
  items: [{s: 'psafe', v: 'alex@privacysafe.example'}, {s: 'email', v: 'alex@example.org'}, {s: 'psocial', v: 'AlexRivera'}, {s: 'x', v: 'AlexRivera'},
    {s: 'telegram', v: 'AlexRivera'}, {s: 'linkedin', v: 'alex-rivera'}, {s: 'discord', v: 'alex_rivera'}, {s: 'website', v: 'https://example.org/'},
    {s: 'matrix', v: '@alex:matrix.org'}, {s: 'signal', v: '+15550100199'}, {s: 'whatsapp', v: '+15550100199'}, {s: 'mastodon', v: 'alex@mastodon.social'},
    {s: 'reddit', v: 'alex_rivera'}, {s: 'github', v: 'PrivacySafe'}]});

test('file names are safe and predictable', () => {
  assert.deepStrictEqual(F.names(CARD).md, 'Alex Rivera.md');
  assert.strictEqual(F.names(CARD).zip, 'Alex Rivera contact card.zip');
  assert.strictEqual(F.names({name: '../../<evil>\u202Egpj.exe'}).base, '....evilgpj.exe'.replace(/^\.+/, ''));
  assert.strictEqual(F.names({}).base, 'Contact card');
  assert.strictEqual(F.names({name: '曾 أحمد'}).photo, '曾 أحمد photo.jpg');
});

test('Markdown round trip: every field comes back exactly (the photo is a separate file)', () => {
  const n = F.names(CARD), md = F.toMarkdown(CARD, {photo: n.photo, qr: n.qr});
  assert.ok(md.startsWith('---\nprivacysafe-contact: 1\n---\n'));
  assert.ok(md.includes('![Photo](Alex%20Rivera%20photo.jpg)'));
  assert.ok(md.includes('- **X:** [@AlexRivera](https://x.com/AlexRivera)'));
  const back = F.fromMarkdown(md);
  assert.strictEqual(back.skipped, 0);
  assert.strictEqual(back.photo, 'Alex Rivera photo.jpg');
  assert.deepStrictEqual(back.card.items, CARD.items);
  assert.strictEqual(back.card.name, CARD.name);
  assert.strictEqual(back.card.note, CARD.note);
  assert.strictEqual(back.card.photo, undefined, 'Markdown never carries the photo itself');
});

test('hand-written and edited Markdown is read leniently, and bad lines are skipped', () => {
  const r = F.fromMarkdown('# Jo Doe\n\nHello!\n\n* Twitter: @jodoe\n- E-mail: jo@example.org\n- Telegram: [t.me](https://t.me/jodoe)\n- Website: javascript:alert(1)\n- Fax: 555\n- Instagram: <script>\n');
  assert.deepStrictEqual(r.card.items, [{s: 'x', v: 'jodoe'}, {s: 'email', v: 'jo@example.org'}, {s: 'telegram', v: 'jodoe'}]);
  assert.strictEqual(r.skipped, 3);
  assert.strictEqual(r.card.note, 'Hello!');
  assert.strictEqual(F.fromMarkdown('nothing useful here'), null);
  assert.strictEqual(F.fromMarkdown('x'.repeat(200001)), null);
});

test('HTML export escapes every field, has no scripts and locks itself down', () => {
  const evil = C.normalize({name: '<img src=x onerror=alert(1)>', note: '"><script>alert(2)</script>', items: [{s: 'x', v: 'ok_name'}, {s: 'website', v: 'https://good.example/a?b=1&c=2'}]});
  const html = F.toHTML(evil, {qr: 'x QR code.jpg'}, {lang: 'en"><script>', dir: 'rtl'});
  assert.ok(!/<script/i.test(html) && !/<[a-z]+\s[^>]*\son[a-z]+=/i.test(html), 'markup is escaped, no event handlers');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('content="default-src \'none\'; style-src \'unsafe-inline\'; img-src \'self\' file: data:"'));
  assert.ok(html.includes('<html lang="en" dir="rtl">'), 'bad lang falls back');
  assert.ok(html.includes('href="https://good.example/a?b=1&amp;c=2"'));
  assert.ok(html.includes('rel="noopener noreferrer nofollow"'));
  assert.ok(html.includes('src="x%20QR%20code.jpg"'));
  assert.ok(!html.includes('<img class="photo"'), 'no photo unless asked');
  const withPhoto = F.toHTML(CARD, {photo: 'Alex Rivera photo.jpg'});
  assert.ok(withPhoto.includes('<img class="photo" src="Alex%20Rivera%20photo.jpg" alt="">'));
  assert.ok(withPhoto.includes('download="Alex Rivera.vcf" href="data:text/vcard;charset=utf-8,BEGIN%3AVCARD'));
});

test('ZIP: what we write reads back, with a fixed date and UTF-8 names', async () => {
  const z = F.zip([{name: 'Alex Rivera contact card/', data: ''}, {name: 'Alex Rivera contact card/Alex Rivera.md', data: 'hello'}, {name: 'Alex Rivera contact card/曾.jpg', data: new Uint8Array([0xFF, 0xD8, 0xFF])}]);
  const list = F.unzip(z);
  assert.deepStrictEqual(list.map((e) => e.name), ['Alex Rivera contact card/Alex Rivera.md', 'Alex Rivera contact card/曾.jpg']);
  assert.strictEqual(Buffer.from(await list[0].read()).toString(), 'hello');
  assert.deepStrictEqual([...await list[1].read()], [0xFF, 0xD8, 0xFF]);
  assert.strictEqual(z.readUInt16LE ? 0 : Buffer.from(z).readUInt16LE(12), 0x21, '1980-01-01');
});

test('ZIP: deflated archives (as made by Finder, Files or 7-Zip) read too, with a size limit', async () => {
  const data = Buffer.from('# Name\n- X: @someone\n'.repeat(50)), def = zlib.deflateRawSync(data), name = Buffer.from('card/a.md');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034B50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(def.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014B50, 0); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(def.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054B50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + name.length, 12); end.writeUInt32LE(30 + name.length + def.length, 16);
  const z = Buffer.concat([local, name, def, cen, name, end]);
  assert.strictEqual(Buffer.from(await F.unzip(z)[0].read()).toString(), data.toString());
  await assert.rejects(F.unzip(z, 100)[0].read(), /too large/);
  assert.throws(() => F.unzip(Buffer.from('not a zip at all, sorry')), /Not a ZIP/);
});

test('PDF: one page, the JPEG embedded unchanged, clickable https links only, no dates', () => {
  const jpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 0xFF, 0xD9]);
  const out = Buffer.from(F.pdf(jpeg, 1080, 1600, [{x: 72, y: 400, w: 936, h: 128, url: 'https://x.com/a(b)'}, {x: 0, y: 0, w: 1, h: 1, url: 'javascript:alert(1)'}], 'Alex Rivera'));
  const s = out.toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'));
  assert.ok(out.includes(Buffer.from(jpeg)), 'JPEG bytes unchanged');
  assert.strictEqual((s.match(/\/Subtype \/Link/g) || []).length, 1);
  assert.ok(s.includes('/URI (https://x.com/a\\(b\\))'));
  assert.ok(!/javascript|CreationDate|ModDate|Producer/.test(s));
  // xref offsets point at their objects
  const xref = Number(/startxref\n(\d+)/.exec(s)[1]), table = s.slice(xref).split('\n').slice(3, 9);
  table.forEach((row, i) => assert.strictEqual(s.slice(Number(row.slice(0, 10)), Number(row.slice(0, 10)) + 8), (i + 1) + ' 0 obj\n'.slice(0, 7 - String(i + 1).length + 1)));
});

test('QR vCard: fits, keeps Unicode, trims gracefully', () => {
  const q = C.qrVCard(CARD);
  assert.ok(q.text.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n') && q.text.includes('FN:Alex Rivera') && q.text.includes('EMAIL:alex@example.org'));
  assert.ok(!q.text.includes('PHOTO'));
  assert.ok(new TextEncoder().encode(q.text).length <= 900);
  const big = C.normalize({name: '曾'.repeat(60), note: 'n'.repeat(280), items: Array.from({length: 30}, (_, i) => ({s: 'github', v: 'someone-' + i}))});
  const t = C.qrVCard(big);
  assert.ok(t.trimmed && t.text.includes('FN:' + '曾'.repeat(60)) && !t.text.includes('NOTE'));
});
