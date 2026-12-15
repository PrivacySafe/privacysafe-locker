/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * "Take photo": the same button and the same result on phones and desktops.
 *
 *   Phones and tablets (browsers that support <input capture>): the device's own
 *   camera app opens. Locker never gets camera access; it only receives the finished
 *   photo, exactly like choosing a file. Location and other photo details are then
 *   removed on the Lock it step, as for any photo.
 *
 *   Desktops: a Locker viewfinder opens. The camera starts only when the person
 *   presses Take photo, needs the browser's permission, and stops the moment the
 *   picture is taken or the viewfinder is closed. The picture is drawn to a canvas
 *   and saved as a new JPEG, so it carries no details at all (no location, camera
 *   model or time). Frames never leave the device: nothing is uploaded until the
 *   person locks the photo, encrypted like any file. No microphone is ever requested.
 *
 *   take({facing: 'environment' | 'user'}) resolves to a Blob (with .name) or null.
 *   available() resolves to true when either path can work here.
 */
(function () {
  'use strict';
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }
  var SVGNS = 'http://www.w3.org/2000/svg';

  function nativeCapture() {
    try { return 'capture' in HTMLInputElement.prototype; } catch (_) { return false; }
  }
  function viewfinderPossible() {
    // The viewfinder saves the picture through a canvas, which Tor Browser blocks.
    return !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (!window.lockerCanReadCanvas || window.lockerCanReadCanvas());
  }
  function available() {
    if (nativeCapture()) return Promise.resolve(true);
    if (!viewfinderPossible()) return Promise.resolve(false);
    // Device kinds are listed without asking permission (labels stay hidden).
    if (!navigator.mediaDevices.enumerateDevices) return Promise.resolve(true);
    return navigator.mediaDevices.enumerateDevices().then(function (list) {
      return list.some(function (d) { return d.kind === 'videoinput'; });
    }).catch(function () { return true; });
  }

  function take(opts) {
    opts = opts || {};
    var facing = opts.facing === 'user' ? 'user' : 'environment';
    if (nativeCapture()) return viaNative(facing);
    if (viewfinderPossible()) return viaViewfinder(facing);
    return Promise.resolve(null);
  }

  function viaNative(facing) {
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', facing);
      input.className = 'sr-only'; input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
      var settled = false;
      function finish(v) { if (settled) return; settled = true; input.remove(); resolve(v); }
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f || !/^image\//.test(f.type || 'image/')) return finish(null);
        var name = /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name || '') ? f.name : 'Photo.' + ((f.type || 'image/jpeg').split('/')[1] || 'jpg');
        var b = f.slice(0, f.size, f.type || 'image/jpeg'); b.name = name;
        finish(b);
      });
      input.addEventListener('cancel', function () { finish(null); });
      document.body.appendChild(input);
      input.click();
    });
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(name) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u); return s;
  }
  function button(cls, label, iconName) {
    var b = el('button', cls); b.type = 'button';
    if (iconName) b.appendChild(icon(iconName));
    b.appendChild(el('span', '', label)); return b;
  }

  function viaViewfinder(facing) {
    return new Promise(function (resolve) {
      var last = document.activeElement, stream = null, still = null, stillURL = null, settled = false, devices = 0;
      var overlay = el('div', 'camera-overlay');
      var card = el('div', 'camera-card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
      var h = el('h2', '', T('camTitle')); h.id = 'camera-title'; h.tabIndex = -1; card.setAttribute('aria-labelledby', h.id);
      var stage = el('div', 'camera-stage');
      var video = el('video', 'camera-video'); video.muted = true; video.playsInline = true; video.autoplay = true;
      video.setAttribute('playsinline', ''); video.setAttribute('aria-label', T('camTitle'));
      var img = el('img', 'camera-still'); img.alt = T('camYourPhoto'); img.hidden = true;
      stage.appendChild(video); stage.appendChild(img);
      var note = el('p', 'muted small camera-note', T('camPrivacy'));
      var status = el('p', 'camera-status', T('camStarting')); status.setAttribute('role', 'status');
      var row = el('div', 'camera-buttons');
      var shoot = button('btn primary', T('camTake'), 'camera'); shoot.disabled = true;
      var flip = button('btn ghost', T('camSwitch')); flip.hidden = true;
      var use = button('btn primary', T('camUse'), 'check'); use.hidden = true;
      var retake = button('btn ghost', T('camRetake')); retake.hidden = true;
      var cancel = button('btn ghost', T('cancel'));
      row.append(shoot, use, flip, retake, cancel);
      card.append(h, stage, status, row, note); overlay.appendChild(card);
      var behind = [].filter.call(document.body.children, function (n) { return n.tagName !== 'SCRIPT'; });
      behind.forEach(function (n) { n.setAttribute('inert', ''); });
      document.body.appendChild(overlay); document.body.classList.add('camera-open');

      function stop() {
        if (stream) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
        stream = null; video.srcObject = null;
      }
      function done(result) {
        if (settled) return; settled = true;
        stop();
        if (stillURL) URL.revokeObjectURL(stillURL);
        overlay.remove(); document.body.classList.remove('camera-open');
        behind.forEach(function (n) { n.removeAttribute('inert'); });
        document.removeEventListener('visibilitychange', onHidden);
        if (last && document.contains(last) && last.focus) last.focus();
        resolve(result);
      }
      // Leaving the tab turns the camera off; it can be restarted with Retake.
      function onHidden() { if (document.hidden && stream) { stop(); shoot.disabled = true; status.textContent = T('camPaused'); retake.hidden = false; } }
      document.addEventListener('visibilitychange', onHidden);

      function start() {
        stop();
        shoot.disabled = true; status.textContent = T('camStarting');
        video.classList.toggle('mirror', facing === 'user');
        navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: facing}, width: {ideal: 1920}, height: {ideal: 1080}}})
          .then(function (s) {
            if (settled) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
            stream = s; video.srcObject = s;
            return video.play().catch(function () {}).then(function () {
              shoot.disabled = false; status.textContent = ''; shoot.focus();
              if (navigator.mediaDevices.enumerateDevices) navigator.mediaDevices.enumerateDevices().then(function (l) {
                devices = l.filter(function (d) { return d.kind === 'videoinput'; }).length; flip.hidden = devices < 2 || !!still;
              }).catch(function () {});
            });
          })
          .catch(function (err) {
            var name = err && err.name;
            status.textContent = name === 'NotAllowedError' || name === 'SecurityError' ? T('camDenied') : name === 'NotFoundError' || name === 'OverconstrainedError' ? T('camNone') : T('camFailed');
            cancel.focus();
          });
      }
      shoot.addEventListener('click', function () {
        var w = video.videoWidth, hgt = video.videoHeight;
        if (!stream || !w || !hgt) return;
        var canvas = document.createElement('canvas'); canvas.width = w; canvas.height = hgt;
        canvas.getContext('2d').drawImage(video, 0, 0, w, hgt);
        stop();
        stage.classList.add('flash');
        setTimeout(function () { stage.classList.remove('flash'); }, 200);
        canvas.toBlob(function (blob) {
          if (!blob) { status.textContent = T('camFailed'); return; }
          blob.name = 'Photo.jpg'; still = blob;
          stillURL = URL.createObjectURL(blob); img.src = stillURL;
          img.hidden = false; video.hidden = true;
          shoot.hidden = true; flip.hidden = true; use.hidden = false; retake.hidden = false;
          status.textContent = T('camTaken'); use.focus();
        }, 'image/jpeg', 0.92);
      });
      retake.addEventListener('click', function () {
        still = null; if (stillURL) { URL.revokeObjectURL(stillURL); stillURL = null; }
        img.hidden = true; img.removeAttribute('src'); video.hidden = false;
        shoot.hidden = false; use.hidden = true; retake.hidden = true; start();
      });
      flip.addEventListener('click', function () { facing = facing === 'user' ? 'environment' : 'user'; start(); });
      use.addEventListener('click', function () { done(still); });
      cancel.addEventListener('click', function () { done(null); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); done(null); return; }
        if (e.key !== 'Tab') return;
        var f = [].filter.call(card.querySelectorAll('button:not([disabled])'), function (n) { return !n.hidden; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      h.focus();
      start();
    });
  }

  window.lockerCamera = {available: available, take: take, mode: function () { return nativeCapture() ? 'native' : viewfinderPossible() ? 'viewfinder' : 'none'; }};
}());
