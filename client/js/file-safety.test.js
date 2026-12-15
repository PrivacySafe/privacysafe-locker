/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const F = require('./file-safety.js');
const bytes = (...a) => new Uint8Array(a.flat());
const text = (s) => new Uint8Array(Buffer.from(s, 'latin1'));

test('right-to-left overrides and invisible characters are removed', () => {
  assert.strictEqual(F.cleanName('photo\u202Egpj.exe'), 'photogpj.exe');
  assert.strictEqual(F.splitName(F.cleanName('photo\u202Egpj.exe')).ext, 'exe');
  assert.strictEqual(F.cleanName('in\u200Bvoice\u2066.pdf\u2069'), 'invoice.pdf');
  assert.strictEqual(F.cleanName('a\u0000b\u001Fc\u007F.txt'), 'abc.txt');
  assert.strictEqual(F.cleanName('\uFEFFbom.txt'), 'bom.txt');
  assert.strictEqual(F.cleanName('tag\uDB40\uDC41s.txt'), 'tags.txt');
  assert.strictEqual(F.cleanName('ar\u061Cabic.txt'), 'arabic.txt');
});

test('paths, reserved names and odd endings are cleaned', () => {
  assert.strictEqual(F.cleanName('../../etc/passwd'), '_.._etc_passwd');
  assert.strictEqual(F.cleanName('C:\\Windows\\x.dll'), 'C__Windows_x.dll');
  assert.strictEqual(F.cleanName('CON'), 'Locker-file');
  assert.strictEqual(F.cleanName('nul.txt'), 'Locker-file');
  assert.strictEqual(F.cleanName('...'), 'Locker-file');
  assert.strictEqual(F.cleanName('report.pdf.   '), 'report.pdf');
  assert.strictEqual(F.cleanName('<script>alert(1)</script>.html'), '_script_alert(1)__script_.html');
  const long = F.cleanName('a'.repeat(400) + '.docx');
  assert.ok(long.length <= 180 && long.endsWith('.docx'));
});

test('the real extension is split out', () => {
  assert.deepStrictEqual(F.splitName('holiday.photo.JPG'), {base: 'holiday.photo', ext: 'jpg'});
  assert.deepStrictEqual(F.splitName('README'), {base: 'README', ext: ''});
  assert.deepStrictEqual(F.splitName('.bashrc'), {base: '.bashrc', ext: ''});
  assert.deepStrictEqual(F.splitName('weird.ex e'), {base: 'weird.ex e', ext: ''});
});

test('programs, scripts and macro-enabled Office files are flagged', () => {
  for (const n of ['setup.exe', 'a.msi', 'app.apk', 'Tool.AppImage', 'p.deb', 'p.rpm', 'run.sh', 'x.bat', 'x.ps1', 'x.cmd', 'budget.xlsm', 'letter.docm', 'deck.pptm'])
    assert.ok(F.isExecutable(n), n);
  for (const n of ['photo.jpg', 'notes.txt', 'report.pdf', 'budget.xlsx', 'README']) assert.ok(!F.isExecutable(n), n);
});

test('first bytes are compared with the extension', () => {
  const mz = bytes([0x4D, 0x5A, 0x90, 0, 3, 0, 0, 0]);
  const jpg = bytes([0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10]);
  const png = bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  assert.strictEqual(F.mismatch('photo.jpg', mz), 'a Windows program');
  assert.strictEqual(F.mismatch('photo.jpg', jpg), null);
  assert.strictEqual(F.mismatch('photo.jpg', png), 'a PNG image');
  assert.strictEqual(F.mismatch('notes.txt', text('hello there')), null);
  assert.strictEqual(F.mismatch('notes.txt', mz), 'a Windows program');
  assert.strictEqual(F.mismatch('picture.png', text('<!DOCTYPE html><script>x</script>')), 'a web page');
  assert.strictEqual(F.mismatch('picture.svg', text('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
  assert.strictEqual(F.mismatch('report.pdf', text('%PDF-1.7')), null);
  assert.strictEqual(F.mismatch('report.pdf', text('just text')), 'not a .pdf file');
  assert.strictEqual(F.mismatch('archive.docx', bytes([0x50, 0x4B, 3, 4])), null);
  assert.strictEqual(F.mismatch('noext', bytes([0x7F, 0x45, 0x4C, 0x46])), 'a GNU/Linux or Android program');
  assert.strictEqual(F.mismatch('unknown.xyz', mz), null);
});

test('only inert types can be viewed in a new tab', () => {
  assert.strictEqual(F.viewMime('image/png'), 'image/png');
  assert.strictEqual(F.viewMime('VIDEO/MP4; codecs=x'), 'video/mp4');
  assert.strictEqual(F.viewMime('text/html'), 'text/plain;charset=utf-8');
  assert.strictEqual(F.viewMime('text/markdown'), 'text/plain;charset=utf-8');
  for (const m of ['image/svg+xml', 'application/xhtml+xml', 'application/pdf', 'application/xml', 'application/javascript',
    'application/octet-stream', 'text', '', 'image/png\n<script>', 'multipart/x-mixed-replace'])
    assert.strictEqual(F.viewMime(m), m.startsWith('text') && m.length > 4 ? 'text/plain;charset=utf-8' : null, m);
  assert.strictEqual(F.normalizeMime('image/png"><x'), 'application/octet-stream');
});

// A tiny stored ZIP, written the way LibreOffice writes ODF (mimetype first, uncompressed).
function zip(files) {
  const local = [], central = []; let off = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), d = Buffer.from(data), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034B50, 0); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    local.push(h, n, d);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014B50, 0); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, n); off += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054B50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...local, cd, e]));
}
const odt = (extra = []) => zip([['mimetype', 'application/vnd.oasis.opendocument.text'], ['content.xml', '<office:document-content/>'], ...extra]);

