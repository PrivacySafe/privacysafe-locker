/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('./pixelcode.js');
// Software renderer matching draw(): margin 2 cells, 1-cell black frame, then cells.
function render(text, cell, scale, colors) {
  const g = P.cells(text, {cell, colors}), m = cell * 2, w = ((g.side + 2) * cell + m * 2) * scale, d = new Uint8ClampedArray(w * w * 4).fill(255);
  const put = (x0, y0, s, hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16)); for (let y = y0; y < y0 + s; y++) for (let x = x0; x < x0 + s; x++) { const k = (y * w + x) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; } };
  put(m * scale, m * scale, (g.side + 2) * cell * scale, '#000000');
  g.cells.forEach((v, i) => put((m + cell * (1 + i % g.side)) * scale, (m + cell * (1 + Math.floor(i / g.side))) * scale, cell * scale, g.palette[v]));
  return {width: w, height: w, data: d, cell: cell * scale, margin: m * scale, side: g.side};
}
test('round trip: ASCII, words, every script and emoji, longest allowed, scaled images', () => {
  for (const [t, c, s] of [['Nvt8hsYw6$jDfz', 12, 1], ['rise-electric-iriswood-family', 12, 2],
    ['密码 粵語 パスワード كلمة السر пароль 🔒🦊', 10, 3], ['x'.repeat(P.MAX), 6, 1],
    ['5f'.repeat(64), 12, 1]]) assert.strictEqual(P.read(render(t, c, s)), t);
  assert.throws(() => P.frame('x'.repeat(P.MAX + 1)));
});
test('a changed cell is detected by the checksum, not silently misread', () => {
  const im = render('correct horse battery staple', 12, 1);
  const k = ((im.margin + im.cell * 3.5 | 0) * im.width + (im.margin + im.cell * 6.5 | 0)) * 4;
  im.data[k] = 255 - im.data[k]; im.data[k + 1] = 255 - im.data[k + 1]; im.data[k + 2] = 255 - im.data[k + 2];
  assert.throws(() => P.read(im), /damaged|Not a PrivacySafe/);
});
test('images without a code are refused', () => {
  assert.throws(() => P.read({width: 50, height: 50, data: new Uint8ClampedArray(50 * 50 * 4).fill(255)}), /No code/);
});
test('CRC-32 matches the standard check value', () => {
  assert.strictEqual(P.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
});

test('every palette size and cell size round-trips; fewer colors make a bigger grid', () => {
  const secret = 'vote zoo 0123456789abcdef ✓ пароль';
  const sides = {};
  for (const colors of [2, 4, 8, 16]) for (const cell of [4, 9, 32]) {
    assert.strictEqual(P.read(render(secret, cell, 1, colors)), secret, colors + ' colors, ' + cell + 'px');
    sides[colors] = P.cells(secret, {colors}).side;
  }
  assert.ok(sides[2] > sides[4] && sides[4] > sides[8] && sides[8] > sides[16], JSON.stringify(sides));
  assert.strictEqual(P.cells('x', {cell: 999}).cell, P.CELL_MAX);
  assert.strictEqual(P.cells('x', {cell: 1}).cell, P.CELL_MIN);
  assert.strictEqual(P.cells('x', {colors: 5}).colors, 16);
});
