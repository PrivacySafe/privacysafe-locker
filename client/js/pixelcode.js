/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * PrivacySafe pixel art codes: a secret drawn as a grid of 16 colors, readable again
 * by Locker's "Read a code" from the saved or shared image (a PNG, so no detail is
 * lost). Made and read entirely in the browser.
 *
 * Layout: white margin, a 1-cell black frame, then cells row by row. Palettes of 2, 4,
 * 8 or 16 colors (1 to 4 bits per cell) and cell sizes of 4 to 32 pixels are allowed. Payload: "PSLK", version 1, length (2 bytes), UTF-8 text,
 * CRC-32 (4 bytes). Unused cells are filled with a repeating pattern of colors.
 */
(function (root) {
  'use strict';
  // Palettes of 2, 4, 8 or 16 colors. Every palette starts with near-black and ends
  // with near-white; the first four cells use only those two, to say which palette
  // the code uses (so the reader needs no settings).
  var PALETTES = {
    2: ['#0E0D0C', '#FAF9F5'],
    4: ['#0E0D0C', '#FB521F', '#1A8FE3', '#FAF9F5'],
    8: ['#0E0D0C', '#FB521F', '#FFE45C', '#6FD3A0', '#2AC4C4', '#1A8FE3', '#E04CC4', '#FAF9F5'],
    16: ['#0E0D0C', '#FB521F', '#FFB020', '#FFE45C', '#6FD3A0', '#1F9D55', '#2AC4C4', '#1A8FE3',
         '#2D3FBF', '#8A5CF6', '#E04CC4', '#FF8FB1', '#8B5A2B', '#C2C0B6', '#5E5C57', '#FAF9F5']
  };
  var PALETTE = PALETTES[16];
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  var MAGIC = [0x50, 0x53, 0x4C, 0x4B];   // "PSLK"
  var MAX = 2048;                          // bytes of text
  var CELL_MIN = 4, CELL_MAX = 32;
  function crc32(bytes) {
    var c, crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c = (crc ^ bytes[i]) & 0xFF;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      crc = (crc >>> 8) ^ c;
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function frame(text) {
    var data = new TextEncoder().encode(text);
    if (data.length > MAX) throw Error('Too long for a pixel code');
    var out = MAGIC.concat([1, data.length >> 8, data.length & 255]).concat(Array.from(data));
    var c = crc32(out);
    return out.concat([c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255, c & 255]);
  }
  function opts(o) {
    if (typeof o === 'number') o = {cell: o};
    o = o || {};
    var colors = [2, 4, 8, 16].indexOf(o.colors) >= 0 ? o.colors : 16;
    var cell = Math.max(CELL_MIN, Math.min(CELL_MAX, Math.round(o.cell || 12)));
    return {colors: colors, cell: cell, bits: Math.log2(colors)};
  }
  // Cell values: 5 header cells (palette size, in black and white), then the payload
  // as a bit stream, bits per cell = log2(colors), then decorative filler.
  function cells(text, o) {
    o = opts(o);
    var bytes = frame(text), code = o.bits - 1, top = o.colors - 1;
    // Header: white, palette bit, palette bit, white, black. Cell 0 is always white so
    // the reader can measure the frame along the diagonal from its corner.
    var n = [top, code & 2 ? top : 0, code & 1 ? top : 0, top, 0];
    var acc = 0, have = 0;
    bytes.forEach(function (byte) {
      acc = (acc << 8) | byte; have += 8;
      while (have >= o.bits) { have -= o.bits; n.push((acc >> have) & (o.colors - 1)); }
      acc &= (1 << have) - 1;
    });
    if (have) n.push((acc << (o.bits - have)) & (o.colors - 1));
    var side = Math.max(8, Math.ceil(Math.sqrt(n.length)));
    for (var i = n.length; i < side * side; i++) n.push((i * 7 + 3) % o.colors);
    return {side: side, cells: n, colors: o.colors, cell: o.cell, palette: PALETTES[o.colors]};
  }
  // Draw on a canvas. options: {cell: pixels per cell (4-32), colors: 2, 4, 8 or 16}.
  function draw(text, o, doc) {
    doc = doc || root.document;
    var g = cells(text, o), cell = g.cell, margin = cell * 2, size = (g.side + 2) * cell + margin * 2;
    var canvas = doc.createElement('canvas'); canvas.width = canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000000'; ctx.fillRect(margin, margin, (g.side + 2) * cell, (g.side + 2) * cell);
    g.cells.forEach(function (v, i) {
      ctx.fillStyle = g.palette[v];
      ctx.fillRect(margin + cell * (1 + i % g.side), margin + cell * (1 + Math.floor(i / g.side)), cell, cell);
    });
    return canvas;
  }
  function nearest(c, palette) {
    var best = 0, d = Infinity;
    palette.forEach(function (h, i) { var p = rgb(h), e = (p[0] - c[0]) * (p[0] - c[0]) + (p[1] - c[1]) * (p[1] - c[1]) + (p[2] - c[2]) * (p[2] - c[2]); if (e < d) { d = e; best = i; } });
    return best;
  }
  function read(img) {
    var w = img.width, h = img.height, px = img.data;
    function at(x, y) { var i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; }
    function dark(x, y) { var c = at(x, y); return c[0] + c[1] + c[2] < 120; }
    var y0 = Math.floor(h / 2), x0 = -1;
    for (var x = 0; x < w; x++) if (dark(x, y0)) { x0 = x; break; }
    if (x0 < 0) throw Error('No code found');
    var top = -1; for (var y = 0; y < h; y++) if (dark(x0 + 1, y)) { top = y; break; }
    var right = -1; for (x = w - 1; x >= 0; x--) if (dark(x, y0)) { right = x; break; }
    var t = 0; while (x0 + t < w && top + t < h && dark(x0 + t, top + t)) t++;   // frame thickness = one cell
    var full = right - x0 + 1, side = Math.round(full / t) - 2, cell = full / (side + 2);
    if (!(side >= 8 && side < 400)) throw Error('No code found');
    function sample(i) { return at(Math.floor(x0 + cell * (1.5 + i % side)), Math.floor(top + cell * (1.5 + Math.floor(i / side)))); }
    function light(i) { var c = sample(i); return c[0] + c[1] + c[2] > 382; }
    if (!light(0) || !light(3) || light(4)) throw Error('Not a PrivacySafe code');
    var bits = ((light(1) ? 2 : 0) | (light(2) ? 1 : 0)) + 1, colors = 1 << bits, palette = PALETTES[colors];
    var bytes = [], acc = 0, have = 0;
    for (var i = 5; i < side * side; i++) {
      acc = (acc << bits) | nearest(sample(i), palette); have += bits;
      if (have >= 8) { have -= 8; bytes.push((acc >> have) & 255); acc &= (1 << have) - 1; }
      if (bytes.length >= 7 && bytes.length >= 11 + ((bytes[5] << 8) | bytes[6])) break;
    }
    if (MAGIC.some(function (m, j) { return bytes[j] !== m; }) || bytes[4] !== 1) throw Error('Not a PrivacySafe code');
    var len = (bytes[5] << 8) | bytes[6], body = bytes.slice(0, 7 + len), c = bytes.slice(7 + len, 11 + len);
    if (c.length < 4) throw Error('The code is damaged');
    var want = ((c[0] << 24) | (c[1] << 16) | (c[2] << 8) | c[3]) >>> 0;
    if (crc32(body) !== want) throw Error('The code is damaged');
    return new TextDecoder().decode(new Uint8Array(body.slice(7)));
  }
  var api = {draw: draw, read: read, cells: cells, frame: frame, crc32: crc32, PALETTE: PALETTE, PALETTES: PALETTES, MAX: MAX, CELL_MIN: CELL_MIN, CELL_MAX: CELL_MAX};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerPixelCode = api;
}(typeof self !== 'undefined' ? self : this));
