/*
 * SPDX-FileCopyrightText: 2015 Andre Drapeau
 * SPDX-FileCopyrightText: 2015 Keith Morrow
 * SPDX-FileCopyrightText: 2024-2026 Ivy Cyber LLC
 * SPDX-License-Identifier: MIT AND AGPL-3.0-or-later
 */

lockerApp.modules.addmodule({
    name: 'textpaste',
    init: function () {
      $(document).on('submit', '#textview', this.save.bind(this))
      $(document).on('click', '#retbtn', this.closethis.bind(this))
      $(document).on('keydown', this.keypress.bind(this))
    },
    keypress: function(e) {
      if (!this.current) {
        return
      }

      if (!(e.which == 83 && (e.ctrlKey || e.metaKey))) {
        return
      }

      this.save()
      e.preventDefault()
    },
    save: function(e) {
        e ? e.preventDefault() : undefined
        var blob = new Blob([this.current.find('textarea').val()],
        {
            type: this.current.find('#create_mime').val()
        }
      )
      var raw = (this.current.find('#create_filename').val() || 'Memo').trim().replace(/[\\/:*?"<>|]+/g, '-')
      // Same cleaning as any file name: no right-to-left tricks, invisible or control characters.
      var name = window.lockerFileSafety ? window.lockerFileSafety.cleanName(raw, 'Memo') : raw
      if (/markdown/.test(this.current.find('#create_mime').val()) && !/\.(md|markdown)$/i.test(name)) name += '.md'
      blob.name = name
      window.location = '#noref'
      lockerApp.route.setroute(lockerApp.home)
      lockerApp.home.doupload(blob)
    },
    cleanup: function() {
      delete this['closeback']
      delete this['current']
    },
    closethis: function() {
      var closeback = this.closeback
      this.current.remove()
      this.cleanup()
      closeback()
    },
    render: function(view, filename, data, mime, closeback) {
      var L = function (k, v) { return window.lockerI18n ? window.lockerI18n.t(k, v) : k }
      var main = $('<form>').prop('id', 'textview').prop('autocomplete', 'off')

      main.appendTo(view)

      this.closeback = closeback
      this.current = main

      // PrivacySafe Locker memo editor (Ivy Cyber, AGPL-3.0-or-later).
      // Memos are Markdown: a small toolbar inserts the syntax, Preview renders it with
      // the same safe renderer the recipient sees (js/markdown.js).
      main.addClass('wrap view-memo')
      main.append($('<div>').addClass('topbar memo-head').append(
        $('<h1>').text(L('mmTitle'))
      ).append($('<div>').addClass('viewswitcher').append(
        $('<button>').prop('type', 'submit').text(L('mmEncrypt')).addClass('btn primary')
      ).append(
        $('<button>').prop('type', 'button').prop('id', 'retbtn').text(L('cancel')).addClass('btn ghost')
      )))

      var namelabel = $('<label>').addClass('field-label').prop('for', 'create_filename').text(L('mmTitleLabel'))
      var filenamefield = $('<input>').prop('id', 'create_filename').addClass('field').prop('spellcheck', false).prop('maxLength', 120).attr('autocomplete', 'off').val(filename)
      var mimefield = $('<input>').prop('hidden', true).prop('id', 'create_mime').val(mime)
      main.append(namelabel).append(filenamefield).append(mimefield)

      var area = $('<textarea>').prop('id', 'create_textarea').prop('spellcheck', true).attr('aria-label', L('mmArea'))
        .attr('placeholder', '# A heading\n\nWrite your memo here. **Bold**, *italic*, lists and [links](https://example.org) are supported.')
      var preview = $('<div>').addClass('memo-preview markdown hidden').attr('aria-live', 'polite')

      var tools = $('<div>').addClass('memo-tools').attr('role', 'toolbar').attr('aria-label', L('mmFormatting'))
      var tabs = $('<div>').addClass('memo-tabs').attr('role', 'group').attr('aria-label', L('mmWritePreview'))
      var writeBtn = $('<button>').prop('type', 'button').addClass('memo-tab').attr('aria-pressed', 'true').text(L('mmWrite'))
      var previewBtn = $('<button>').prop('type', 'button').addClass('memo-tab').attr('aria-pressed', 'false').text(L('mmPreview'))
      tabs.append(writeBtn).append(previewBtn)

      function wrap(before, after, placeholder) {
        var t = area[0], s0 = t.selectionStart, s1 = t.selectionEnd, v = t.value
        var sel = v.slice(s0, s1) || placeholder
        t.value = v.slice(0, s0) + before + sel + after + v.slice(s1)
        t.focus(); t.setSelectionRange(s0 + before.length, s0 + before.length + sel.length)
      }
      function prefix(p) {
        var t = area[0], v = t.value, s0 = v.lastIndexOf('\n', t.selectionStart - 1) + 1
        t.value = v.slice(0, s0) + p + v.slice(s0)
        t.focus(); t.setSelectionRange(t.selectionStart + p.length, t.selectionStart + p.length)
      }
      [
        [L('mmHeading'), 'H', function () { prefix('## ') }],
        [L('mmBold'), 'B', function () { wrap('**', '**', L('mmBoldText')) }],
        [L('mmItalic'), 'I', function () { wrap('*', '*', L('mmItalicText')) }],
        [L('mmBullets'), '•', function () { prefix('- ') }],
        [L('mmNumbers'), '1.', function () { prefix('1. ') }],
        [L('mmChecklist'), '☐', function () { prefix('- [ ] ') }],
        [L('mmQuote'), '❝', function () { prefix('> ') }],
        [L('mmCode'), '</>', function () { wrap('`', '`', L('mmCodeText')) }],
        [L('mmLink'), 'icon:link', function () { wrap('[', '](https://)', L('mmLinkText')) }],
        ['Paste', 'icon:paste', function () {
          if (!navigator.clipboard || !navigator.clipboard.readText) return
          navigator.clipboard.readText().then(function (t) { wrap('', '', ''); var a = area[0], p0 = a.selectionStart; a.value = a.value.slice(0, p0) + t + a.value.slice(a.selectionEnd); a.setSelectionRange(p0 + t.length, p0 + t.length) }, function () {})
        }]
      ].forEach(function (b) {
        var tb = $('<button>').prop('type', 'button').addClass('memo-tool').attr('aria-label', b[0]).attr('title', b[0]).on('click', b[2])
        if (b[1].indexOf('icon:') === 0 && window.lockerOptions) tb[0].appendChild(window.lockerOptions.icon(b[1].slice(5)))
        else tb.attr('data-glyph', b[1])   // a visual symbol drawn by CSS; the label alone is the button's name
        tools.append(tb)
      })
      writeBtn.on('click', function () {
        writeBtn.attr('aria-pressed', 'true'); previewBtn.attr('aria-pressed', 'false')
        preview.addClass('hidden'); text.removeClass('hidden'); tools.removeClass('hidden'); area.focus()
      })
      previewBtn.on('click', function () {
        writeBtn.attr('aria-pressed', 'false'); previewBtn.attr('aria-pressed', 'true')
        preview.empty()
        if (window.lockerMarkdown) preview[0].appendChild(window.lockerMarkdown.render(area.val() || '*' + L('mmNothing') + '*'))
        text.addClass('hidden'); tools.addClass('hidden'); preview.removeClass('hidden')
      })

      var text  = $('<div>').prop('id', 'create_text').addClass('previewtext memo-text')
        .append(area)

        main.append($('<div>').addClass('memo-bar').append(tabs).append(tools))
        main.append(text).append(preview)
        main.append($('<p>').addClass('muted small').text(L('mmHelp')))


        area.val(data).focus()[0].setSelectionRange(0, 0)

        area.scrollTop(0)
    }
})
