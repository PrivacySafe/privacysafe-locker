// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// First-load splash: ciphertext streams behind; the PRIVACYSAFE® wordmark and mark appear; the
// wordmark encrypts letter by letter into ciphertext and decrypts into the LOCKER wordmark (live
// Stack Sans Text fitted to both files, so each handover lands letter on letter) while the
// PrivacySafe mark morphs into Locker's key; the home title follows in the person's language.
// About 1.8 seconds, once per browser session. Never on a Locker link (recipients see their
// Locker at once), never when the device asks for reduced motion, and a tap or key skips it.
// Screen readers ignore it; the app underneath is ready the whole time.
(function () {
  'use strict';
  var KEY = 'locker-splash-seen';
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';   // base64url, as in a Locker link
  var LOUD = GLYPHS + '#%+=/!';
  function should() {
    try { if (sessionStorage.getItem(KEY)) return false; } catch (_) {}
    if (navigator.webdriver) return false;   // automated browsers (tests) skip decoration
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (_) {}
    return !location.hash || location.hash === '#';   // the home screen only
  }
  if (!should()) return;
  try { sessionStorage.setItem(KEY, '1'); } catch (_) {}
  var root = document.documentElement, done = false, timers = [];
  root.classList.add('locker-splash');
  function rnd(set) { return set.charAt(Math.floor(Math.random() * set.length)); }
  function finish() {
    if (done) return; done = true;
    timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    root.classList.remove('locker-splash');
    var el = document.getElementById('locker-splash');
    if (!el) return;
    el.classList.add('out');
    setTimeout(function () { el.remove(); }, 420);   // keeps catching taps until it's gone
  }
  timers.push(setTimeout(finish, 3500));   // never in the way, whatever happens
  function scramble(final, progress) {   // characters left of the front are decrypted
    var out = '', front = progress * (final.length + 4);
    for (var i = 0; i < final.length; i++) {
      var c = final.charAt(i);
      out += (c === ' ' || i < front - 4) ? c : (i < front ? rnd(LOUD) : rnd(GLYPHS));
    }
    return out;
  }
  // The shapes, from the official files: privacysafe-mark.svg (arch, bar, bowl) and
  // privacysafe-locker-icon.svg (bow; blade under its group's matrix). The mark is placed in the
  // icon's 400 x 400 box at twice its size, centered.
  var ARCH = 'm76.758 0.23983c-29.708 0.062125-54.065 24.934-55.167 56.335h25.038c1.2316-18.065 14.445-32.023 30.358-32.069 15.914 0.04565 29.128 14.004 30.36 32.069h24.675c-1.1037-31.441-25.519-56.328-55.265-56.335z';
  var BAR = 'm6.8068 65.642v16.217l140 8e-6v-16.217z';
  var BOWL = 'm21.591 90.926c10.549 20.662 31.313 34.682 55.159 34.731 23.889-5e-3 44.705-14.035 55.272-34.731z';
  var BOW = 'm57.766 55.676c-52.759 53.72-51.486 142.91 2.8844 202l61.773-62.633c-2.0334-1.563-3.9867-3.2851-5.8431-5.1671-21.77-22.07-21.91-57.645-0.31402-79.542 21.596-21.897 56.685-21.756 78.454 0.31402 1.8564 1.882 3.5551 3.8623 5.0968 5.9238l57.365-58.164c-58.368-55.191-146.47-56.4-199.42-2.737z';
  var BLADE = 'm43.89 22.074c2.5543 5.0029 6.7522 8.9373 11.831 11.02l5.4506 5.4506-5.6569 5.6569 5.6569 5.6569-5.6569 5.6569 8.4853 8.4852 8.4853-8.4852 0.0025-22.499c4.9945-2.1014 9.1212-6 11.644-10.942h-13.058c-1.4398 2.1085-3.8626 3.4911-6.6114 3.4911s-5.1716-1.3826-6.6114-3.4911z';
  var N = 240, PS = 2, PX = 200 - 76.8 * PS, PY = 200 - 63 * PS;
  function ps(x, y) { return [PX + x * PS, PY + y * PS]; }
  function key(x, y) { return [x, y]; }
  function blade(x, y) { return [4.8838 * x + 4.923 * y - 245.64, -4.9517 * x + 4.991 * y + 381.8]; }
  function sample(svg, d, map) {
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p);
    var len = p.getTotalLength(), out = [];
    for (var i = 0; i < N; i++) { var q = p.getPointAtLength(len * i / N); out.push(map(q.x, q.y)); }
    svg.removeChild(p); return out;
  }
  function area(a) { var s = 0; for (var i = 0; i < a.length; i++) { var j = (i + 1) % a.length; s += a[i][0] * a[j][1] - a[j][0] * a[i][1]; } return s; }
  function match(a, b) {   // same winding, then the rotation of b's points that travels least
    if ((area(a) > 0) !== (area(b) > 0)) b = b.slice().reverse();
    var best = 0, bestCost = Infinity;
    for (var k = 0; k < N; k += 2) {
      var c = 0; for (var i = 0; i < N; i += 4) { var q = b[(i + k) % N]; c += (a[i][0] - q[0]) * (a[i][0] - q[0]) + (a[i][1] - q[1]) * (a[i][1] - q[1]); }
      if (c < bestCost) { bestCost = c; best = k; }
    }
    return b.slice(best).concat(b.slice(0, best));
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function morph(el, ms) {
    var svg = el.querySelector('.sp-morph'), group = svg.querySelector('.sp-mg'), paths = group.querySelectorAll('path'), grad = svg.querySelector('#sp-gb');
    var pairs = [[sample(svg, ARCH, ps), sample(svg, BOW, key)], [sample(svg, BOWL, ps), sample(svg, BLADE, blade)], [sample(svg, BAR, ps), sample(svg, BLADE, blade)]];
    pairs.forEach(function (p) { p[1] = match(p[0], p[1]); });
    function draw(t) {
      var e = ease(t);
      pairs.forEach(function (p, n) {
        var d = 'M';
        for (var i = 0; i < N; i++) d += (i ? 'L' : '') + (p[0][i][0] + (p[1][i][0] - p[0][i][0]) * e).toFixed(1) + ' ' + (p[0][i][1] + (p[1][i][1] - p[0][i][1]) * e).toFixed(1);
        paths[n].setAttribute('d', d + 'Z');
      });
      paths[2].style.opacity = String(1 - Math.min(1, e * 1.6));   // the bar melts into the blade
      grad.setAttribute('y2', (e).toFixed(3));   // blue to green swings from across to diagonal
      // A soft dip through the middle of the morph: 100% to 10% at the midpoint and back to 100%,
      // so the in-between shapes never land hard. A sine curve, so there's no kink at the bottom.
      group.setAttribute('opacity', (1 - 0.9 * Math.sin(Math.PI * t)).toFixed(3));
    }
    draw(0); el.classList.add('morphing');
    var t0 = performance.now();
    (function frame(now) {
      if (done) return;
      var t = Math.max(0, Math.min(1, (now - t0) / ms)); draw(t);   // a first frame can be stamped just before t0
      if (t < 1) requestAnimationFrame(frame); else el.classList.add('keyed');
    })(t0);
  }
  function build() {
    var el = document.createElement('div');
    el.id = 'locker-splash'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="sp-rain"></div><div class="sp-card">' +
      '<div class="sp-mark">' +
      '<img class="sp-ps" src="./img/privacysafe-mark.svg" alt="" decoding="sync"/>' +
      '<svg class="sp-morph" viewBox="0 0 400 400"><defs>' +
      '<linearGradient id="sp-go"><stop offset="0" stop-color="#ef2008"/><stop offset="1" stop-color="#ff6428"/></linearGradient>' +
      '<linearGradient id="sp-gb" x2="1" y2="0"><stop offset="0" stop-color="#157ee9"/><stop offset="1" stop-color="#3ecc78"/></linearGradient>' +
      '</defs><g class="sp-mg"><path class="sp-m0" fill="url(#sp-go)"/><path class="sp-m1" fill="url(#sp-gb)"/><path class="sp-m2" fill="url(#sp-gb)"/></g></svg>' +
      '<img class="sp-key" src="./img/privacysafe-locker-icon.svg" alt="" decoding="sync"/>' +
      '</div>' +
      '<div class="sp-word"><img class="sp-w-psf" src="./img/privacysafe-wordmark.svg" alt="" decoding="sync"/><span class="sp-w-live"></span><img class="sp-w-lk" src="./img/locker-wordmark.svg" alt="" decoding="sync"/></div><p class="sp-sub"></p></div>';
    document.body.appendChild(el);
    // WCAG 2.5.2: skip on a completed tap (click), not on touch-down, and the overlay consumes
    // that tap so nothing underneath is activated. Any key skips too (focus moves as usual).
    el.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); finish(); });
    window.addEventListener('keydown', finish, {once: true, capture: true});
    var rain = el.querySelector('.sp-rain'), word = el.querySelector('.sp-word'), live = el.querySelector('.sp-w-live'), sub = el.querySelector('.sp-sub');
    var FROM = 'PRIVACYSAFE', TO = 'LOCKER', CAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%+=/';
    // Where each wordmark's letters sit in its frame (measured from the files; PRIVACYSAFE without
    // the ®). The live text is fitted to these, so each handover lands letter on letter.
    var SPAN = {from: [0, 0.9424], to: [0.1891, 0.7648]}, fit = null;
    function fitFor(word, span) {
      var box = live.getBoundingClientRect().width, c = document.createElement('canvas').getContext('2d');
      c.font = getComputedStyle(live).font;
      var m = c.measureText(word), ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      var ls = (box * (span[1] - span[0]) - ink) / (word.length - 1);
      return {ls: ls, x: box * span[0] + m.actualBoundingBoxLeft};
    }
    function place(u) {   // spacing and offset glide from PRIVACYSAFE's to LOCKER's
      if (!fit) fit = {a: fitFor(FROM, SPAN.from), b: fitFor(TO, SPAN.to)};
      var e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      live.style.letterSpacing = (fit.a.ls + (fit.b.ls - fit.a.ls) * e).toFixed(2) + 'px';
      live.style.transform = 'translateX(' + (fit.a.x + (fit.b.x - fit.a.x) * e).toFixed(2) + 'px)';   // can be negative (padding can't)
    }
    var T2 = (window.lockerI18n && window.lockerI18n.t('homeTitle')) || 'Share without worry.';
    var rows = Math.ceil(window.innerHeight / 20) + 2, cols = Math.ceil(window.innerWidth / 7.5) + 4, lines = [];
    for (var r = 0; r < rows; r++) { var s = ''; for (var c = 0; c < cols; c++) s += rnd(GLYPHS); lines.push(s); }
    var start = performance.now(), morphed = false;
    timers.push(setInterval(function () {   // about 15 frames a second, like a readout
      var t = performance.now() - start;
      for (var k = 0; k < 4; k++) {   // the ciphertext keeps streaming
        var i = Math.floor(Math.random() * rows), j = Math.floor(Math.random() * (cols - 12));
        var piece = ''; for (var n = 0; n < 12; n++) piece += rnd(GLYPHS);
        lines[i] = lines[i].slice(0, j) + piece + lines[i].slice(j + 12);
      }
      rain.textContent = lines.join('\n');
      // The title: the PRIVACYSAFE® wordmark, then (with the key morph, 0.55 to 1.15 s) live
      // Stack Sans Text encrypts it letter by letter while it shrinks, and decrypts into LOCKER,
      // which hands over to the LOCKER wordmark.
      if (t > 550 && t < 1150) {
        var u = (t - 550) / 600, len = Math.round(FROM.length + (TO.length - FROM.length) * (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2)), w = '';
        for (var i = 0; i < len; i++) {
          if (u < .5) w += i < (u / .5) * (len + 3) ? rnd(CAPS) : (FROM.charAt(i) || rnd(CAPS));
          else w += i < ((u - .5) / .5) * (TO.length + 3) - 3 ? TO.charAt(i) : rnd(CAPS);
        }
        live.textContent = w; place(u); word.classList.add('live');
      } else if (t >= 1150) { live.textContent = TO; place(1); word.classList.add('done'); }
      sub.textContent = t < 450 ? '' : scramble(T2, Math.min(1, (t - 450) / 700));
      if (t > 550 && !morphed) { morphed = true; morph(el, 600); }
      if (t > 1150 && !el.classList.contains('locked')) el.classList.add('locked');
      if (t > 1800) finish();
    }, 66));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
