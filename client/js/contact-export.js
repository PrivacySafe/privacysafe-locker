/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Contact card: QR code, Export and Import, all in this browser. Nothing is uploaded.
 *
 *   qrSVG(card)          a "scan to save contact" QR code (vCard text, no photo).
 *                        Exports use this one, not the Locker link, because a
 *                        Locker link stops working when the Locker expires.
 *   openExport(card, o)  the Export sheet: ZIP, Markdown, web page, PDF or PNG.
 *                        Markdown and web page ask first whether to save the photo
 *                        and QR code as JPG files beside them.
 *   importFile(file)     reads a .zip or .md made by Export back into a card.
 *                        Markdown fills every field but the photo; a ZIP brings
 *                        the photo too (re-encoded through a canvas like any photo).
 */
(function () {
  'use strict';
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k; }
  function CC() { return window.lockerContactCard; }
  function FF() { return window.lockerContactFiles; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  var FONT = '"Stack Sans Text", Inter, "Liberation Sans", "DejaVu Sans", "Noto Sans", sans-serif';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(name) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u); return s;
  }
  function button(cls, label, iconName) { var b = el('button', cls); b.type = 'button'; if (iconName) b.appendChild(icon(iconName)); b.appendChild(el('span', '', label)); return b; }
  function photoBytes(b64) { var bin = atob(b64), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function labelFor(id) { return id === 'email' ? T('email') : id === 'website' ? T('cWebsite') : id === 'phone' ? T('cPhone') : CC().service(id).label; }

  // ---------- QR ----------
  function qrSVG(card) {
    var q = CC().qrVCard(card);
    if (!q || !window.lockerQRCodeSVG) return null;
    try { return {svg: window.lockerQRCodeSVG(q.text, {utf8: true, max: 1000, logo: false, label: T('pngScan')}), trimmed: q.trimmed}; }
    catch (_) { return null; }
  }
  function loadImage(src) {
    return new Promise(function (resolve, reject) { var i = new Image(); i.onload = function () { resolve(i); }; i.onerror = function () { reject(Error('image')); }; i.src = src; });
  }
  // An SVG drawn to a canvas needs its own size, or browsers use 300 x 150 and crop it.
  function svgImage(svg, px) {
    if (px) svg = svg.replace(/^<svg /, '<svg width="' + px + '" height="' + px + '" ');
    var url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
    return loadImage(url).then(function (i) { URL.revokeObjectURL(url); return i; }, function (e) { URL.revokeObjectURL(url); throw e; });
  }
  function toBlob(canvas, type, q) { return new Promise(function (res, rej) { canvas.toBlob(function (b) { b ? res(b) : rej(Error('image')); }, type, q); }); }
  // The QR code as a white JPG (for saving next to Markdown or a web page).
  // QR codes are saved as PNG: lossless, so every module edge stays sharp for scanning
  // (JPEG compression can blur them).
  function qrPNG(card, px) {
    var q = qrSVG(card); if (!q || !(!window.lockerCanReadCanvas || window.lockerCanReadCanvas())) return Promise.resolve(null);
    return svgImage(q.svg, px || 1024).then(function (img) {
      var c = document.createElement('canvas'); c.width = c.height = px || 1024;
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, c.width, c.height);
      return toBlob(c, 'image/png');
    });
  }

  // ---------- drawing the card (PNG, PDF) ----------
  var iconCache = {}, iconDoc = null;
  function iconImage(name, color) {
    var key = name + color;
    if (iconCache[key]) return iconCache[key];
    var docP = iconDoc || (iconDoc = fetch('./img/icons.svg', {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer'}).then(function (r) { return r.text(); })
      .then(function (t) { return new DOMParser().parseFromString(t, 'image/svg+xml'); }));
    return (iconCache[key] = docP.then(function (d) {
      var sym = d.getElementById('i-' + name); if (!sym) throw Error('icon');
      var inner = [].map.call(sym.childNodes, function (n) { return new XMLSerializer().serializeToString(n); }).join('').replace(/currentColor/g, color);
      return svgImage('<svg xmlns="' + SVGNS + '" viewBox="' + (sym.getAttribute('viewBox') || '0 0 24 24') + '" width="96" height="96" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>');
    }).catch(function () { return null; }));
  }
  function wrap(g, text, max, maxLines) {
    var lines = [];
    String(text).split('\n').forEach(function (para) {
      var line = '';
      para.split(/(\s+)/).forEach(function (tok) {
        var tryLine = line + tok;
        if (g.measureText(tryLine).width <= max || !line.trim()) {
          if (g.measureText(tryLine).width > max) {   // one long word (or text without spaces): break by character
            Array.from(tok).forEach(function (ch) { if (g.measureText(line + ch).width > max && line) { lines.push(line); line = ch; } else line += ch; });
          } else line = tryLine;
        } else { lines.push(line.trim()); line = tok.trim(); }
      });
      lines.push(line.trim());
    });
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = fit(g, lines[maxLines - 1] + '…', max); }
    return lines;
  }
  function fit(g, text, max) { if (g.measureText(text).width <= max) return text; var a = Array.from(text); while (a.length && g.measureText(a.join('') + '…').width > max) a.pop(); return a.join('') + '…'; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // Resolves to {canvas, links: [{x, y, w, h, url}]} at 1080 px wide.
  function renderImage(card, opts) {
    opts = opts || {};
    var W = 1080, P = 72, RW = W - 2 * P, RH = 128, GAP = 20, items = card.items;
    var fontsReady = document.fonts && document.fonts.load ? Promise.all(['700 60px', '400 34px', '700 36px'].map(function (f) { return document.fonts.load(f + ' "Stack Sans Text"'); })).catch(function () {}) : Promise.resolve();
    var photoP = card.photo ? loadImage(URL.createObjectURL(new Blob([photoBytes(card.photo)], {type: 'image/jpeg'}))).catch(function () { return null; }) : Promise.resolve(null);
    var qr = opts.qr === false ? null : qrSVG(card);
    var qrP = qr ? svgImage(qr.svg, 344).catch(function () { return null; }) : Promise.resolve(null);
    var LOGOS = {'logo-psafe': './img/privacysafe-app.svg', 'logo-psocial': './img/privacysafe-social.svg'};
    var names = {}; items.forEach(function (it) { names[CC().service(it.s).icon] = true; });
    var lockP = Promise.all(Object.keys(LOGOS).filter(function (n) { return names[n]; }).map(function (n) { return loadImage(LOGOS[n]).then(function (img) { return [n, img]; }, function () { return [n, null]; }); }));
    var iconsP = Promise.all(Object.keys(names).filter(function (n) { return !LOGOS[n]; }).map(function (n) { return iconImage(n, '#FAF9F5').then(function (img) { return [n, img]; }); }));
    return Promise.all([fontsReady, photoP, qrP, lockP, iconsP]).then(function (r) {
      var photo = r[1], qrImg = r[2], icons = {}; r[4].forEach(function (p) { icons[p[0]] = p[1]; }); r[3].forEach(function (p) { icons[p[0]] = p[1]; });
      var c = document.createElement('canvas'), g = c.getContext('2d');
      // Measure first.
      g.font = '700 60px ' + FONT; var nameLines = card.name ? wrap(g, card.name, RW, 2) : [];
      g.font = '400 34px ' + FONT; var noteLines = card.note ? wrap(g, card.note, RW, 8) : [];
      var y = 88, H = y + (photo ? 232 + 40 : 0) + nameLines.length * 70 + (noteLines.length ? 16 + noteLines.length * 48 : 0) + 40 + items.length * (RH + GAP) + (qrImg ? 60 + 380 + 64 : 0) + 96;
      c.width = W; c.height = Math.ceil(H);
      g = c.getContext('2d');
      g.fillStyle = '#1A1916'; g.fillRect(0, 0, W, c.height);
      var glow = g.createRadialGradient(W * 0.15, -60, 10, W * 0.15, -60, W * 0.9); glow.addColorStop(0, 'rgba(251,82,31,.10)'); glow.addColorStop(1, 'rgba(251,82,31,0)');
      g.fillStyle = glow; g.fillRect(0, 0, W, c.height);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if (photo) {
        var d = 232, cx = W / 2, cy = y + d / 2, side = Math.min(photo.naturalWidth, photo.naturalHeight);
        g.save(); g.beginPath(); g.arc(cx, cy, d / 2, 0, Math.PI * 2); g.clip();
        g.drawImage(photo, (photo.naturalWidth - side) / 2, (photo.naturalHeight - side) / 2, side, side, cx - d / 2, cy - d / 2, d, d); g.restore();
        g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(cx, cy, d / 2 - 2, 0, Math.PI * 2); g.stroke();
        y += d + 40;
      }
      g.fillStyle = '#FAF9F5'; g.font = '700 60px ' + FONT;
      nameLines.forEach(function (l) { y += 62; g.fillText(l, W / 2, y); y += 8; });
      if (noteLines.length) { y += 16; g.fillStyle = '#C2C0B6'; g.font = '400 34px ' + FONT; noteLines.forEach(function (l) { y += 42; g.fillText(l, W / 2, y); y += 6; }); }
      y += 40;
      var links = [];
      items.forEach(function (it) {
        var svc = CC().service(it.s), hl = !!svc.highlight, x = P, u = CC().link(it.s, it.v);
        rr(g, x, y, RW, RH, 48);
        if (hl) { var grad = g.createLinearGradient(x, 0, x + RW, 0); grad.addColorStop(0, '#EF2008'); grad.addColorStop(1, '#FF6428'); g.fillStyle = grad; g.fill(); }
        else { g.fillStyle = '#262624'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#4A4A45'; g.stroke(); }
        var ix = x + 20 + 44, iy = y + RH / 2;
        g.beginPath(); g.arc(ix, iy, 44, 0, Math.PI * 2); g.fillStyle = hl ? 'rgba(21,6,1,.82)' : '#2A2926'; g.fill();
        var img = icons[svc.icon];
        if (img) { var s = /^logo-/.test(svc.icon) ? 60 : 44; g.drawImage(img, ix - s / 2, iy - s / 2, s, s); }
        g.textAlign = 'left';
        var tx = x + 136, tmax = RW - 136 - 32;
        g.fillStyle = hl ? '#150601' : '#FAF9F5'; g.font = '700 36px ' + FONT;
        g.fillText(fit(g, hl ? T('cardMyHandle') : labelFor(it.s), tmax), tx, y + 56);
        g.fillStyle = hl ? '#2A0C03' : '#A6A49B'; g.font = (hl ? '600' : '400') + ' 32px ' + FONT;
        g.fillText(fit(g, CC().display(it.s, it.v), tmax), tx, y + 98);
        g.textAlign = 'center';
        if (u && !hl) links.push({x: x, y: y, w: RW, h: RH, url: u});
        y += RH + GAP;
      });
      if (qrImg) {
        y += 40;
        var q = 380, qx = (W - q) / 2;
        rr(g, qx, y, q, q, 28); g.fillStyle = '#fff'; g.fill();
        g.imageSmoothingEnabled = false; g.drawImage(qrImg, qx + 18, y + 18, q - 36, q - 36); g.imageSmoothingEnabled = true;
        y += q + 50; g.fillStyle = '#A6A49B'; g.font = '400 30px ' + FONT; g.fillText(T('pngScan'), W / 2, y);
      }
      if (photo) URL.revokeObjectURL(photo.src);
      return {canvas: c, links: links};
    });
  }

  // ---------- making the files ----------
  function htmlOpts() {
    var labels = {}; CC().SERVICES.forEach(function (s) { labels[s.id] = labelFor(s.id); });
    return {lang: document.documentElement.lang, dir: document.documentElement.dir, labels: labels, myHandle: T('cardMyHandle'), saveLabel: T('cardSave'), scanLabel: T('pngScan')};
  }
  function makePNG(card) { return renderImage(card).then(function (r) { return toBlob(r.canvas, 'image/png'); }); }
  function makePDF(card) {
    return renderImage(card).then(function (r) {
      return toBlob(r.canvas, 'image/jpeg', 0.92).then(function (b) { return b.arrayBuffer(); }).then(function (buf) {
        return new Blob([FF().pdf(new Uint8Array(buf), r.canvas.width, r.canvas.height, r.links, card.name || T('cardTitle'))], {type: 'application/pdf'});
      });
    });
  }
  function photoBlob(card) { return card.photo ? new Blob([photoBytes(card.photo)], {type: 'image/jpeg'}) : null; }
  // Resolves to [{name, blob}].
  // pay: include payment information in the vCard (ZIP, and the web page's save link).
  // PNG, PDF and QR images never carry it.
  function build(card, format, withExtras, pay) {
    var n = FF().names(card);
    if (format === 'png') return makePNG(card).then(function (b) { return [{name: n.png, blob: b}]; });
    if (format === 'pdf') return makePDF(card).then(function (b) { return [{name: n.pdf, blob: b}]; });
    if (format === 'md' || format === 'html') {
      var main = format === 'md' ? n.md : n.html;
      return (withExtras ? qrPNG(card) : Promise.resolve(null)).then(function (qr) {
        var refs = {photo: withExtras && card.photo ? n.photo : null, qr: qr ? n.qr : null};
        var text = format === 'md' ? FF().toMarkdown(card, refs) : FF().toHTML(card, refs, Object.assign(htmlOpts(), {pay: pay === true}));
        // A web page is saved as plain bytes so it can never open inside Locker.
        var out = [{name: main, blob: new Blob([text], {type: format === 'md' ? 'text/markdown;charset=utf-8' : 'application/octet-stream'})}];
        if (refs.photo) out.push({name: n.photo, blob: photoBlob(card)});
        if (qr) out.push({name: n.qr, blob: qr});
        return out;
      });
    }
    // ZIP: everything in one folder.
    return Promise.all([qrPNG(card), makePNG(card), makePDF(card)]).then(function (r) {
      var qr = r[0], refs = {photo: card.photo ? n.photo : null, qr: qr ? n.qr : null}, f = n.folder + '/';
      var files = [{name: f, data: ''}, {name: f + n.md, data: FF().toMarkdown(card, refs)}, {name: f + n.html, data: FF().toHTML(card, refs, Object.assign(htmlOpts(), {pay: pay === true}))},
        {name: f + n.vcf, data: CC().toVCard(card, {pay: pay === true})}];
      return Promise.all([r[1].arrayBuffer(), r[2].arrayBuffer(), qr ? qr.arrayBuffer() : null]).then(function (bufs) {
        files.push({name: f + n.pdf, data: new Uint8Array(bufs[1])}, {name: f + n.png, data: new Uint8Array(bufs[0])});
        if (card.photo) files.push({name: f + n.photo, data: photoBytes(card.photo)});
        if (bufs[2]) files.push({name: f + n.qr, data: new Uint8Array(bufs[2])});
        return [{name: n.zip, blob: new Blob([FF().zip(files)], {type: 'application/zip'})}];
      });
    });
  }
  function save(file) {
    var a = el('a'); a.href = URL.createObjectURL(file.blob); a.download = file.name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }

  // ---------- the Export sheet ----------
  var FORMATS = [['zip', 'exZip', 'exZipD', '.zip', 'download'], ['md', 'exMd', 'exMdD', '.md', 'memo'], ['html', 'exHtml', 'exHtmlD', '.html', 'globe'],
    ['pdf', 'exPdf', 'exPdfD', '.pdf', 'vcard'], ['png', 'exPng', 'exPngD', '.png', 'camera'], ['locker', 'exEnc', 'exEncD', '.locker', 'lock']];
  var lastFormat = 'zip';
  function openExport(card, o) {
    o = o || {};
    card = CC().normalize(card); if (!card) return;
    // PNG, PDF and ZIP draw the card on a canvas, and the QR JPG too; Tor Browser blocks
    // reading canvases, so there only Markdown and the web page are offered.
    var canvasOK = (!window.lockerCanReadCanvas || window.lockerCanReadCanvas());
    var last = document.activeElement, n = FF().names(card), hasQR = !!qrSVG(card) && canvasOK;
    var overlay = el('div', 'sheet-overlay'), sheet = el('div', 'sheet-card'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    overlay.appendChild(sheet);
    var behind = [].filter.call(document.body.children, function (x) { return x.tagName !== 'SCRIPT'; });
    behind.forEach(function (x) { x.setAttribute('inert', ''); });
    document.body.appendChild(overlay); document.body.classList.add('sheet-open');
    function close(msg) {
      overlay.remove(); document.body.classList.remove('sheet-open'); behind.forEach(function (x) { x.removeAttribute('inert'); });
      if (last && document.contains(last) && last.focus) last.focus();
      if (msg && o.status) o.status.textContent = msg;
    }
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    sheet.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(sheet.querySelectorAll('button:not([disabled]), a[href], input:checked'), function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    function head(title, lead) {
      sheet.replaceChildren();
      var h = el('h2', 'sheet-title', title); h.id = 'sheet-title'; h.tabIndex = -1; sheet.setAttribute('aria-labelledby', h.id);
      sheet.appendChild(h);
      if (lead) sheet.appendChild(el('p', 'muted small sheet-lead', lead));
      return h;
    }
    var status = el('p', 'sheet-status'); status.setAttribute('role', 'status');

    function choose() {
      var h = head(T('exTitle'), T('exLead'));
      var fs = el('fieldset', 'export-options'), lg = el('legend', 'sr-only', T('exTitle')); fs.appendChild(lg);
      FORMATS.filter(function (f) { return (canvasOK || f[0] === 'md' || f[0] === 'html') && (f[0] !== 'locker' || window.lockerVault); }).forEach(function (f) {
        var lab = el('label', 'export-option'), input = el('input'); input.type = 'radio'; input.name = 'export-format'; input.value = f[0]; input.checked = f[0] === lastFormat || (!canvasOK && f[0] === 'md' && lastFormat !== 'html');
        var ico = el('span', 'contact-ico'); ico.appendChild(icon(f[4]));
        var txt = el('span', 'export-text'); txt.appendChild(el('strong', '', T(f[1]))); txt.appendChild(el('span', '', T(f[2])));
        lab.append(input, ico, txt, el('span', 'export-ext', f[3]));
        fs.appendChild(lab);
      });
      sheet.appendChild(fs);
      if (!canvasOK) sheet.appendChild(el('p', 'muted small', T('cvBlocked')));
      var row = el('div', 'sheet-buttons'), go = button('btn primary', T('exGo'), 'download'), cancel = button('btn ghost', T('cancel'));
      row.append(go, cancel); sheet.append(status, row);
      cancel.addEventListener('click', function () { close(); });
      go.addEventListener('click', function () {
        var fmt = sheet.querySelector('input[name=export-format]:checked').value; lastFormat = fmt;
        if ((fmt === 'md' || fmt === 'html') && (card.photo || hasQR)) return ask(fmt);
        run(fmt, true, go);
      });
      h.focus();
    }
    function ask(fmt) {
      var file = fmt === 'md' ? n.md : n.html, extras = (card.photo ? 1 : 0) + (hasQR ? 1 : 0);
      var h = head(card.photo ? T('exAskTitle') : T('exAskTitleQr'), T('exAskBody', {x: file}));
      var list = el('ul', 'export-files');
      [file].concat(card.photo ? [n.photo] : [], hasQR ? [n.qr] : []).forEach(function (f, i) {
        var li = el('li', i ? 'is-extra' : ''); li.appendChild(icon(i ? 'camera' : fmt === 'md' ? 'memo' : 'globe')); li.appendChild(el('span', '', f)); list.appendChild(li);
      });
      sheet.appendChild(list);
      var row = el('div', 'sheet-buttons');
      var yes = button('btn primary', T('exAskYes', {n: String(extras + 1)}), 'download'), no = button('btn ghost', T('exAskNo', {x: file})), back = el('button', 'btn link small', T('back')); back.type = 'button';
      row.append(yes, no, back); sheet.append(status, row);
      yes.addEventListener('click', function () { run(fmt, true, yes); });
      no.addEventListener('click', function () { run(fmt, false, no); });
      back.addEventListener('click', choose);
      h.focus();
    }
    function run(fmt, extras, btnEl) {
      [].forEach.call(sheet.querySelectorAll('.sheet-buttons button'), function (b) { b.disabled = true; });
      btnEl.setAttribute('aria-busy', 'true'); var label = btnEl.querySelector('span'), was = label.textContent; label.textContent = T('exWorking');
      // Encrypted: the ZIP archive, encrypted on this device with a passphrase (nothing uploaded).
      var made = fmt !== 'locker' ? build(card, fmt, extras, o.pay === true) : build(card, 'zip', true, o.pay === true).then(function (zips) {
        return window.lockerVault.exportEncrypted(zips[0].blob, zips[0].name).then(function (out) {
          if (!out) throw Error('canceled');
          return [{name: zips[0].name.replace(/\.zip$/i, '') + '.locker', blob: out}];
        });
      });
      made.then(function (files) {
        if (files.length === 1) { save(files[0]); close(T('exSaved', {x: files[0].name})); return; }
        files.forEach(function (f, i) { setTimeout(function () { save(f); }, i * 450); });
        ready(files);
      }).catch(function (e) {
        status.textContent = e && e.message === 'canceled' ? '' : T('exFailed'); label.textContent = was; btnEl.removeAttribute('aria-busy');
        [].forEach.call(sheet.querySelectorAll('.sheet-buttons button'), function (b) { b.disabled = false; });
      });
    }
    // Several files: the browser may ask before saving more than one, so each file
    // also gets its own button.
    function ready(files) {
      var h = head(T('exReady'), T('exReadyBody'));
      var list = el('ul', 'export-files');
      files.forEach(function (f) {
        var li = el('li'), b = button('export-file', f.name, 'download'); b.setAttribute('aria-label', T('download') + ': ' + f.name);
        b.addEventListener('click', function () { save(f); });
        li.appendChild(b); list.appendChild(li);
      });
      sheet.appendChild(list);
      var row = el('div', 'sheet-buttons'), done = button('btn primary', T('done'));
      var asFiles = files.map(function (f) { try { return new File([f.blob], f.name, {type: f.blob.type || 'application/octet-stream'}); } catch (_) { return null; } });
      if (navigator.canShare && asFiles.every(Boolean) && navigator.canShare({files: asFiles})) {
        var share = button('btn ghost', T('exShare'), 'share');
        share.addEventListener('click', function () { navigator.share({files: asFiles}).catch(function () {}); });
        row.appendChild(share);
      }
      row.prepend(done); sheet.append(status, row);
      done.addEventListener('click', function () { close(T('exSaved', {x: files.map(function (f) { return f.name; }).join(', ')})); });
      h.focus();
    }
    choose();
  }

  // ---------- Import ----------
  // Resolves to {card, photoFile: Blob|null, from, kind: 'md'|'zip', skipped}; rejects on anything else.
  function shown(name) { var n = window.lockerFileSafety ? window.lockerFileSafety.cleanName(name, 'card') : String(name || 'card'); return Array.from(n).slice(0, 80).join(''); }
  function importFile(file) {
    if (!file || file.size > 60 * 1024 * 1024) return Promise.reject(Error('import'));
    var name = shown(file.name), V = window.lockerVault;
    // An encrypted export: opened here with its passphrase, then read like the ZIP inside it.
    if (V) return V.header(file).then(function (h) {
      if (!h) return plainImport(file, name);
      return V.importEncrypted(file).then(function (r) {
        if (!r) throw Error('canceled');
        return importFile(new File([r.blob], r.name, {type: 'application/zip'})).then(function (x) { x.from = name; return x; });
      });
    });
    return plainImport(file, name);
  }
  function plainImport(file, name) {
    return file.slice(0, 4).arrayBuffer().then(function (head) {
      var b = new Uint8Array(head);
      if (b[0] === 0x50 && b[1] === 0x4B) return fromZip(file);
      if (file.size > 1024 * 1024) throw Error('import');
      return file.text().then(function (text) {
        var r = FF().fromMarkdown(text); if (!r) throw Error('import');
        return {card: r.card, photoFile: null, from: name, kind: 'md', skipped: r.skipped};
      });
    });
  }
  function fromZip(file) {
    return file.arrayBuffer().then(function (buf) {
      var entries = FF().unzip(new Uint8Array(buf), 16 * 1024 * 1024).filter(function (e) { return !/(^|\/)(__MACOSX|\.)/.test(e.name); });
      var mds = entries.filter(function (e) { return /\.(md|markdown)$/i.test(e.name) && e.size <= 1024 * 1024; });
      if (!mds.length) throw Error('import');
      return mds[0].read().then(function (bytes) {
        var r = FF().fromMarkdown(new TextDecoder().decode(bytes)); if (!r) throw Error('import');
        var base = function (p) { return p.split('/').pop(); };
        var pic = r.photo ? entries.filter(function (e) { return base(e.name) === base(r.photo); })[0] : null;
        pic = pic || entries.filter(function (e) { return /photo\.jpe?g$/i.test(base(e.name)); })[0] || null;
        var done = function (blob) { return {card: r.card, photoFile: blob, from: shown(file.name), kind: 'zip', skipped: r.skipped}; };
        if (!pic || pic.size > 15 * 1024 * 1024) return done(null);
        return pic.read().then(function (p) { return done(new Blob([p], {type: 'image/jpeg'})); }, function () { return done(null); });
      });
    });
  }

  window.lockerContactExport = {qrSVG: qrSVG, qrPNG: qrPNG, qrJPG: qrPNG, openExport: openExport, importFile: importFile, renderImage: renderImage, build: build, save: save};
}());
