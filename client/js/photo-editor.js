/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Photo editing before a photo is locked: hide things (pixelate, blur or a solid
 * fill, as a box or a brush), crop, rotate, touch up and adjust. All in this
 * browser, on a canvas; nothing is sent anywhere and no outside code or model is used.
 *
 *   edit(blob) -> Promise<Blob with .name, or null if canceled>
 *   supported(type) -> boolean
 *
 * Hiding is permanent in the saved photo: the edited pixels replace the originals,
 * and the result is a new image file without any of the original's hidden details.
 * Pixelate and blur work from a much smaller copy, so the detail is gone, not just
 * softened. For text that must never be read, use Fill.
 *
 * "Find faces" appears only in browsers with a built-in face detector
 * (window.FaceDetector); otherwise faces are covered with the box or brush.
 */
(function () {
  'use strict';
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }
  var SVGNS = 'http://www.w3.org/2000/svg', MAX_SIDE = 4096, MAX_UNDO = 12;
  var TYPES = /^image\/(jpeg|png|webp|avif|bmp|heic|heif)$/;
  // Needs to read pixels back from a canvas, which Tor Browser blocks (see lockdown.js).
  function supported(type) { return TYPES.test(String(type || '').toLowerCase()) && (!window.lockerCanReadCanvas || window.lockerCanReadCanvas()); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(name) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u); return s;
  }
  function button(cls, label, iconName, title) {
    var b = el('button', cls); b.type = 'button'; if (iconName) b.appendChild(icon(iconName));
    if (label) b.appendChild(el('span', '', label)); if (title) { b.setAttribute('aria-label', title); b.title = title; }
    return b;
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function copy(src) { var c = canvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c; }

  function decode(blob) {
    var viaImg = function () {
      return new Promise(function (res, rej) {
        var u = URL.createObjectURL(blob), i = new Image();
        i.onload = function () { URL.revokeObjectURL(u); res(i); }; i.onerror = function () { URL.revokeObjectURL(u); rej(Error('decode')); }; i.src = u;
      });
    };
    return window.createImageBitmap ? createImageBitmap(blob, {imageOrientation: 'from-image'}).catch(viaImg) : viaImg();
  }

  // ---------- effects ----------
  function pixelated(src) {
    var block = Math.max(8, Math.round(Math.max(src.width, src.height) / 56));
    var small = canvas(src.width / block, src.height / block), g = small.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, small.width, small.height);
    var out = canvas(src.width, src.height), o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(small, 0, 0, out.width, out.height);
    return out;
  }
  function blurred(src) {
    // Two passes through a copy 1/24 the size: the detail is discarded, then smoothed.
    var f = Math.max(12, Math.round(Math.max(src.width, src.height) / 48)), cur = src;
    for (var pass = 0; pass < 2; pass++) {
      var small = canvas(src.width / f, src.height / f), g = small.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, small.width, small.height);
      var big = canvas(src.width, src.height), b = big.getContext('2d'); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; b.drawImage(small, 0, 0, big.width, big.height);
      cur = big; f = Math.max(6, Math.round(f / 2));
    }
    return cur;
  }
  function filled(src, color) { var c = canvas(src.width, src.height), g = c.getContext('2d'); g.fillStyle = color || '#111'; g.fillRect(0, 0, c.width, c.height); return c; }
  // Applies effect where mask (a canvas the same size) is opaque.
  function applyMasked(work, effect, mask) {
    var e = effect === 'pixel' ? pixelated(work) : effect === 'blur' ? blurred(work) : filled(work);
    var g = e.getContext('2d'); g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
    work.getContext('2d').drawImage(e, 0, 0);
  }

  // Brightness, contrast, saturation (-100..100) and warmth, per pixel (works in every browser).
  function adjust(src, a) {
    var out = copy(src), g = out.getContext('2d'), img = g.getImageData(0, 0, out.width, out.height), d = img.data;
    var br = a.brightness * 1.28, ct = (a.contrast + 100) / 100, sat = (a.saturation + 100) / 100, warm = a.warmth * 0.3;
    ct = ct * ct;
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i], gg = d[i + 1], b = d[i + 2];
      r = (r - 128) * ct + 128 + br + warm; gg = (gg - 128) * ct + 128 + br; b = (b - 128) * ct + 128 + br - warm;
      var l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      d[i] = l + (r - l) * sat; d[i + 1] = l + (gg - l) * sat; d[i + 2] = l + (b - l) * sat;
    }
    g.putImageData(img, 0, 0);
    return out;
  }
  // Touch up: stretch each channel between its 0.5th and 99.5th percentiles, gently.
  function touchUp(src) {
    var out = copy(src), g = out.getContext('2d'), img = g.getImageData(0, 0, out.width, out.height), d = img.data, n = d.length / 4;
    var lo = [], hi = [];
    for (var ch = 0; ch < 3; ch++) {
      var hist = new Uint32Array(256); for (var i = ch; i < d.length; i += 4) hist[d[i]]++;
      var acc = 0, a = 0, b = 255;
      for (a = 0; a < 256; a++) { acc += hist[a]; if (acc > n * 0.005) break; }
      acc = 0; for (b = 255; b >= 0; b--) { acc += hist[b]; if (acc > n * 0.005) break; }
      lo.push(a); hi.push(Math.max(a + 1, b));
    }
    var map = [0, 1, 2].map(function (c) { var m = new Uint8ClampedArray(256), sc = 255 / (hi[c] - lo[c]); for (var v = 0; v < 256; v++) m[v] = v + (((v - lo[c]) * sc) - v) * 0.75; return m; });
    for (var j = 0; j < d.length; j += 4) { d[j] = map[0][d[j]]; d[j + 1] = map[1][d[j + 1]]; d[j + 2] = map[2][d[j + 2]]; }
    g.putImageData(img, 0, 0);
    return out;
  }
  function flipped(src) { var c = canvas(src.width, src.height), g = c.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; }
  function rotated(src) { var c = canvas(src.height, src.width), g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, 0, 0); return c; }

  function edit(blob) {
    return decode(blob).then(function (bmp) {
      var scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      var work = canvas(bmp.width * scale, bmp.height * scale); work.getContext('2d').drawImage(bmp, 0, 0, work.width, work.height);
      if (bmp.close) bmp.close();
      return ui(blob, work);
    }, function () { throw Error('decode'); });
  }

  function ui(blob, work) {
    return new Promise(function (resolve) {
      var last = document.activeElement, undo = [], tool = 'hide', effect = 'blur', shape = 'brush', brush = 0.05, pen = {color: '#FB521F', size: 0.012}, text = {value: '', color: '#FFFFFF', size: 0.06}, cropRect = null, square = false, adj = null, adjBase = null;
      var overlay = el('div', 'editor-overlay'), card = el('div', 'editor-card');
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
      var bar = el('div', 'editor-top');
      var h = el('h2', '', T('peTitle')); h.id = 'pe-title'; h.tabIndex = -1; card.setAttribute('aria-labelledby', h.id);
      var cancel = button('btn ghost small', T('cancel')), undoB = button('icon-btn editor-undo', '', 'undo', T('peUndo')), done = button('btn primary small', T('done'), 'check');
      undoB.disabled = true;
      bar.append(cancel, h, undoB, done);
      var stage = el('div', 'editor-stage'), view = el('div', 'editor-view');
      var shown = work, ov = canvas(work.width, work.height);
      ov.className = 'editor-ov'; ov.setAttribute('aria-hidden', 'true');
      work.className = 'editor-img'; work.setAttribute('role', 'img'); work.setAttribute('aria-label', T('peImage'));
      view.append(work, ov); stage.appendChild(view);
      var status = el('p', 'editor-status'); status.setAttribute('role', 'status');
      var tabs = el('div', 'editor-tabs'); tabs.setAttribute('role', 'toolbar'); tabs.setAttribute('aria-label', T('peTitle'));
      var panel = el('div', 'editor-panel');
      // Like Signal's editor: hide (blur, pixelate, fill, faces), draw, text, crop, adjust, rotate, flip.
      var TABS = [['hide', 'peHide', 'blur'], ['draw', 'peDraw', 'pencil'], ['text', 'peText', 'text'], ['crop', 'peCrop', 'crop'], ['adjust', 'peAdjust', 'sliders']];
      TABS.forEach(function (t) {
        var b = button('editor-tab', T(t[1]), t[2]); b.setAttribute('aria-pressed', 'false'); b.dataset.tool = t[0];
        b.addEventListener('click', function () { setTool(t[0]); });
        tabs.appendChild(b);
      });
      var rot = button('editor-tab', T('peRotate'), 'rotate'); tabs.appendChild(rot);
      var flip = button('editor-tab', T('peFlip'), 'flip'); tabs.appendChild(flip);
      card.append(bar, stage, status, panel, tabs); overlay.appendChild(card);
      var behind = [].filter.call(document.body.children, function (n) { return n.tagName !== 'SCRIPT'; });
      behind.forEach(function (n) { n.setAttribute('inert', ''); });
      document.body.appendChild(overlay); document.body.classList.add('camera-open');

      function finish(v) {
        overlay.remove(); document.body.classList.remove('camera-open'); behind.forEach(function (n) { n.removeAttribute('inert'); });
        if (last && document.contains(last) && last.focus) last.focus();
        resolve(v);
      }
      function push() { undo.push(copy(work)); if (undo.length > MAX_UNDO) undo.shift(); undoB.disabled = false; }
      function replace(c) {
        work.width = c.width; work.height = c.height; work.getContext('2d').drawImage(c, 0, 0);
        ov.width = c.width; ov.height = c.height; clearOv();
      }
      function clearOv() { ov.getContext('2d').clearRect(0, 0, ov.width, ov.height); }
      undoB.addEventListener('click', function () { if (!undo.length) return; commitAdjust(true); replace(undo.pop()); undoB.disabled = !undo.length; cropRect = null; status.textContent = T('peUndone'); });
      flip.addEventListener('click', function () { commitAdjust(); push(); replace(flipped(work)); cropRect = null; status.textContent = T('peFlipped'); });
      rot.addEventListener('click', function () { commitAdjust(); push(); replace(rotated(work)); cropRect = null; status.textContent = T('peRotated'); });

      // ---------- tool panels ----------
      function seg(name, options, value, onChange) {
        var g = el('div', 'editor-seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name);
        options.forEach(function (o) {
          var b = button('seg-btn', T(o[1]), o[2]); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(o[0] === value));
          b.addEventListener('click', function () { [].forEach.call(g.children, function (x) { x.setAttribute('aria-checked', String(x === b)); }); onChange(o[0]); });
          g.appendChild(b);
        });
        return g;
      }
      function slider(id, labelKey, min, max, value, onInput, onChange) {
        var row = el('div', 'editor-slider'), lab = el('label', '', T(labelKey)); lab.htmlFor = id;
        var r = el('input'); r.type = 'range'; r.id = id; r.min = min; r.max = max; r.value = value;
        r.addEventListener('input', function () { onInput(Number(r.value)); });
        if (onChange) r.addEventListener('change', function () { onChange(Number(r.value)); });
        row.append(lab, r); return row;
      }
      function setTool(t) {
        if (tool === 'adjust' && t !== 'adjust') commitAdjust();
        tool = t; cropRect = null; clearOv(); status.textContent = '';
        [].forEach.call(tabs.querySelectorAll('[data-tool]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.tool === t)); });
        panel.replaceChildren();
        view.classList.toggle('is-crop', t === 'crop'); view.classList.toggle('is-draw', t === 'hide' || t === 'crop' || t === 'draw' || t === 'text');
        if (t === 'hide') {
          panel.append(seg(T('peHow'), [['pixel', 'pePixel', 'pixel'], ['blur', 'peBlur', 'blur'], ['fill', 'peFill', 'fill']], effect, function (v) { effect = v; }),
            seg(T('peShape'), [['box', 'peBox', 'box'], ['brush', 'peBrush', 'brush']], shape, function (v) { shape = v; sizeRow.hidden = v !== 'brush'; }));
          var sizeRow = slider('pe-size', 'peSize', 2, 15, Math.round(brush * 100), function (v) { brush = v / 100; });
          sizeRow.hidden = shape !== 'brush'; panel.appendChild(sizeRow);
          if ('FaceDetector' in window) {
            var faces = button('btn ghost small', T('peFaces'), 'face');
            faces.addEventListener('click', function () {
              status.textContent = T('peFinding');
              new window.FaceDetector({fastMode: false, maxDetectedFaces: 30}).detect(work).then(function (list) {
                if (!list.length) { status.textContent = T('peNoFaces'); return; }
                push();
                var mask = canvas(work.width, work.height), m = mask.getContext('2d'); m.fillStyle = '#000';
                list.forEach(function (f) { var b = f.boundingBox, px = b.width * 0.22, py = b.height * 0.28; m.beginPath(); m.ellipse(b.x + b.width / 2, b.y + b.height / 2, b.width / 2 + px, b.height / 2 + py, 0, 0, Math.PI * 2); m.fill(); });
                applyMasked(work, effect, mask);
                status.textContent = T('peFacesDone', {n: String(list.length)});
              }).catch(function () { status.textContent = T('peNoFaces'); });
            });
            panel.appendChild(faces);
          }
          panel.appendChild(el('p', 'muted small editor-hint', T('peHideHint')));
        } else if (t === 'draw' || t === 'text') {
          // Colors as named choices (not color alone: each swatch has a name for screen readers).
          var COLORS = [['#FFFFFF', 'peWhite'], ['#111111', 'peBlack'], ['#FB521F', 'peOrange'], ['#FFD43B', 'peYellow'], ['#3B82F6', 'peBlue'], ['#22C55E', 'peGreen']];
          var cur = t === 'draw' ? pen : text;
          var sw = el('div', 'editor-swatches'); sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', T('peColor'));
          COLORS.forEach(function (c) {
            var b = el('button', 'editor-swatch'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', T(c[1])); b.style.background = c[0];
            b.setAttribute('aria-checked', String(cur.color === c[0]));
            b.addEventListener('click', function () { cur.color = c[0]; [].forEach.call(sw.children, function (x) { x.setAttribute('aria-checked', String(x === b)); }); });
            sw.appendChild(b);
          });
          panel.appendChild(sw);
          if (t === 'draw') {
            panel.append(slider('pe-pen', 'peSize', 1, 6, Math.round(pen.size * 500), function (v) { pen.size = v / 500; }), el('p', 'muted small editor-hint', T('peDrawHint')));
          } else {
            var tid = 'pe-text-input', tl = el('label', 'field-label', T('peText')); tl.htmlFor = tid;
            var ti = el('input', 'field'); ti.id = tid; ti.type = 'text'; ti.maxLength = 120; ti.autocomplete = 'off'; ti.value = text.value; ti.placeholder = T('peTextPh');
            ti.addEventListener('input', function () { text.value = ti.value; });
            panel.append(tl, ti, slider('pe-ts', 'peSize', 3, 14, Math.round(text.size * 100), function (v) { text.size = v / 100; }), el('p', 'muted small editor-hint', T('peTextHint')));
          }
        } else if (t === 'crop') {
          var applyCrop = button('btn primary small', T('peApplyCrop'), 'crop'); applyCrop.disabled = true;
          panel.append(seg(T('peShape'), [['free', 'peFree'], ['square', 'peSquare']], square ? 'square' : 'free', function (v) { square = v === 'square'; }), applyCrop,
            el('p', 'muted small editor-hint', T('peCropHint')));
          applyCrop.addEventListener('click', function () {
            if (!cropRect) return;
            var r = norm(cropRect); if (r.w < 8 || r.h < 8) return;
            push(); var c = canvas(r.w, r.h); c.getContext('2d').drawImage(work, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); replace(c);
            cropRect = null; applyCrop.disabled = true; status.textContent = T('peCropped');
          });
          panel.applyCrop = applyCrop;
        } else if (t === 'adjust') {
          adjBase = copy(work); adj = {brightness: 0, contrast: 0, saturation: 0, warmth: 0};
          var redraw = 0, live = function (k) { return function (v) { adj[k] = v; cancelAnimationFrame(redraw); redraw = requestAnimationFrame(function () { replace(adjust(adjBase, adj)); }); }; };
          var auto = button('btn ghost small', T('peTouchUp'), 'sparkle');
          auto.addEventListener('click', function () { commitAdjust(); push(); replace(touchUp(work)); adjBase = copy(work); status.textContent = T('peTouched'); setTool('adjust'); });
          panel.append(auto, slider('pe-b', 'peBright', -100, 100, 0, live('brightness')), slider('pe-c', 'peContrast', -100, 100, 0, live('contrast')),
            slider('pe-s', 'peSat', -100, 100, 0, live('saturation')), slider('pe-w', 'peWarm', -100, 100, 0, live('warmth')));
        }
      }
      // Adjustments are previewed live and become one undo step when you move on.
      function commitAdjust(discard) {
        if (!adjBase) return;
        var changed = adj && (adj.brightness || adj.contrast || adj.saturation || adj.warmth);
        if (changed && !discard) { undo.push(adjBase); if (undo.length > MAX_UNDO) undo.shift(); undoB.disabled = false; }
        adjBase = null; adj = null;
      }

      // ---------- drawing on the photo ----------
      function pt(e) { var r = ov.getBoundingClientRect(); return {x: (e.clientX - r.left) * ov.width / r.width, y: (e.clientY - r.top) * ov.height / r.height}; }
      function norm(r) {
        var x = Math.max(0, Math.min(r.x0, r.x1)), y = Math.max(0, Math.min(r.y0, r.y1));
        var w = Math.min(work.width, Math.max(r.x0, r.x1)) - x, hh = Math.min(work.height, Math.max(r.y0, r.y1)) - y;
        return {x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh)};
      }
      var drag = null, path = [];
      ov.addEventListener('pointerdown', function (e) {
        if (tool === 'text') {
          // Text goes where the photo is tapped, outlined so it reads on any background.
          var v = (text.value || '').trim(); if (!v) { status.textContent = T('peTextHint'); return; }
          e.preventDefault(); var at = pt(e), g = work.getContext('2d'), size = Math.max(12, text.size * Math.max(work.width, work.height));
          push(); g.save(); g.font = '700 ' + Math.round(size) + 'px "Stack Sans Text", Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineJoin = 'round'; g.lineWidth = size / 6; g.strokeStyle = text.color === '#111111' ? '#FFFFFF' : '#111111'; g.strokeText(v, at.x, at.y);
          g.fillStyle = text.color; g.fillText(v, at.x, at.y); g.restore(); status.textContent = T('peTextAdded');
          return;
        }
        if (tool !== 'hide' && tool !== 'crop' && tool !== 'draw') return;
        e.preventDefault(); ov.setPointerCapture(e.pointerId);
        var p = pt(e); drag = {x0: p.x, y0: p.y, x1: p.x, y1: p.y}; path = [p];
      });
      ov.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var p = pt(e), g = ov.getContext('2d'), lw = Math.max(work.width, work.height) / 400;
        drag.x1 = p.x; drag.y1 = p.y;
        if (tool === 'crop' && square) { var side = Math.max(Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); drag.x1 = drag.x0 + side * Math.sign(drag.x1 - drag.x0 || 1); drag.y1 = drag.y0 + side * Math.sign(drag.y1 - drag.y0 || 1); }
        clearOv();
        if (tool === 'draw' || (tool === 'hide' && shape === 'brush')) {
          path.push(p);
          g.lineCap = g.lineJoin = 'round';
          g.lineWidth = (tool === 'draw' ? pen.size : brush) * Math.max(work.width, work.height); g.strokeStyle = tool === 'draw' ? pen.color : 'rgba(251,82,31,.45)';
          g.beginPath(); path.forEach(function (q, i) { if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.stroke();
        } else {
          var r = norm(drag);
          if (tool === 'crop') { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, ov.width, ov.height); g.clearRect(r.x, r.y, r.w, r.h); }
          else { g.fillStyle = 'rgba(251,82,31,.25)'; g.fillRect(r.x, r.y, r.w, r.h); }
          g.setLineDash([lw * 4, lw * 3]); g.lineWidth = lw; g.strokeStyle = '#fff'; g.strokeRect(r.x, r.y, r.w, r.h);
        }
      });
      function up() {
        if (!drag) return;
        var d = drag; drag = null;
        if (tool === 'crop') { cropRect = d; if (panel.applyCrop) panel.applyCrop.disabled = norm(d).w < 8 || norm(d).h < 8; return; }
        clearOv();
        if (tool === 'draw') {
          var dg = work.getContext('2d'); push(); dg.save(); dg.lineCap = dg.lineJoin = 'round'; dg.lineWidth = pen.size * Math.max(work.width, work.height); dg.strokeStyle = pen.color;
          dg.beginPath(); path.forEach(function (q, i) { if (i) dg.lineTo(q.x, q.y); else dg.moveTo(q.x, q.y); }); if (path.length === 1) dg.lineTo(path[0].x + 0.1, path[0].y);
          dg.stroke(); dg.restore(); status.textContent = T('peDrawn'); return;
        }
        var mask = canvas(work.width, work.height), m = mask.getContext('2d');
        if (shape === 'brush') {
          m.lineCap = m.lineJoin = 'round'; m.lineWidth = brush * Math.max(work.width, work.height); m.strokeStyle = '#000';
          m.beginPath(); path.forEach(function (q, i) { if (i) m.lineTo(q.x, q.y); else m.moveTo(q.x, q.y); });
          if (path.length === 1) m.lineTo(path[0].x + 0.1, path[0].y); m.stroke();
        } else {
          var r = norm(d); if (r.w < 4 || r.h < 4) return;
          m.fillStyle = '#000'; m.fillRect(r.x, r.y, r.w, r.h);
        }
        push(); applyMasked(work, effect, mask); status.textContent = T('peHidden');
      }
      ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', function () { drag = null; clearOv(); });

      cancel.addEventListener('click', function () { finish(null); });
      done.addEventListener('click', function () {
        commitAdjust();
        // A new file from the canvas: none of the original's hidden details come along.
        var png = /png/.test(blob.type), type = png ? 'image/png' : 'image/jpeg';
        done.disabled = true;
        work.toBlob(function (out) {
          if (!out) { done.disabled = false; status.textContent = T('exFailed'); return; }
          out.name = String(blob.name || 'Photo').replace(/\.[^.]+$/, '') + (png ? '.png' : '.jpg');
          out.edited = true;
          finish(out);
        }, type, 0.92);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); finish(null); return; }
        if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undoB.click(); return; }
        if (e.key !== 'Tab') return;
        var f = [].filter.call(card.querySelectorAll('button:not([disabled]), input'), function (n) { return n.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      setTool('hide');
      h.focus();
    });
  }

  window.lockerPhotoEditor = {edit: edit, supported: supported, _effects: {pixelated: pixelated, blurred: blurred, adjust: adjust, touchUp: touchUp}};
}());