test('libre formats are recognized: OpenDocument, EPUB, Ogg, FLAC, WebM, WebP, AVIF, JPEG XL and more', () => {
  assert.strictEqual(F.sniff(odt()).label, 'an OpenDocument text');
  assert.strictEqual(F.sniff(zip([['mimetype', 'application/vnd.oasis.opendocument.spreadsheet-template']])).label, 'an OpenDocument spreadsheet');
  assert.strictEqual(F.sniff(zip([['mimetype', 'application/epub+zip']])).kind, 'epub');
  assert.strictEqual(F.sniff(zip([['mimetype', 'image/openraster']])).kind, 'ora');
  assert.strictEqual(F.sniff(text('gimp xcf v011')).kind, 'xcf');
  assert.strictEqual(F.sniff(text('BLENDER-v300')).kind, 'blend');
  assert.strictEqual(F.sniff(bytes([0xFF, 0x0A, 0xFA])).kind, 'jxl');
  assert.strictEqual(F.sniff(text('\0\0\0\x1cftypavif')).kind, 'avif');
  assert.strictEqual(F.sniff(text('<?xml version="1.0"?>\n<office:document office:mimetype="x">')).kind, 'fodf');
  for (const [name, b] of [['song.opus', text('OggS\0\x02')], ['song.flac', text('fLaC')], ['clip.webm', bytes([0x1A, 0x45, 0xDF, 0xA3])],
    ['clip.mkv', bytes([0x1A, 0x45, 0xDF, 0xA3])], ['pic.webp', text('RIFF\0\0\0\0WEBPVP8 ')], ['pic.avif', text('\0\0\0\x1cftypavif')],
    ['pic.jxl', bytes([0xFF, 0x0A])], ['letter.odt', odt()], ['sheet.ots', zip([['mimetype', 'application/vnd.oasis.opendocument.spreadsheet-template']])],
    ['book.epub', zip([['mimetype', 'application/epub+zip']])], ['flat.fodt', text('<?xml version="1.0"?><office:document>')], ['art.kra', zip([['mimetype', 'application/x-krita']])]])
    assert.strictEqual(F.mismatch(name, b), null, name);
  assert.strictEqual(F.mismatch('letter.odt', bytes([0x4D, 0x5A, 0, 0])), 'a Windows program');
  assert.strictEqual(F.mismatch('song.opus', text('<!doctype html><script>')), 'a web page');
  for (const [n, t] of [['a.odt', 'application/vnd.oasis.opendocument.text'], ['a.ods', 'application/vnd.oasis.opendocument.spreadsheet'], ['a.opus', 'audio/ogg'],
    ['a.mkv', 'video/x-matroska'], ['a.jxl', 'image/jxl'], ['a.fodp', 'application/vnd.oasis.opendocument.presentation-flat-xml'], ['a.unknown', '']])
    assert.strictEqual(F.typeFor(n), t, n);
  for (const m of ['audio/ogg', 'audio/flac', 'video/webm', 'video/ogg', 'video/x-matroska', 'image/webp', 'image/avif', 'image/jxl']) assert.strictEqual(F.viewMime(m), m, m);
  assert.strictEqual(F.viewMime('application/vnd.oasis.opendocument.text'), null, 'documents are download only');
  assert.ok(F.isExecutable('dictionary.oxt'), 'LibreOffice extensions install code');
});

test('macros inside OpenDocument and Office files are detected', () => {
  assert.strictEqual(F.macros(odt()), false);
  assert.strictEqual(F.macros(odt([['Basic/script-lc.xml', 'x'], ['Basic/Standard/script-lb.xml', 'x']])), false, 'empty library list only');
  assert.strictEqual(F.macros(odt([['Basic/Standard/Module1.xml', 'Sub Main']])), true);
  assert.strictEqual(F.macros(odt([['Scripts/python/run.py', 'import os']])), true);
  assert.strictEqual(F.macros(zip([['[Content_Types].xml', 'x'], ['word/vbaProject.bin', 'x']])), true, 'Office macros in a .docx-named file');
  assert.strictEqual(F.macros(text('not a zip')), false);
  assert.strictEqual(F.macros(new Uint8Array([0x50, 0x4B, 3, 4])), false);
});
test('web pages get the program warning because they run scripts when opened from disk', () => {
  for (const n of ['page.html', 'a.HTM', 'b.xhtml', 'saved.mhtml']) assert.ok(F.isExecutable(n), n);
});
