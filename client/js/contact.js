/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * "Share contact": a link-in-bio style card, encrypted like any other Locker.
 * Route: #contact. The card is stored as structured JSON (js/contact-card.js) and
 * shown by building DOM nodes with text only: no innerHTML anywhere in this file.
 * The editor's contents stay in this tab's memory and are never stored or sent
 * until the person presses Lock it.
 */
lockerApp.load.need('js/payments.js', function () { return window.lockerPayments })
lockerApp.load.need('js/payments-ui.js', function () { return window.lockerPaymentsUI })
lockerApp.load.need('js/contact-card.js', function () { return window.lockerContactCard })
lockerApp.load.need('js/contact-files.js', function () { return window.lockerContactFiles })
lockerApp.load.need('js/contact-export.js', function () { return window.lockerContactExport })
lockerApp.load.need('js/contact-avatar.js', function () { return window.lockerAvatar })

;(function () {
  'use strict'
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k }
  function C() { return window.lockerContactCard }
  var SVGNS = 'http://www.w3.org/2000/svg'

  function el(tag, cls, text) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined && text !== null) e.textContent = text
    return e
  }
  function icon(name) {
    var s = document.createElementNS(SVGNS, 'svg')
    s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false')
    var u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', './img/icons.svg#i-' + name); s.appendChild(u)
    return s
  }
  // PrivacySafe's own services show their logos; every other service a monochrome icon.
  var LOGOS = {'logo-psafe': './img/privacysafe-app.svg', 'logo-psocial': './img/privacysafe-social.svg'}
  function serviceIcon(svc) {
    var wrap = el('span', 'contact-ico')
    if (LOGOS[svc.icon]) {
      var img = el('img'); img.src = LOGOS[svc.icon]; img.alt = ''; img.width = 26; img.height = 26
      wrap.appendChild(img)
    } else wrap.appendChild(icon(svc.icon))
    return wrap
  }
  function btn(cls, label, iconName) {
    var b = el('button', cls); b.type = 'button'
    if (iconName) b.appendChild(icon(iconName))
    b.appendChild(el('span', '', label))
    return b
  }
  function copyText(text, status) {
    var ok = function () { if (status) status.textContent = T('copied') }
    var no = function () { if (status) status.textContent = T('cCopyFail') }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, no)
    else no()
  }

  // Base64 JPEG -> blob: URL. Checks the magic bytes again before use.
  function photoURL(b64, urls) {
    try {
      var bin = atob(b64), bytes = new Uint8Array(bin.length)
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      if (bytes[0] !== 0xFF || bytes[1] !== 0xD8 || bytes[2] !== 0xFF) return null
      var url = URL.createObjectURL(new Blob([bytes], {type: 'image/jpeg'}))
      if (urls) urls.push(url)
      return url
    } catch (_) { return null }
  }

  // The recipient's view (also the editor's preview). card must come from
  // lockerContactCard.normalize or parse. urls collects blob: URLs to revoke later.
  function renderCard(card, urls) {
    var CC = C(), root = el('article', 'contact-card')
    root.setAttribute('aria-label', card.name || T('cardTitle'))
    if (card.photo) {
      var src = photoURL(card.photo, urls)
      if (src) { var img = el('img', 'contact-photo'); img.src = src; img.alt = ''; img.width = 112; img.height = 112; img.decoding = 'async'; root.appendChild(img) }
    }
    if (card.name) root.appendChild(el('h2', 'contact-name', card.name))
    if (card.note) root.appendChild(el('p', 'contact-note', card.note))
    var status = el('p', 'contact-status muted small'); status.setAttribute('role', 'status')
    var list = el('ul', 'contact-list')
    card.items.forEach(function (it) {
      var svc = CC.service(it.s), shown = CC.display(it.s, it.v), href = CC.link(it.s, it.v)
      var li = el('li'), row
      var text = el('span', 'contact-text')
      if (svc.highlight) {
        row = el('div', 'contact-row highlight')
        text.appendChild(el('strong', '', T('cardMyHandle')))
        text.appendChild(el('span', 'contact-handle', shown))
        var copy = btn('btn small contact-copy', T('cardCopyHandle'), 'copy')
        copy.setAttribute('aria-label', T('cardCopyHandle') + ': ' + shown)
        copy.addEventListener('click', function () { copyText(it.v, status) })
        row.appendChild(serviceIcon(svc)); row.appendChild(text); row.appendChild(copy)
      } else if (href) {
        row = el('a', 'contact-row')
        row.href = href
        if (it.s !== 'email' && it.s !== 'phone') { row.target = '_blank' }
        row.rel = 'noopener noreferrer nofollow'
        row.referrerPolicy = 'no-referrer'
        text.appendChild(el('strong', '', it.s === 'email' ? T('email') : it.s === 'website' ? T('cWebsite') : it.s === 'phone' ? T('cPhone') : svc.label))
        text.appendChild(el('span', 'contact-handle', shown))
        row.appendChild(serviceIcon(svc)); row.appendChild(text)
        row.appendChild(el('span', 'contact-go', '')).appendChild(icon('open'))
        if (it.s !== 'email' && it.s !== 'phone') row.appendChild(el('span', 'sr-only', ' ' + T('newTab')))
      } else {
        row = btn('contact-row', '')
        row.replaceChildren()
        text.appendChild(el('strong', '', svc.label))
        text.appendChild(el('span', 'contact-handle', shown))
        row.appendChild(serviceIcon(svc)); row.appendChild(text)
        row.appendChild(el('span', 'contact-go')).appendChild(icon('copy'))
        row.setAttribute('aria-label', svc.label + ' ' + shown + '. ' + T('copy'))
        row.addEventListener('click', function () { copyText(it.v, status) })
      }
      row.dataset.service = it.s
      li.appendChild(row); list.appendChild(li)
    })
    root.appendChild(list)
    var payView = window.lockerPaymentsUI && window.lockerPaymentsUI.view(card, status)
    if (payView) root.appendChild(payView)
    // One main action (Save contact), then three quiet tools in a row.
    var actions = el('div', 'contact-actions')
    var save = el('a', 'btn primary contact-save')
    save.appendChild(icon('vcard')); save.appendChild(el('span', '', T('cardSave')))
    // Payment information leaves the card only when this is checked (off by default).
    var payOpt = null
    if (card.pay && card.pay.length) {
      payOpt = el('div', 'contact-payopt')
      var lab = el('label', 'check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = false
      var warnId = 'payopt-' + Math.random().toString(36).slice(2, 8)
      cb.setAttribute('aria-describedby', warnId)
      lab.append(cb, el('span', '', T('pyExportInclude')))
      var warn = el('p', 'muted small', T('pyExportWarn')); warn.id = warnId
      payOpt.append(lab, warn)
      cb.addEventListener('change', setSave)
    }
    function withPay() { return !!(payOpt && payOpt.querySelector('input').checked) }
    function setSave() {
      if (save.href && save.href.indexOf('blob:') === 0) URL.revokeObjectURL(save.href)
      var vurl = URL.createObjectURL(new Blob([CC.toVCard(card, {pay: withPay()})], {type: 'text/vcard;charset=utf-8'}))
      if (urls) urls.push(vurl)
      save.href = vurl
    }
    setSave(); save.download = CC.fileName(card)
    var tools = el('div', 'contact-tools')
    var all = btn('btn ghost small', T('cardCopyAll'), 'copy')
    all.addEventListener('click', function () { copyText(CC.toText(card, {pay: withPay()}), status) })
    var X = window.lockerContactExport
    var qrBtn = btn('btn ghost small', T('qrBtn'), 'qr')
    var qrPanel = el('div', 'contact-qr'); qrPanel.hidden = true; qrPanel.id = 'contact-qr-' + Math.random().toString(36).slice(2, 8)
    qrBtn.setAttribute('aria-expanded', 'false'); qrBtn.setAttribute('aria-controls', qrPanel.id)
    qrBtn.addEventListener('click', function () {
      var open = qrPanel.hidden
      if (open && !qrPanel.firstChild) fillQR(qrPanel, card, status)
      qrPanel.hidden = !open; qrBtn.setAttribute('aria-expanded', String(open))
      qrBtn.querySelector('span').textContent = open ? T('qrHide') : T('qrBtn')
      if (open) qrPanel.scrollIntoView({block: 'nearest', behavior: 'smooth'})
    })
    var exp = btn('btn ghost small', T('exBtn'), 'download')
    exp.setAttribute('aria-haspopup', 'dialog')
    exp.addEventListener('click', function () { if (X) X.openExport(card, {status: status, pay: withPay()}) })
    tools.append(all, qrBtn, exp)
    actions.append(save, tools)
    if (payOpt) actions.appendChild(payOpt)
    root.appendChild(actions)
    root.appendChild(qrPanel)
    root.appendChild(status)
    return root
  }

  // "Scan to save contact": the vCard as a QR code, drawn here (no photo inside it).
  function fillQR(panel, card, status) {
    var X = window.lockerContactExport, q = X && X.qrSVG(card)
    if (!q) { panel.appendChild(el('p', 'muted small', T('qrTooBig'))); return }
    var tile = el('div', 'contact-qr-code')
    var svg = new DOMParser().parseFromString(q.svg, 'image/svg+xml').documentElement
    if (svg && svg.nodeName === 'svg') tile.appendChild(document.importNode(svg, true))
    panel.appendChild(tile)
    panel.appendChild(el('p', 'contact-qr-caption', T('qrCaption')))
    if (q.trimmed) panel.appendChild(el('p', 'muted small', T('qrTrimmed')))
    var saveQr = btn('btn ghost small', T('qrSave'), 'download')
    saveQr.addEventListener('click', function () {
      X.qrJPG(card).then(function (b) {
        if (!b) throw Error('qr')
        var n = window.lockerContactFiles.names(card).qr
        X.save({name: n, blob: b}); status.textContent = T('exSaved', {x: n})
      }).catch(function () { status.textContent = T('exFailed') })
    })
    panel.appendChild(saveQr)
  }

  // Re-encode a chosen photo through a canvas: drops every byte of metadata, crops to
  // a square, limits size. Resolves to base64 JPEG (no data: prefix).
  var PHOTO_PX = 320, PHOTO_MAX_INPUT = 15 * 1000 * 1000
  function processPhoto(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '') || /svg/.test(file.type) || file.size > PHOTO_MAX_INPUT) return reject(Error('photo'))
      if (!(!window.lockerCanReadCanvas || window.lockerCanReadCanvas())) return reject(Error('canvas'))
      var decode = window.createImageBitmap ? createImageBitmap(file, {imageOrientation: 'from-image'}).catch(function () { return viaImg(file) }) : viaImg(file)
      decode.then(function (src) {
        var w = src.width, h = src.height
        if (!w || !h) return reject(Error('photo'))
        var side = Math.min(w, h), canvas = document.createElement('canvas')
        canvas.width = canvas.height = PHOTO_PX
        var ctx = canvas.getContext('2d')
        ctx.fillStyle = '#1A1916'; ctx.fillRect(0, 0, PHOTO_PX, PHOTO_PX)
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, PHOTO_PX, PHOTO_PX)
        if (src.close) src.close()
        var qualities = [0.86, 0.72, 0.58, 0.45]
        ;(function attempt(i) {
          canvas.toBlob(function (blob) {
            if (!blob) return reject(Error('photo'))
            var r = new FileReader()
            r.onload = function () {
              var b64 = String(r.result).split(',')[1] || ''
              if (C().validPhoto(b64)) return resolve(b64)
              if (i + 1 < qualities.length) return attempt(i + 1)
              reject(Error('photo'))
            }
            r.onerror = function () { reject(Error('photo')) }
            r.readAsDataURL(blob)
          }, 'image/jpeg', qualities[i])
        })(0)
      }).catch(function () { reject(Error('photo')) })
    })
  }
  function viaImg(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image()
      img.onload = function () { URL.revokeObjectURL(url); resolve(img) }
      img.onerror = function () { URL.revokeObjectURL(url); reject(Error('photo')) }
      img.src = url
    })
  }

  lockerApp.modules.addmodule({
    name: 'contact',
    state: null,
    init: function () {},
    route: function (routeroot, route) { if (route === 'contact' && !routeroot) return this },
    // Two fields to start; everything else is one tap on +.
    fresh: function () { return {name: '', note: '', photo: null, avatar: 0, rows: [{s: 'psocial', v: ''}, {s: 'email', v: ''}], pay: []} },
    render: function (view) {
      if (!this.state) this.state = this.fresh()
      this.urls = this.urls || []
      var self = this, st = this.state, CC = C()
      var wrap = el('div', 'wrap view-contact'); wrap.id = 'contactview'
      var head = el('div', 'home-head')
      head.appendChild(el('h1', '', T('tileContact')))
      head.appendChild(el('p', 'lead sr-only', T('cLead')))
      wrap.appendChild(head)

      var form = el('form', 'card contact-editor'); form.noValidate = true; form.setAttribute('aria-label', T('tileContact'))
      // Start from a card saved with Export (.zip brings the photo too; .md fills the rest).
      var importRow = el('div', 'contact-import')
      // Most people start a new card, so importing a saved one is a small link at the
      // end, beside Start over; its hint is the button's description.
      var importBtn = btn('btn link small', T('imBtn'), 'upload')
      var importIn = el('input', 'sr-only'); importIn.type = 'file'; importIn.accept = '.zip,.md,.markdown,.locker,application/zip,text/markdown'
      importIn.tabIndex = -1; importIn.setAttribute('aria-hidden', 'true')
      var importHint = el('span', 'sr-only', T('imHint')); importHint.id = 'contact-import-hint'; importBtn.setAttribute('aria-describedby', 'contact-import-hint')
      importRow.append(importBtn, importHint, importIn)
      importBtn.addEventListener('click', function () { importIn.click() })
      importIn.addEventListener('change', function () {
        var f = importIn.files && importIn.files[0]; importIn.value = ''
        if (!f) return
        var filled = st.name.trim() || st.note.trim() || st.photo || st.rows.some(function (r) { return r.v.trim() }) || (st.pay && st.pay.length)
        var ask = filled ? window.lockerConfirm({title: T('imReplaceQ'), message: T('imReplaceBody'), confirm: T('imReplace'), cancel: T('cancel')}) : Promise.resolve(true)
        ask.then(function (yes) {
          if (!yes) return
          status.textContent = T('exWorking')
          return window.lockerContactExport.importFile(f).then(function (r) {
            var next = {name: r.card.name, note: r.card.note, photo: null, rows: r.card.items.map(function (it) { return {s: it.s, v: it.v} }), pay: window.lockerPaymentsUI.rawFromCard(r.card.pay)}
            var msg = T(r.kind === 'zip' && r.photoFile ? 'imDoneZip' : 'imDoneMd', {x: r.from}) + (r.skipped ? ' ' + T('imSkipped', {n: String(r.skipped)}) : '')
            var finish = function (photo) { next.photo = photo || null; self.state = next; self.flash = msg; self.render(view) }
            if (r.photoFile) return processPhoto(r.photoFile).then(finish, function () { finish(null) })
            finish(null)
          })
        }).catch(function (e) { if (!(e && e.message === 'canceled')) status.textContent = T('imFailed') })
      })
      // Photo
      var photoRow = el('div', 'contact-photo-row')
      // The round photo is the button: one tap opens Add, Take photo, Generate and Remove.
      var preview = el('button', 'contact-photo-edit'); preview.type = 'button'; preview.setAttribute('aria-haspopup', 'dialog')
      function drawPhoto() {
        preview.replaceChildren()
        if (st.photo) { var u = photoURL(st.photo, self.urls); var i = el('img'); i.src = u; i.alt = ''; preview.appendChild(i) }
        else preview.appendChild(icon('person'))
        var badge = el('span', 'contact-photo-badge'); badge.appendChild(icon(st.photo ? 'edit' : 'plus')); preview.appendChild(badge)
        preview.setAttribute('aria-label', st.photo ? T('cChangePhoto') : T('cAddPhoto'))
        pick.querySelector('span').textContent = st.photo ? T('cChangePhoto') : T('cAddPhoto')
        gen.querySelector('span').textContent = st.generated ? T('avAnother') : T('avGen')
        removePhoto.hidden = !st.photo
        photoBtns.querySelector('.contact-photo-state').textContent = st.photo ? (st.generated ? T('avDone') : '') : ''
      }
      var file = el('input', 'sr-only'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/jxl,image/heic,image/heif'; file.tabIndex = -1; file.setAttribute('aria-hidden', 'true')
      var pick = btn('btn ghost small', T('cAddPhoto'), 'upload')
      var shoot = btn('btn ghost small', T('camTake'), 'camera'); shoot.hidden = true
      if (window.lockerCamera) window.lockerCamera.available().then(function (ok) { shoot.hidden = !ok })
      var removePhoto = el('button', 'btn link small', T('cRemovePhoto')); removePhoto.type = 'button'
      // A picture made here from the name or email, for people who'd rather not share a photo.
      var gen = btn('btn ghost small', T('avGen'), 'sparkle')
      var photoBtns = el('div', 'contact-photo-btns')
      photoBtns.appendChild(el('span', 'field-label', T('cPhoto')))
      photoBtns.appendChild(el('span', 'contact-photo-state muted small'))
      preview.addEventListener('click', function () {
        var canvasOK = (!window.lockerCanReadCanvas || window.lockerCanReadCanvas())
        // Without canvas reading (Tor Browser) photos can't be re-drawn safely, so only Remove is offered.
        var items = canvasOK ? [[st.photo ? T('cChangePhoto') : T('cAddPhoto'), 'upload', pick], [T('camTake'), 'camera', shoot], [st.generated ? T('avAnother') : T('avGen'), 'sparkle', gen]] : []
        if (!canvasOK) status.textContent = T('cvBlocked')
        if (st.photo) items.push([T('cRemovePhoto'), 'trash', removePhoto, true])
        items = items.filter(function (x) { return !x[2].hidden || x[2] === removePhoto })
        if (items.length) actionSheet(T('cPhoto'), items)
      })
      photoBtns.appendChild(el('span', 'sr-only', T('cPhotoHint')))
      function actionSheet(title, items) {
        var last = document.activeElement, overlay = el('div', 'sheet-overlay'), sheet = el('div', 'sheet-card action-sheet')
        sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'action-title')
        var h = el('h2', 'sheet-title', title); h.id = 'action-title'; h.tabIndex = -1
        var list = el('div', 'action-list')
        items.forEach(function (it) {
          var b = btn('action-item' + (it[3] ? ' is-danger' : ''), it[0], it[1])
          b.addEventListener('click', function () { close(true); it[2].click() })
          list.appendChild(b)
        })
        var cancel = btn('btn ghost', T('cancel'))
        sheet.append(h, list, cancel); overlay.appendChild(sheet)
        var behind = [].filter.call(document.body.children, function (x) { return x.tagName !== 'SCRIPT' })
        behind.forEach(function (x) { x.setAttribute('inert', '') })
        document.body.appendChild(overlay); document.body.classList.add('sheet-open')
        function close(keepFocus) { overlay.remove(); document.body.classList.remove('sheet-open'); behind.forEach(function (x) { x.removeAttribute('inert') }); if (!keepFocus && last && last.focus) last.focus() }
        cancel.addEventListener('click', function () { close() })
        overlay.addEventListener('click', function (e) { if (e.target === overlay) close() })
        sheet.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close() } })
        list.firstChild.focus()
      }
      photoRow.appendChild(preview); photoRow.appendChild(photoBtns); photoRow.appendChild(file)
      form.appendChild(photoRow)
      pick.addEventListener('click', function () { file.click() })
      removePhoto.addEventListener('click', function () { st.photo = null; st.generated = false; drawPhoto(); status.textContent = T('cPhotoRemoved'); preview.focus() })
      gen.addEventListener('click', function () {
        var seed = st.name.trim() || (st.rows.filter(function (r) { return r.s === 'email' && r.v.trim() })[0] || {}).v || ''
        if (st.generated) st.avatar = (st.avatar || 0) + 1
        var c = window.lockerAvatar.draw(seed, st.avatar || 0, 320)
        var b64 = c.toDataURL('image/jpeg', 0.9).split(',')[1]
        if (!CC.validPhoto(b64)) return
        st.photo = b64; st.generated = true; drawPhoto(); status.textContent = T('avDone')
      })
      function usePhoto(f) {
        if (!f) return
        status.textContent = T('cPhotoWorking')
        var say = function (k) { if (status.textContent === T('cPhotoWorking') || !status.textContent) status.textContent = T(k) }
        processPhoto(f).then(function (b64) { st.photo = b64; st.generated = false; drawPhoto(); say('cPhotoReady') }, function (e) { say(e && e.message === 'canvas' ? 'cvBlocked' : 'cPhotoErr') })
      }
      file.addEventListener('change', function () { var f = file.files && file.files[0]; file.value = ''; usePhoto(f) })
      // A selfie: front camera. Re-encoded through the canvas like any chosen photo.
      shoot.addEventListener('click', function () { window.lockerCamera.take({facing: 'user'}).then(usePhoto) })

      // Name and note
      function field(id, labelKey, tag, max, value, onInput) {
        var box = el('div', 'contact-field')
        var lab = el('label', 'field-label', T(labelKey)); lab.htmlFor = id
        var input = el(tag, 'field'); input.id = id; input.maxLength = max; input.value = value
        if (tag === 'textarea') input.rows = 3; else input.type = 'text'
        input.addEventListener('input', function () { onInput(input.value) })
        box.appendChild(lab); box.appendChild(input)
        return box
      }
      var nameField = field('contact-name', 'cName', 'input', CC.LIMITS.name, st.name, function (v) { st.name = v })
      nameField.querySelector('input').autocomplete = 'name'
      form.appendChild(nameField)
      form.appendChild(field('contact-note', 'cNote', 'textarea', CC.LIMITS.note, st.note, function (v) { st.note = v }))

      // Ways to reach you
      var waysHead = el('div', 'contact-ways-head')
      var h2 = el('h2', 'contact-sub', T('cWays')); h2.id = 'contact-ways'
      waysHead.appendChild(h2); waysHead.appendChild(el('p', 'sr-only', T('cWaysHint')))
      form.appendChild(waysHead)
      var list = el('ul', 'contact-edit-list'); list.setAttribute('aria-labelledby', 'contact-ways')
      var live = el('p', 'sr-only'); live.setAttribute('aria-live', 'assertive')
      form.appendChild(list); form.appendChild(live)

      function label(s) { return s === 'email' ? T('email') : s === 'website' ? T('cWebsite') : s === 'phone' ? T('cPhone') : s === 'psafe' ? T('cHandle') : CC.service(s).label }
      function drawRows(focusIndex, focusWhat) {
        list.replaceChildren()
        st.rows.forEach(function (row, i) {
          var svc = CC.service(row.s), id = 'contact-v-' + i
          var li = el('li', 'contact-edit-row'); li.dataset.index = i
          var grip = el('button', 'contact-grip'); grip.type = 'button'; grip.appendChild(icon('grip'))
          grip.setAttribute('aria-label', T('cMove', {x: label(row.s)}))
          grip.setAttribute('aria-describedby', 'contact-ways')
          var main = el('div', 'contact-edit-main')
          var lab = el('label', 'contact-edit-label'); lab.htmlFor = id
          lab.appendChild(serviceIcon(svc)); lab.appendChild(el('span', '', label(row.s)))
          var input = el('input', 'field'); input.id = id; input.value = row.v; input.placeholder = svc.ph
          input.type = svc.input === 'email' ? 'email' : svc.input === 'url' ? 'url' : svc.input === 'tel' ? 'tel' : 'text'
          input.autocomplete = svc.input === 'email' ? 'email' : svc.input === 'url' ? 'url' : svc.input === 'tel' ? 'tel' : 'off'
          input.spellcheck = false; input.setAttribute('autocapitalize', 'off'); input.maxLength = svc.max * 3
          if (row.s === 'whatsapp' || row.s === 'signal' || row.s === 'radar') input.inputMode = row.s === 'whatsapp' ? 'tel' : 'text'
          var err = el('p', 'contact-err'); err.id = id + '-err'; err.hidden = true
          input.addEventListener('input', function () { row.v = input.value; if (!err.hidden) validate() })
          // Moving straight to the form's buttons: let Lock it or Preview check everything,
          // so a message appearing here doesn't shift the button away from the click.
          input.addEventListener('blur', function (e) { var t = e.relatedTarget; if (t && t.closest && t.closest('.contact-form-actions')) return; validate() })
          function validate() {
            var bad = row.v.trim() && CC.check(row.s, row.v) === null
            err.hidden = !bad; err.textContent = bad ? T('cInvalid', {x: label(row.s)}) : ''
            if (bad) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', err.id) }
            else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby') }
            return !bad
          }
          li.validate = validate
          main.appendChild(lab); main.appendChild(input); main.appendChild(err)
          var rm = el('button', 'contact-remove'); rm.type = 'button'; rm.appendChild(icon('close'))
          rm.setAttribute('aria-label', T('cRemove', {x: label(row.s)}))
          rm.addEventListener('click', function () {
            st.rows.splice(i, 1); drawRows(Math.min(i, st.rows.length - 1), 'remove')
            if (!st.rows.length) addSel.focus()
          })
          li.appendChild(grip); li.appendChild(main); li.appendChild(rm)
          list.appendChild(li)
          // Keyboard: arrow keys on the handle move the row.
          grip.addEventListener('keydown', function (e) {
            var to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? st.rows.length - 1 : null
            if (to === null) return
            e.preventDefault()
            move(i, to)
          })
          // Pointer: drag the handle (mouse, pen or finger).
          grip.addEventListener('pointerdown', function (e) {
            if (e.button) return
            e.preventDefault()
            grip.setPointerCapture(e.pointerId)
            li.classList.add('dragging')
            var startY = e.clientY, from = i, over = i
            function onMove(ev) {
              li.style.setProperty('--drag-y', (ev.clientY - startY) + 'px')
              var items = [].slice.call(list.children), y = ev.clientY
              over = items.length - 1
              for (var k = 0; k < items.length; k++) { var r = items[k].getBoundingClientRect(); if (y < r.top + r.height / 2) { over = k; break } }
              items.forEach(function (n, k) { n.classList.toggle('drop-before', k === over && over < from); n.classList.toggle('drop-after', k === over && over > from) })
            }
            function onUp() {
              grip.removeEventListener('pointermove', onMove); grip.removeEventListener('pointerup', onUp); grip.removeEventListener('pointercancel', onUp)
              li.classList.remove('dragging'); li.style.removeProperty('--drag-y')
              if (over !== from) move(from, over); else grip.focus()
            }
            grip.addEventListener('pointermove', onMove); grip.addEventListener('pointerup', onUp); grip.addEventListener('pointercancel', onUp)
          })
        })
        if (focusIndex !== undefined && focusIndex >= 0 && list.children[focusIndex]) {
          var target = list.children[focusIndex].querySelector(focusWhat === 'input' ? 'input' : focusWhat === 'remove' ? '.contact-remove' : '.contact-grip')
          if (target) target.focus()
        }
      }
      function move(from, to) {
        to = Math.max(0, Math.min(st.rows.length - 1, to))
        if (to === from) return
        var r = st.rows.splice(from, 1)[0]; st.rows.splice(to, 0, r)
        drawRows(to, 'grip')
        live.textContent = T('cMoved', {x: label(r.s), n: String(to + 1)})
      }

      // + opens a picker of every service, each with its own icon.
      var addRow = el('div', 'contact-add')
      var addSel = btn('btn ghost contact-plus', T('cAddWhich'), 'plus')
      addSel.setAttribute('aria-haspopup', 'dialog')
      addSel.addEventListener('click', function () {
        if (st.rows.length >= CC.LIMITS.items) { status.textContent = T('cTooMany'); return }
        pickService(function (id) { st.rows.push({s: id, v: ''}); drawRows(st.rows.length - 1, 'input') })
      })
      addRow.appendChild(addSel)
      form.appendChild(addRow)
      function pickService(done) {
        var last = document.activeElement, overlay = el('div', 'sheet-overlay'), sheet = el('div', 'sheet-card'), used = {}
        st.rows.forEach(function (r) { used[r.s] = true })
        sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'svc-pick-title')
        var h = el('h2', 'sheet-title', T('cAddWhich')); h.id = 'svc-pick-title'; h.tabIndex = -1
        var grid = el('div', 'svc-grid')
        CC.SERVICES.forEach(function (svc) {
          var b = el('button', 'svc-pick' + (used[svc.id] ? ' is-used' : '')); b.type = 'button'
          b.append(serviceIcon(svc), el('span', '', label(svc.id)))
          b.addEventListener('click', function () { close(); done(svc.id) })
          grid.appendChild(b)
        })
        var row = el('div', 'sheet-buttons'), cancel = btn('btn ghost', T('cancel'))
        row.appendChild(cancel); sheet.append(h, grid, row); overlay.appendChild(sheet)
        var behind = [].filter.call(document.body.children, function (x) { return x.tagName !== 'SCRIPT' })
        behind.forEach(function (x) { x.setAttribute('inert', '') })
        document.body.appendChild(overlay); document.body.classList.add('sheet-open')
        function close() { overlay.remove(); document.body.classList.remove('sheet-open'); behind.forEach(function (x) { x.removeAttribute('inert') }); if (last && last.focus) last.focus() }
        cancel.addEventListener('click', close)
        overlay.addEventListener('click', function (e) { if (e.target === overlay) close() })
        sheet.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') { e.preventDefault(); close(); return }
          var items = [].slice.call(grid.children), i = items.indexOf(document.activeElement), cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
          var to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowDown' ? i + cols : e.key === 'ArrowUp' ? i - cols : null
          if (i >= 0 && to !== null && items[to]) { e.preventDefault(); items[to].focus() }
        })
        h.focus()
      }

      var status = el('p', 'muted small contact-form-status'); status.setAttribute('role', 'status')
      form.appendChild(status)
      // Crypto & Payments: collapsed until used.
      var payEd = window.lockerPaymentsUI.editor(st, status)
      form.insertBefore(payEd, status)

      var actions = el('div', 'contact-form-actions')
      var lock = el('button', 'btn primary'); lock.type = 'submit'; lock.appendChild(icon('lock')); lock.appendChild(el('span', '', T('lockIt')))
      var previewBtn = btn('btn ghost', T('cPreview'), 'eye'); previewBtn.setAttribute('aria-expanded', 'false'); previewBtn.setAttribute('aria-controls', 'contact-preview')
      var clear = el('button', 'btn link small', T('cStartOver')); clear.type = 'button'
      actions.appendChild(lock); actions.appendChild(previewBtn)
      form.appendChild(actions)
      var minor = el('div', 'contact-minor'); minor.append(importRow, clear); form.appendChild(minor)
      wrap.appendChild(form)

      var previewArea = el('section', 'contact-preview'); previewArea.id = 'contact-preview'; previewArea.hidden = true
      previewArea.setAttribute('aria-label', T('cPreview'))
      wrap.appendChild(previewArea)

      function collect() {
        var bad = [].filter.call(list.children, function (li) { return !li.validate() })
        if (bad.length) { status.textContent = T('cFix'); bad[0].querySelector('input').focus(); return null }
        if (!payEd.validate()) { status.textContent = T('cFix'); return null }
        var card = CC.normalize({name: st.name, note: st.note, photo: st.photo, items: st.rows.filter(function (r) { return r.v.trim() }), pay: window.lockerPaymentsUI.rawToEntries(st.pay)})
        if (!card) { status.textContent = T('cEmpty'); nameField.querySelector('input').focus(); return null }
        return card
      }
      previewBtn.addEventListener('click', function () {
        var open = previewArea.hidden
        if (open) { var card = collect(); if (!card) return; previewArea.replaceChildren(renderCard(card, self.urls)) }
        previewArea.hidden = !open
        previewBtn.setAttribute('aria-expanded', String(open))
        previewBtn.querySelector('span').textContent = open ? T('cHidePreview') : T('cPreview')
        if (open) previewArea.scrollIntoView({block: 'nearest', behavior: 'smooth'})
      })
      clear.addEventListener('click', function () {
        window.lockerConfirm({title: T('cStartOverQ'), message: T('cStartOverBody'), confirm: T('cStartOver'), destructive: true}).then(function (yes) {
          if (!yes) return
          self.state = self.fresh(); self.render(view)
        })
      })
      form.addEventListener('submit', function (e) {
        e.preventDefault()
        var card = collect(); if (!card) return
        var blob = new Blob([CC.serialize(card)], {type: CC.MIME})
        blob.name = T('cardFile') + '.json'
        window.location = '#noref'
        lockerApp.route.setroute(lockerApp.home)
        lockerApp.home.doupload(blob)
      })

      view[0].replaceChildren(wrap)
      // Drag and drop: a picture becomes the photo; a .zip or .md from Export fills the card.
      wrap.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); wrap.classList.add('drop-ready') } })
      wrap.addEventListener('dragleave', function (e) { if (!wrap.contains(e.relatedTarget)) wrap.classList.remove('drop-ready') })
      wrap.addEventListener('drop', function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
        wrap.classList.remove('drop-ready')
        if (!f) return
        e.preventDefault()
        if (/^image\//.test(f.type)) return usePhoto(f)
        if (/\.(zip|md|markdown|locker)$/i.test(f.name)) { var dt = new DataTransfer(); dt.items.add(f); importIn.files = dt.files; importIn.dispatchEvent(new Event('change')) }
      })
      drawPhoto(); drawRows()
      if (this.flash) { status.textContent = this.flash; this.flash = null }
    },
    initroute: function () {},
    unrender: function () { (this.urls || []).forEach(function (u) { try { URL.revokeObjectURL(u) } catch (_) {} }); this.urls = [] }
  })

  window.lockerContact = {renderCard: renderCard, processPhoto: processPhoto}
}())
