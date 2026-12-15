/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Generated profile pictures, like Gravatar's but made entirely in this browser:
 * no account, no cloud, no request anywhere. The same seed (name or email) and
 * variant always draw the same picture; "Another" moves to the next variant.
 *
 *   design(seed, variant) -> {style, hues, cells, initials}   (pure; tested in Node)
 *   draw(seed, variant, px) -> canvas                          (browser)
 */
(function (root) {
  'use strict';
  // FNV-1a, 32-bit. Only picks colors and shapes; nothing secret depends on it.
  function hash(s) {
    var h = 0x811C9DC5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function initials(seed) {
    var name = String(seed || '').replace(/@.*$/, '').replace(/[._+-]+/g, ' ').trim();
    var words = name.split(/\s+/).filter(Boolean);
    var first = words.length ? Array.from(words[0])[0] : '';
    var last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
    return (first + last).toUpperCase() || '?';
  }
  var STYLES = ['initials', 'pattern', 'rings'];
  function design(seed, variant) {
    seed = String(seed || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase() || 'privacysafe';
    variant = Math.max(0, variant | 0);
    var h = hash(seed + '#' + variant), h2 = hash('b' + seed + '#' + variant);
    var cells = [];
    // 5 x 5, mirrored left to right, like an identicon.
    for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) cells.push(((h2 >>> (r * 3 + c)) & 1) === 1);
    return {style: STYLES[variant % STYLES.length], hues: [h % 360, (h % 360 + 40 + (h >>> 9) % 120) % 360], cells: cells, initials: initials(seed), turn: (h >>> 17) % 360};
  }
  function draw(seed, variant, px, font) {
    var d = design(seed, variant), S = px || 320, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, 'hsl(' + d.hues[0] + ' 72% 46%)'); bg.addColorStop(1, 'hsl(' + d.hues[1] + ' 78% 34%)');
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    if (d.style === 'pattern') {
      var cell = S * 0.13, off = (S - cell * 5) / 2;
      g.fillStyle = 'rgba(255,255,255,.88)';
      for (var r = 0; r < 5; r++) for (var col = 0; col < 5; col++) {
        var k = r * 3 + (col < 3 ? col : 4 - col);
        if (d.cells[k]) g.fillRect(off + col * cell, off + r * cell, cell + 0.5, cell + 0.5);
      }
    } else if (d.style === 'rings') {
      g.translate(S / 2, S / 2); g.rotate(d.turn * Math.PI / 180);
      for (var i = 5; i > 0; i--) { g.beginPath(); g.arc(S * 0.07 * (i % 2 ? 1 : -1), 0, S * 0.09 * i, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,' + (0.06 + i * 0.035) + ')'; g.fill(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 ' + Math.round(S * (Array.from(d.initials).length > 1 ? 0.36 : 0.44)) + 'px ' + (font || '"Stack Sans Text", Inter, sans-serif');
      g.fillText(d.initials, S / 2, S / 2 + S * 0.02);
    }
    return c;
  }
  var api = {design: design, draw: draw, hash: hash, initials: initials};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerAvatar = api;
}(typeof self !== 'undefined' ? self : this));
