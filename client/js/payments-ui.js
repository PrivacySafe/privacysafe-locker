/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Crypto & Payments on contact cards: the editor section and the recipient's view.
 * Uses payments.js for every check. Nothing here contacts a network except, when
 * the recipient asks to convert a currency amount, one same-origin request for the
 * public price file (no cookies, no referrer). Payment links open only when the
 * person taps "Open in wallet". Full addresses and QR codes close when the page is
 * hidden (lockerOnConceal), against shoulder surfing.
 */
;(function () {
  'use strict'
  function T(k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k }
  function P() { return window.lockerPayments }
  function lang() { return document.documentElement.lang || 'en' }

  function el(tag, cls, text) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined && text !== null) e.textContent = text
    return e
  }
  function btn(cls, label) { var b = el('button', cls, label); b.type = 'button'; return b }
  function iconImg(id, size) {
    var img = el('img', 'pay-ico'); img.alt = ''; img.width = img.height = size || 32; img.decoding = 'async'
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(P().ICONS[id] || P().ICONS.other)
    return img
  }
  function copy(text, status) {
    var done = function (k) { if (status) status.textContent = T(k) }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done('copied') }, function () { done('cCopyFail') })
    else done('cCopyFail')
  }
  // bc1qw5…v8f3t4: enough to recognize, not enough to read over a shoulder.
  function short(v) { return v.length > 20 ? v.slice(0, 8) + '…' + v.slice(-6) : v }
  // The full address in groups of four, so it can be checked character by character.
  function grouped(v) {
    var box = el('p', 'pay-full'); box.translate = false
    v.match(/.{1,4}/g).forEach(function (g, i) { var s = el('span', i % 2 ? 'odd' : '', g); box.appendChild(s) })
    return box
  }
  function title(e) { var d = P().describe(e); return e.a === 'other' ? e.n : e.a === 'spl' ? T('pySplTitle', {x: e.y}) : d.asset.name }
  function placeholder(a) {
    return {btc: 'bc1q… / bc1p… / 1… / 3…', lightning: 'name@example.com / lnbc…', bch: 'bitcoincash:q…', xmr: '4… / 8…', zec: 'u1… / zs1…', 'zec-t': 't1… / t3…',
      ltc: 'ltc1… / L… / M…', doge: 'D…', eth: '0x…', ada: 'addr1…', xrp: 'r…'}[a.id] || (a.kind === 'sol' ? T('pySolWallet') : a.kind === 'evm' ? '0x…' : '')
  }
  function ciaNote(box) {
    // The exact disclaimer. His name links to his profile; nothing is loaded from it.
    var A = P().asset('cia-sol'), text = A.disclaimer, name = 'John Kiriakou', at = text.indexOf(name)
    var p = el('p', 'pay-disclaimer'); p.lang = 'en'
    var a = el('a', '', name); a.href = A.profile; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; a.referrerPolicy = 'no-referrer'
    p.append(text.slice(0, at), a, text.slice(at + name.length))
    box.appendChild(p)
  }
  var NOTE = {'zec-t': 'pyNoteZecT', spl: 'pyNoteSpl', x402: 'pyNote402', lightning: 'pyNoteLn'}

  // ---------------------------------------------------------------- editor
  // st.pay is a list of raw entries ({a, v, l, ...}); the card is built from it
  // with lockerContactCard.normalize, which checks every entry again.
  function editor(st, status) {
    st.pay = st.pay || []
    var root = el('section', 'pay-edit')
    var det = el('details', 'pay-details'); det.open = st.pay.length > 0
    var sum = el('summary', 'pay-summary')
    var sumText = el('span', 'contact-sub', T('pySection')); sum.appendChild(sumText)
    var count = el('span', 'pay-count'); sum.appendChild(count)
    det.appendChild(sum)
    det.appendChild(el('p', 'muted small pay-lead', T('pyLead')))
    var list = el('ul', 'pay-edit-list'); det.appendChild(list)
    var add = btn('btn ghost contact-plus', T('pyAdd'))
    add.setAttribute('aria-haspopup', 'dialog')
    det.appendChild(add); root.appendChild(det)

    function field(labelText, value, opts) {
      opts = opts || {}
      var id = 'pay-f-' + Math.random().toString(36).slice(2, 9)
      var box = el('div', 'pay-field' + (opts.wide ? ' wide' : ''))
      var lab = el('label', 'field-label', labelText); lab.htmlFor = id
      var input = el(opts.area ? 'textarea' : 'input', 'field' + (opts.mono ? ' mono' : '')); input.id = id
      if (opts.area) input.rows = 4; else input.type = 'text'
      input.value = value == null ? '' : String(value)
      input.spellcheck = false; input.autocomplete = 'off'; input.setAttribute('autocapitalize', 'off')
      if (opts.ph) input.placeholder = opts.ph
      if (opts.max) input.maxLength = opts.max
      if (opts.numeric) input.inputMode = 'numeric'
      box.append(lab, input)
      return {box: box, input: input}
    }

    function drawEntry(raw, i) {
      var A = P().asset(raw.a), li = el('li', 'pay-edit-row'); li.dataset.asset = A.id
      var head = el('div', 'pay-edit-head')
      head.append(iconImg(A.id, 36), el('strong', '', A.id === 'spl' ? T('pySplName') : A.id === 'other' ? T('pyOtherName') : A.name))
      var rm = el('button', 'contact-remove'); rm.type = 'button'; rm.textContent = '×'
      rm.setAttribute('aria-label', T('cRemove', {x: A.name}))
      rm.addEventListener('click', function () { st.pay.splice(i, 1); draw(); add.focus() })
      head.appendChild(rm); li.appendChild(head)
      if (A.id === 'cia-sol') ciaNote(li)
      if (NOTE[A.id]) li.appendChild(el('p', 'muted small pay-note', T(NOTE[A.id])))
      var grid = el('div', 'pay-fields'), fields = {}
      function bind(key, f) { fields[key] = f; f.input.addEventListener('input', function () { raw[key] = f.input.value; if (!err.hidden || key === 'r') check(false) }); grid.appendChild(f.box) }
      if (A.id === 'other') {
        bind('n', field(T('pyMethod'), raw.n, {ph: T('pyMethodPh'), max: 40}))
        bind('v', field(T('pyDetails'), raw.v, {max: 200, wide: true}))
      } else if (A.id === 'x402') {
        bind('r', field(T('pyPaste402'), raw.rawText || '', {area: true, mono: true, wide: true, max: 16384}))
        fields.r.input.addEventListener('input', function () { raw.rawText = fields.r.input.value })
      } else {
        bind('v', field(T('pyAddress'), raw.v, {mono: true, wide: true, ph: placeholder(A), max: 1200}))
        if (A.id === 'xrp') bind('t', field(T('pyTag'), raw.t, {numeric: true, max: 10}))
        if (A.id === 'spl') {
          bind('m', field(T('pyMint'), raw.m, {mono: true, wide: true, max: 44}))
          bind('y', field(T('pySymbol'), raw.y, {max: 10}))
        }
      }
      var labelField = field(T('pyLabel'), raw.l, {ph: T('pyLabelPh'), max: 40})
      bind('l', labelField)
      li.appendChild(grid)
      // Optional extras (label, an amount to ask for, a private note), folded away until wanted.
      if (A.id !== 'x402') {
        var more = el('details', 'pay-more'); more.open = !!(raw.q || raw.o || raw.l)
        more.appendChild(el('summary', 'small', T('pyMoreOpts')))
        var g2 = el('div', 'pay-fields'), q = field(T('pyReqAmount'), raw.q, {max: 30})
        q.input.inputMode = 'decimal'
        var unit = el('select', 'field pay-unit'); unit.setAttribute('aria-label', T('pyUnit'))
        var info = P().describe(P().normalizeEntry(Object.assign({}, raw, {q: '', u: ''})) || {a: raw.a}), mine = info && info.amountOK
        if (mine) { var own = el('option', '', info.symbol); own.value = ''; unit.appendChild(own) }
        P().FIATS.forEach(function (f) { var o = el('option', '', f.toUpperCase()); o.value = f; unit.appendChild(o) })
        unit.value = raw.u || (mine ? '' : P().FIATS[0]); raw.u = unit.value
        unit.addEventListener('change', function () { raw.u = unit.value; if (!err.hidden) check(false) })
        q.box.appendChild(unit)
        fields.q = q; q.input.addEventListener('input', function () { raw.q = q.input.value; if (!err.hidden) check(false) })
        var note = field(T('pyPrivNote'), raw.o, {max: 200, wide: true, area: true})
        note.input.rows = 2; fields.o = note
        note.input.addEventListener('input', function () { raw.o = note.input.value })
        g2.append(labelField.box, q.box, note.box)
        more.append(g2, el('p', 'muted small', T('pyPrivNoteHint')))
        li.appendChild(more)
      }
      var ok = el('p', 'pay-ok small'); ok.hidden = true
      var err = el('p', 'contact-err'); err.hidden = true; err.id = 'pay-err-' + i
      // The check result sits right under the field it describes.
      var anchor = (fields.v || fields.r).box; anchor.after(ok, err)

      // Shows what was checked ("Taproot") or what's wrong, next to the right field.
      function check(final) {
        var r, input = A.id === 'x402' ? fields.r.input : fields.v.input
        if (A.id === 'x402') {
          var parsed = (raw.rawText || '').trim() ? P().parsePaymentRequired(raw.rawText) : {ok: false, reason: 'empty'}
          raw.r = parsed.ok ? parsed.value : null
          r = parsed.ok ? P().checkEntry(raw) : {error: parsed.reason === 'empty' ? 'empty' : 'x' + parsed.reason}
        } else r = P().checkEntry(raw)
        var blank = A.id === 'x402' ? !(raw.rawText || '').trim() : !String(raw.v || '').trim() && !(A.id === 'other' && String(raw.n || '').trim())
        Object.keys(fields).forEach(function (k) { fields[k].input.removeAttribute('aria-invalid'); fields[k].input.removeAttribute('aria-describedby') })
        ok.hidden = true; err.hidden = true
        if (blank && !final) return true
        if (r.entry) {
          // A known token's mint entered as "other token": switch to that token (AUD-077).
          if (r.entry.a !== A.id) {
            raw.a = r.entry.a; delete raw.m; delete raw.y; delete raw.d
            draw(); status.textContent = T('pyKnownToken', {x: P().asset(raw.a).name}); return true
          }
          var c = P().checkAddress(A.kind, r.entry.v), what = ''
          if (A.id === 'x402') what = r.entry.r.resource.url
          else if (c && c.type === 'BOLT11 invoice') what = (c.msat !== null ? T('pyInvoiceFor', {x: fmt(P().fromAtomic(c.msat, 11), 8) + ' BTC'}) : T('pyInvoiceAny')) + (c.expired ? '. ' + T('pyExpired') : '')
          else if (c && c.type) what = T('pyFormatChecked', {x: c.type})   // format only: never ownership (AUD-076)
          if (c && c.transparent) what += ' ' + T('pyUaTransparent')
          if (what) { ok.textContent = '✓ ' + what; ok.hidden = false }
          return true
        }
        var code = r.error, msg
        if (code === 'invalid') {
          var guess = P().guessKinds(String(raw.v || '')).map(function (k) { return P().ASSETS.filter(function (a) { return a.kind === k })[0] }).filter(Boolean)[0]
          msg = guess && guess.kind !== A.kind ? T('pyLooksLike', {x: guess.name}) : T('pyInvalid', {x: A.name})
        } else msg = T({empty: 'pyEmpty', offcurve: 'pyOffCurve', notwallet: 'pyNotWallet', network: 'pyTestnet', tag: 'pyBadTag', mint: 'pyBadMint', decimals: 'pyBadDecimals', symbol: 'pyBadSymbol',
          name: 'pyNeedName', xsigned: 'py402Signed', xsize: 'py402Size', request: 'pyBadRequest'}[code] || (code.charAt(0) === 'x' || code === 'x402' ? 'py402Bad' : 'pyInvalid'), {x: A.name})
        var target = {tag: fields.t, mint: fields.m, symbol: fields.y, name: fields.n, request: fields.q}[code]
        if (code === 'request' && fields.q) fields.q.box.parentNode.parentNode.open = true
        target = (target || {input: input}).input
        err.textContent = msg; err.hidden = false
        target.setAttribute('aria-invalid', 'true'); target.setAttribute('aria-describedby', err.id)
        return false
      }
      li.check = check
      Object.keys(fields).forEach(function (k) { fields[k].input.addEventListener('blur', function (e) { var t = e.relatedTarget; if (t && t.closest && (t.closest('.contact-form-actions') || t.closest('.pay-edit > details > .contact-plus') || t.classList.contains('contact-plus'))) return; check(false) }) })
      if ((raw.v || raw.rawText) && !raw.fresh) check(false)
      return li
    }
    function draw(focusLast) {
      list.replaceChildren()
      st.pay.forEach(function (raw, i) { list.appendChild(drawEntry(raw, i)) })
      count.textContent = st.pay.length ? String(st.pay.length) : ''
      if (focusLast && list.lastChild) { var f = list.lastChild.querySelector('input, textarea'); if (f) f.focus() }
    }
    add.addEventListener('click', function () {
      if (st.pay.length >= P().PAY_LIMITS.entries) { status.textContent = T('pyTooMany'); return }
      pick(function (id) { st.pay.push({a: id, v: '', fresh: true}); draw(true); st.pay[st.pay.length - 1].fresh = false })
    })
    draw()
    // Called before preview and lock: every entry must check out (or be removed).
    root.validate = function () {
      var bad = [].filter.call(list.children, function (li) { return !li.check(true) })
      if (bad.length) { det.open = true; var f = bad[0].querySelector('[aria-invalid="true"]') || bad[0].querySelector('input, textarea'); if (f) f.focus() }
      return !bad.length
    }
    return root
  }

  // The picker: every method with its icon, most common first.
  function pick(done) {
    var last = document.activeElement, overlay = el('div', 'sheet-overlay'), sheet = el('div', 'sheet-card')
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'pay-pick-title')
    var h = el('h2', 'sheet-title', T('pyPick')); h.id = 'pay-pick-title'; h.tabIndex = -1
    var grid = el('div', 'svc-grid pay-grid')
    // Most common first, then the rest; custom tokens, x402 and Other last.
    var ORDER = ['btc', 'eth', 'sol', 'usdc-sol', 'usdc-eth', 'usdt-sol', 'usdt-eth', 'lightning', 'xmr', 'zec', 'zec-t', 'ltc', 'doge', 'bch', 'ada', 'xrp', 'audd-sol', 'cia-sol', 'spl', 'x402', 'other']
    P().ASSETS.slice().sort(function (x, y) { return ORDER.indexOf(x.id) - ORDER.indexOf(y.id) }).forEach(function (a) {
      var b = el('button', 'svc-pick'); b.type = 'button'
      var name = a.id === 'spl' ? T('pySplName') : a.id === 'other' ? T('pyOtherName') : a.id === 'x402' ? 'x402' : a.name
      b.append(iconImg(a.id, 36), el('span', '', name))
      b.addEventListener('click', function () { close(); done(a.id) })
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

  // The editor's state from a card (for import and "edit again").
  function rawFromCard(pay) {
    return (pay || []).map(function (e) {
      var r = {}; Object.keys(e).forEach(function (k) { r[k] = e[k] })
      if (e.a === 'x402') r.rawText = P().exportJSON(e.r)
      return r
    })
  }
  function rawToEntries(list) {
    return (list || []).map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== 'rawText' && k !== 'fresh') o[k] = r[k] }); return o })
      .filter(function (r) { return r.a === 'x402' ? !!r.r : String(r.v || '').trim() || String(r.n || '').trim() })
  }

  // ---------------------------------------------------------------- prices
  // Prices come only from the common snapshot (main.js). Reading it never starts a
  // request (AUD-082); at start this waits for the common request already in flight.
  function prices() {
    var m = window.lockerApp && window.lockerApp.market
    if (!m) return Promise.reject(Error('prices'))
    return m.settled().then(function () {
      var t = m.snapshot(), p = t && P().readPrices(t)
      if (!p) throw Error('prices')
      return p
    })
  }
  // Readable numbers: grouped for the reader's language, and tiny values in the
  // subscript-zero form ("0.0₅8467"). Exact strings throughout; never floating point.
  function fmt(text, sig) { return P().formatDecimal(text, {sig: sig || null, lang: lang()}) }
  // A number for display, with the plain exact value for screen readers.
  function num(text, sig, suffix) {
    var shown = fmt(text, sig) + (suffix ? ' ' + suffix : ''), box = el('span')
    if (shown.replace(/[^0-9]/g, '') === text.replace(/[^0-9]/g, '').replace(/^0+/, '') && !/[₀-₉]/.test(shown)) { box.textContent = shown; return box }
    var vis = el('span', '', shown); vis.setAttribute('aria-hidden', 'true')
    // Read aloud as plain digits, rounded like the display (no subscripts).
    var spoken = P().formatDecimal(text, {sig: sig || null, lang: lang(), minZeros: 99})
    box.append(vis, el('span', 'sr-only', spoken + (suffix ? ' ' + suffix : ''))); box.title = spoken
    return box
  }
  // The reader's own currency, from the browser's language region (en-AU -> AUD).
  // Nothing is stored or sent; USD where the region has none of the five.
  function localFiat() {
    var region = ((navigator.languages && navigator.languages[0]) || navigator.language || '').split('-')[1] || ''
    var r = region.toUpperCase(), EURO = 'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ')
    return r === 'AU' ? 'aud' : r === 'GB' ? 'gbp' : r === 'CA' ? 'cad' : EURO.indexOf(r) >= 0 ? 'eur' : 'usd'
  }
  // A fiat price: the currency's symbol, then the number in the same readable form.
  function money(price, fiat) {
    var sym = fiat.toUpperCase()
    try { var part = new Intl.NumberFormat(lang(), {style: 'currency', currency: sym}).formatToParts(1).filter(function (x) { return x.type === 'currency' })[0]; if (part) sym = part.value } catch (_) {}
    var n = Number(price), body = fmt(price, n >= 1 ? null : 4)
    if (n >= 1) { var parts = price.split('.'); body = fmt(parts[0] + (parts[1] ? '.' + parts[1].slice(0, 2) : '')) }
    return sym.length === 1 || sym.length === 2 && /\$/.test(sym) ? sym + body : body + ' ' + sym
  }
  function ago(t) {
    var mins = Math.round((Date.now() / 1000 - t) / 60)
    try { return new Intl.RelativeTimeFormat(lang(), {numeric: 'auto'}).format(-mins, 'minute') } catch (_) { return mins + ' min' }
  }

  // ---------------------------------------------------------------- recipient view
  function view(card, status) {
    if (!card.pay || !card.pay.length || !P()) return null
    var root = el('section', 'pay-view'); root.setAttribute('aria-labelledby', 'pay-view-h')
    var h = el('h3', 'pay-view-title', T('pySection')); h.id = 'pay-view-h'
    var list = el('ul', 'contact-list pay-list')
    root.append(h, list)
    card.pay.forEach(function (e) { list.appendChild(row(e, status)) })
    return root
  }

  function row(e, status) {
    var d = P().describe(e), A = d.asset, li = el('li', 'pay-item')
    var top = el('div', 'contact-row pay-row')
    var ico = el('span', 'contact-ico pay-ico-wrap'); ico.appendChild(iconImg(A.id, 30))
    var text = el('span', 'contact-text')
    var name = el('strong', '', title(e)); if (e.l) name.appendChild(el('span', 'pay-own-label', ' · ' + e.l))
    var shown = A.id === 'x402' ? e.v.replace(/^https:\/\//, '') : A.id === 'other' ? e.v : short(e.v)
    var handle = el('span', 'contact-handle' + (A.id === 'other' || A.id === 'x402' ? '' : ' mono'), shown)
    text.append(name, handle)
    if (A.id === 'other' && e.o) text.appendChild(el('span', 'pay-msg small', T('pyNoteShown', {x: e.o})))
    if (A.id === 'other' && e.q && e.u) text.appendChild(el('span', 'pay-msg small', T('pyRequested', {x: money(e.q, e.u)})))
    var actions = el('span', 'pay-actions')
    // One action per row: open the panel (which has Copy), or Copy for plain text.
    if (A.id === 'other') {
      var cp = btn('btn small ghost', T('copy')); cp.setAttribute('aria-label', T('copy') + ': ' + title(e))
      cp.addEventListener('click', function () { copy(e.v, status) })
      actions.appendChild(cp)
    }
    var panel = el('div', 'pay-panel'); panel.hidden = true; panel.id = 'pay-p-' + Math.random().toString(36).slice(2, 9)
    if (A.id !== 'other') {
      var open = btn('btn small primary', A.scheme ? T('pyPay') : T('pyMore'))
      open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', panel.id)
      open.addEventListener('click', function () {
        var show = panel.hidden
        if (show) fill(panel, e, status); else panel.replaceChildren()
        panel.hidden = !show; open.setAttribute('aria-expanded', String(show)); open.textContent = show ? T('pyHidePay') : (A.scheme ? T('pyPay') : T('pyMore'))
        if (show) panel.scrollIntoView({block: 'nearest', behavior: 'smooth'})
      })
      actions.appendChild(open)
      // Shoulder surfing: the full address and QR code close when the page is hidden.
      if (window.lockerOnConceal) window.lockerOnConceal(panel, function () { if (!panel.hidden) open.click() })
    }
    top.append(ico, text, actions)
    li.append(top, panel)
    return li
  }

  function fill(panel, e, status) {
    var d = P().describe(e), A = d.asset
    panel.replaceChildren()
    if (A.id === 'cia-sol') ciaNote(panel)
    // The card owner's own note, shown as theirs.
    if (e.o) panel.appendChild(el('p', 'pay-msg', T('pyNoteShown', {x: e.o})))
    if (A.id === 'x402') return fill402(panel, e, status)
    if (NOTE[A.id] && A.id !== 'lightning' && A.id !== 'spl') panel.appendChild(el('p', 'muted small', T(NOTE[A.id])))
    var inv = A.id === 'lightning' ? P().checkAddress('lightning', e.v) : null
    if (inv && inv.type === 'BOLT11 invoice') {
      panel.appendChild(el('p', 'small', (inv.msat !== null ? T('pyInvoiceFor', {x: fmt(P().fromAtomic(inv.msat, 11), 8) + ' BTC'}) : T('pyInvoiceAny')) + (inv.description ? ': ' + inv.description : '')))
      if (inv.expired) { panel.appendChild(el('p', 'contact-err', T('pyExpired'))); return }
      panel.appendChild(el('p', 'muted small', T('pyExpires', {x: new Date(inv.expiresAt).toLocaleString(lang())})))
    }
    if (e.t) panel.appendChild(el('p', 'pay-warn', T('pyTagWarn', {x: e.t})))
    if (A.id === 'spl') panel.appendChild(el('p', 'muted small mono', T('pyMint') + ': ' + e.m))

    var fixed = ''   // the amount in whole units, once confirmed
    var qrBox = el('div', 'pay-qr')
    var amountBox = el('div', 'pay-amount')
    panel.append(amountBox, qrBox, grouped(e.v))
    var tools = el('div', 'pay-tools')
    var cpA = btn('btn small ghost', T('pyCopyAddr')); cpA.addEventListener('click', function () { copy(e.v, status) })
    var go = el('a', 'btn small primary', T('pyOpen')); go.rel = 'noopener noreferrer'; go.referrerPolicy = 'no-referrer'
    // Two actions only: the wallet (the QR code carries the same link) and the address.
    tools.append(go, cpA); panel.appendChild(tools)
    // One short line where the wallet takes over; the checks themselves are in the warning below.
    panel.append(el('p', 'muted small pay-scan', T('pyScan') + ' ' + T('pyNoFunds')), safety())

    function render() {
      var r = P().paymentURI(e, {amount: fixed}), value = r.uri || e.v
      qrBox.replaceChildren()
      try {
        var svg = window.lockerQRCodeSVG(value, {mark: P().ICONS[A.id], max: 1400, label: T('pyQrLabel', {x: title(e)})})
        // At least 3 CSS pixels per module, the size qr-verify.mjs decodes at.
        var mods = +/viewBox="0 0 ([0-9]+)/.exec(svg)[1]
        var img = el('img'); img.alt = T('pyQrLabel', {x: title(e)}); img.width = img.height = Math.max(240, mods * 3)
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        qrBox.appendChild(img)
        window.lockerQRVerify(svg, value, function () {
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.lockerQRCodeSVG(value, {logo: false, max: 1400, label: T('pyQrLabel', {x: title(e)})}))
        })
      } catch (_) { qrBox.appendChild(el('p', 'muted small', T('pyQrTooLong'))) }
      go.hidden = !r.uri
      if (r.uri) go.href = r.uri
    }
    panel.appendChild(marketInfo(e, d))
    // An amount the owner asked for is filled in, never applied: the payer confirms it
    // (and a currency amount is converted at that moment, from the current snapshot).
    if (d.amountOK) amountUI(amountBox, e, d, function (amt) { fixed = amt; render() }, e.q ? {q: e.q, u: e.u || ''} : null)
    else {
      if (e.q && e.u) amountBox.appendChild(el('p', 'pay-msg', T('pyRequested', {x: money(e.q, e.u)})))
      if (A.scheme && A.scheme !== 'lightning') amountBox.appendChild(el('p', 'muted small', T('pyNoAmountHere')))
    }
    render()
  }

  // Amount: in the coin's own unit, or in a currency converted at the cached price.
  // A converted amount is shown with its price and time, and goes into the payment
  // link only after the person confirms it; after that it doesn't change.
  function amountUI(box, e, d, onFix, ask) {
    box.replaceChildren()
    if (ask) box.appendChild(el('p', 'pay-msg', T('pyRequested', {x: ask.u ? money(ask.q, ask.u) : fmt(ask.q) + ' ' + d.symbol})))
    var row = el('div', 'pay-amount-row')
    var id = 'pay-amt-' + Math.random().toString(36).slice(2, 9)
    var lab = el('label', 'field-label', T('pyAmount')); lab.htmlFor = id
    var input = el('input', 'field'); input.id = id; input.inputMode = 'decimal'; input.autocomplete = 'off'; input.placeholder = '0.00'
    var unit = el('select', 'field pay-unit'); unit.setAttribute('aria-label', T('pyUnit'))
    var own = el('option', '', d.symbol); own.value = ''; unit.appendChild(own)
    P().FIATS.forEach(function (f) { var o = el('option', '', f.toUpperCase()); o.value = f; unit.appendChild(o) })
    var use = btn('btn small primary', T('pyUseAmount')); use.disabled = true; use.hidden = true
    var info = el('p', 'muted small pay-conv'); info.setAttribute('aria-live', 'polite')
    var credit = disclosure(true); credit.hidden = true
    row.append(input, unit, use)
    box.append(lab, row, info, credit)
    var pending = '', quoted = null, lead = ''
    function update() {
      pending = ''; quoted = null; use.disabled = true; use.hidden = true; info.textContent = ''
      var v = input.value.trim().replace(',', '.')
      if (!v) return
      if (!unit.value) {
        if (P().toAtomic(v, d.decimals) === null || P().toAtomic(v, d.decimals) === 0n) { info.textContent = T('pyBadAmount', {n: String(d.decimals)}); return }
        pending = v; use.disabled = false; use.hidden = false; use.textContent = T('pyUse', {x: fmt(v) + ' ' + d.symbol}); return
      }
      var fiat = unit.value
      info.textContent = T('pyConverting')
      prices().then(function (p) {
        if (unit.value !== fiat || input.value.trim().replace(',', '.') !== v) return
        credit.hidden = false; credit.setInterval(p.interval); credit.setBatch(p.batch); credit.setSource(p.source)
        var q = P().priceOf(p, e.a, fiat)
        if (q.error) { info.textContent = lead + T(q.error === 'old' ? 'pyOldPrice' : q.error === 'future' ? 'pyPriceFail' : 'pyNoPrice', {s: d.symbol}); lead = ''; return }
        var atomic = P().fiatToAtomic(v, q.price, d.decimals)
        if (atomic === null || atomic === 0n) { info.textContent = T('pyBadFiat'); return }
        pending = P().fromAtomic(atomic, d.decimals); quoted = {fiat: fiat, v: v, price: q.price}
        info.replaceChildren(lead + T('pyConverted', {x: fmt(pending, 8) + ' ' + d.symbol, p: money(q.price, fiat), s: d.symbol, t: ago(q.t)})); lead = ''
        use.disabled = false; use.hidden = false; use.textContent = T('pyUse', {x: fmt(pending, 8) + ' ' + d.symbol})
      }, function () { info.textContent = T('pyPriceFail', {s: d.symbol}) })
    }
    input.addEventListener('input', update); unit.addEventListener('change', update)
    if (ask) { input.value = ask.q; unit.value = ask.u; update() }
    use.addEventListener('click', function () {
      if (!pending) return
      // A converted amount is checked again against the current snapshot before it's
      // used: if the price moved, aged past 5 minutes or is gone, it's worked out again.
      if (quoted) {
        var m = window.lockerApp && window.lockerApp.market, now = m && P().readPrices(m.snapshot())
        var q = now && P().priceOf(now, e.a, quoted.fiat)
        if (!q || q.error || q.price !== quoted.price) { lead = T('pyRecheck') + ' '; update(); return }
      }
      var amt = pending
      box.replaceChildren()
      var line = el('p', 'pay-fixed'), strong = el('strong'), label = T('pyFixed', {x: '\u0000'}).split('\u0000')
      strong.append(label[0], num(amt, null, d.symbol), label[1] || ''); line.appendChild(strong)
      var change = btn('btn link small', T('change'))
      change.addEventListener('click', function () { onFix(''); amountUI(box, e, d, onFix, ask) })
      line.append(' ', change); box.appendChild(line)
      onFix(amt)
    })
  }

  // The payment safety warning, in full, beside every way to pay.
  function safety() {
    var box = el('details', 'pay-safety'), sum = el('summary'), p1 = el('p'), strong = el('strong', '', T('pySafetyLead'))
    sum.append(el('strong', '', T('pySafetyLead')), ' ' + T('pySafetyShort'))
    p1.append(strong, ' ' + T('pySafety1'))
    // Checking the address: the full address, network and amount, in the wallet.
    box.append(sum, el('p', '', T('pyCheckFull')), p1, el('p', '', T('pySafety2')))
    return box
  }

  // "Data by CoinGecko API · Retrieved privately in batches", always visible, with
  // CoinGecko linked (their attribution guide), and what it means one tap away.
  // When the server's price file comes from another source, only the part that is
  // still true is shown ("Retrieved privately in batches"), without the CoinGecko
  // credit or its explanation.
  function disclosure(lineOnly) {
    var box = el('div', 'pay-credit muted small'), line = el('p'), text = T('pyDataBy'), at = text.indexOf('CoinGecko')
    var cg = el('a', '', 'CoinGecko'); cg.href = 'https://www.coingecko.com/en/api'; cg.target = '_blank'; cg.rel = 'noopener noreferrer nofollow'; cg.referrerPolicy = 'no-referrer'
    function credited() { line.replaceChildren(); if (at >= 0) line.append(text.slice(0, at), cg, text.slice(at + 9)); else line.append(text + ' ', cg) }
    credited()
    var how = el('details'), why = el('p'), why2 = el('p', '', T('pyDataWhy2'))
    how.append(el('summary', '', T('pyHow')), why, why2)
    box.append(line); if (!lineOnly) box.appendChild(how)
    // CoinGecko: the credited line and its explanation. The alternative source: the same shared-
    // batch line without the credit, and its own explanation with how often it publishes prices.
    var alt = el('p'), batch = 600, isAlt = false
    box.setInterval = function (n) { why.textContent = T('pyDataWhy', {n: String(n || 60)}) }
    box.setBatch = function (sec) { batch = sec || batch; if (isAlt) alt.textContent = T('pyAltWhy', {n: String(Math.max(1, Math.round(batch / 60)))}) }
    box.setSource = function (src) {
      isAlt = src !== 'CoinGecko'
      if (!isAlt) { credited(); why.hidden = false; why2.hidden = false; if (alt.parentNode) alt.remove(); how.hidden = false; return }
      line.textContent = T('pyShared'); why.hidden = true; why2.hidden = true
      if (!alt.parentNode) how.appendChild(alt)
      box.setBatch(batch); how.hidden = false
    }
    box.setInterval(60)
    return box
  }

  // Market information: compact facts from the shared price file, opened on request.
  // Missing values say Unavailable; pool-specific and calculated changes say so.
  function marketInfo(e, d) {
    var A = d.asset, det = el('details', 'pay-market')
    det.appendChild(el('summary', '', T('pyMarket')))
    var body = el('div', 'pay-market-body'); det.appendChild(body)
    var credit = disclosure()
    det.addEventListener('toggle', function () {
      if (!det.open || body.firstChild) return
      body.textContent = T('pyConverting')
      prices().then(function (p) {
       var a = p.assets[e.a] || {}, cur = null
       function draw() {
        body.replaceChildren()
        var dl = el('dl', 'pay-facts'), pick = null
        function row(k, v) { var dd = el('dd'); if (v && v.nodeType) dd.appendChild(v); else dd.textContent = v === null || v === undefined ? T('pyNA') : v; dl.append(el('dt', '', T(k)), dd) }
        var pc = function (v, scope) { return v === undefined ? null : (v > 0 ? '+' : '') + v.toFixed(2) + '%' + (scope === 'pool' ? ' (' + T('pyScopePool') + ')' : scope === 'local' ? ' (' + T('pyScopeLocal') + ')' : '') }
        // Compact, as on market sites ("A$53.01B", "$5.1K"). Market cap
        // and liquidity arrive in USD and are converted with this coin's own price ratio.
        var fiats = P().FIATS.filter(function (f) { return a.p && a.p[f] })
        if (!cur) cur = fiats.indexOf(localFiat()) >= 0 ? localFiat() : (fiats[0] || 'usd')
        var cash = function (v) { try { return new Intl.NumberFormat(lang(), v >= 1000 ? {style: 'currency', currency: cur.toUpperCase(), notation: 'compact', maximumFractionDigits: v >= 1e9 ? 2 : 1} : {style: 'currency', currency: cur.toUpperCase(), maximumFractionDigits: 0}).format(v) } catch (_) { return Math.round(v) + ' ' + cur.toUpperCase() } }
        var inCur = function (usdValue) { return cur === 'usd' ? usdValue : usdValue * Number(a.p[cur]) / Number(a.p.usd) }
        body.appendChild(el('p', 'pay-market-title', A.name))
        if (A.chain || A.id === 'sol') row('pyNetwork', A.chain === 'eth' ? 'Ethereum' : 'Solana')
        var priceDd = el('span')
        if (fiats.length > 1) {
          pick = el('select', 'field pay-unit pay-market-cur'); pick.setAttribute('aria-label', T('pyUnit'))
          fiats.forEach(function (f) { var o = el('option', '', f.toUpperCase()); o.value = f; o.selected = f === cur; pick.appendChild(o) })
          pick.addEventListener('change', function () { cur = pick.value; draw(); var n = body.querySelector('.pay-market-cur'); if (n) n.focus() })
        }
        row('pyPrice', a.p && a.p[cur] ? (function (shown) {
          if (!/[₀-₉]/.test(shown)) return shown
          var box = el('span'), vis = el('span', '', shown); vis.setAttribute('aria-hidden', 'true')
          box.append(vis, el('span', 'sr-only', shown.replace(/0\.0([₀-₉]+)/, function (_, sub) { return '0.' + '0'.repeat(+sub.replace(/./g, function (c) { return '₀₁₂₃₄₅₆₇₈₉'.indexOf(c) })) })))
          return box
        }(money(a.p[cur], cur))) : null)
        // Solana tokens: the price in SOL too, worked out exactly from the two USD prices.
        var sol = p.assets.sol
        if (A.chain === 'sol' && a.p && a.p.usd && sol && sol.p.usd) { var inSol = P().divideDecimal(a.p.usd, sol.p.usd); if (inSol) row('pyPriceSol', num(inSol, 4, 'SOL')) }
        row('pyCh1', pc(a.c1, a.c1s)); row('pyCh6', pc(a.c6, a.c6s)); row('pyCh24', pc(a.c24))
        row('pyMcap', a.mc !== undefined && a.p[cur] ? cash(inCur(a.mc)) : null); row('pyLiq', a.liq !== undefined && a.p[cur] ? cash(inCur(a.liq)) : null)
        if (a.info) {
          if (a.info.mintAuth !== undefined) row('pyMintAuth', T(a.info.mintAuth ? 'pyAuthYes' : 'pyAuthNone'))
          if (a.info.freezeAuth !== undefined) row('pyFreezeAuth', T(a.info.freezeAuth ? 'pyAuthYes' : 'pyAuthNone'))
          if (a.info.top10 !== undefined) row('pyTop10', a.info.top10.toFixed(1) + '%')
        }
        row(a.tk === 'r' ? 'pyRetrieved' : 'pyUpdated', a.t ? new Date(a.t * 1000).toLocaleString(lang()) : null)
        if (pick) body.appendChild(pick)
        body.appendChild(dl)
        if (A.mint) { body.appendChild(el('p', 'muted small', T('pyMint') + ':')); body.appendChild(el('p', 'mono small pay-mint', A.mint)) }
        if (a.info) body.appendChild(el('p', 'muted small', T('pyFacts')))
        credit.setInterval(p.interval); credit.setBatch(p.batch); credit.setSource(p.source); body.appendChild(credit)
       }
       draw()
      }, function () { body.textContent = T('pyPriceFail', {s: d.symbol}) })
    })
    return det
  }

  function fill402(panel, e, status) {
    var r = e.r
    panel.appendChild(el('p', 'pay-warn', T('pyNote402')))
    if (r.resource.description) panel.appendChild(el('p', '', r.resource.description))
    panel.appendChild(el('p', 'muted small mono', r.resource.url))
    var ul = el('ul', 'pay-402')
    r.accepts.forEach(function (a) {
      var x = P().describeAccept(a), li = el('li', 'small', T('py402Option', {x: (x.known ? fmt(x.amount) : x.amount) + ' ' + x.symbol, n: x.network, s: a.scheme, p: short(a.payTo)}))
      // An indicative value in dollars, worked out here from the shared price file.
      var cg = {USDC: 'usdc-eth', USDT: 'usdt-eth'}[x.symbol]
      if (x.known && cg) prices().then(function (p) {
        var q = P().priceOf(p, cg, 'usd'); if (q.error) return
        var f = P().atomicToFiat(P().toAtomic(x.amount, 6), q.price, 6)
        if (f) li.appendChild(document.createTextNode(' ' + T('py402Approx', {x: money(f, 'usd')})))
      }, function () {})
      ul.appendChild(li)
    })
    panel.appendChild(ul)
    // The resource address as a QR code, for opening it in an x402 client on another device.
    var qr = el('div', 'pay-qr')
    try {
      var svg = window.lockerQRCodeSVG(r.resource.url, {mark: P().ICONS.x402, max: 600, label: T('pyQrLabel', {x: 'x402'})})
      var mods = +/viewBox="0 0 ([0-9]+)/.exec(svg)[1], img = el('img'); img.alt = T('pyQrLabel', {x: 'x402'}); img.width = img.height = Math.max(200, mods * 3)
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); qr.appendChild(img)
      window.lockerQRVerify(svg, r.resource.url, function () {
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.lockerQRCodeSVG(r.resource.url, {logo: false, max: 600, label: T('pyQrLabel', {x: 'x402'})}))
      })
    } catch (_) {}
    panel.appendChild(qr)
    var tools = el('div', 'pay-tools')
    var open = el('a', 'btn small primary', T('py402Open')); open.href = r.resource.url; open.target = '_blank'; open.rel = 'noopener noreferrer nofollow'; open.referrerPolicy = 'no-referrer'
    tools.appendChild(open)
    var j = btn('btn small ghost', T('pyCopyJson')); j.addEventListener('click', function () { copy(P().exportJSON(r), status) })
    var b = btn('btn small ghost', T('pyCopyHeader')); b.addEventListener('click', function () { copy(P().exportBase64(r), status) })
    tools.append(j, b); panel.appendChild(tools)
  }

  window.lockerPaymentsUI = {editor: editor, view: view, rawFromCard: rawFromCard, rawToEntries: rawToEntries}
}())
