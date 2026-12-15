# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Diagrams for the documentation, drawn as inline SVG so their text is real, sharp and
# translated: every label comes from docs-site/i18n/diagrams.json in the page's language.
# Portrait layouts (360 units wide) so they read on a phone. Used by build-docs-site.py.
import html, re

ORANGE = '#FB521F'; TEXT = '#FAF9F5'; MUTED = '#C2C0B6'; PANEL = '#262624'; LINE = '#4A4A45'; DEEP = '#1A1916'

def _cw(ch):   # display width: Chinese, Japanese and Korean characters are about twice as wide as Latin
    return 2 if re.match(r'[\u1100-\u115f\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]', ch) else 1
def _w(t): return sum(_cw(c) for c in t)
def _wrap(text, n):
    # Greedy by display width; a run without spaces that is too wide (Chinese, Japanese, long
    # compounds) is broken into pieces that fit, never left to overflow its box.
    pieces = []
    for word in text.split(' '):
        while _w(word) > n:
            k, acc = 0, 0
            while k < len(word) and acc + _cw(word[k]) <= n: acc += _cw(word[k]); k += 1
            pieces.append(word[:k]); word = word[k:]
        pieces.append(word)
    lines, cur = [], ''
    for w in pieces:
        if not w: continue
        cand = (cur + ' ' + w) if cur else w
        if cur and _w(cand) > n: lines.append(cur); cur = w
        else: cur = cand
    return lines + [cur] if cur else (lines or [''])

def T(x, y, text, size=14, fill=TEXT, weight=400, width=24, anchor='middle'):
    lines = _wrap(text, width); h = size * 1.25; y0 = y - (len(lines) - 1) * h / 2
    spans = ''.join('<tspan x="%g" y="%g">%s</tspan>' % (x, y0 + i * h, html.escape(l)) for i, l in enumerate(lines))
    return '<text text-anchor="%s" font-size="%g" font-weight="%d" fill="%s">%s</text>' % (anchor, size, weight, fill, spans)

def box(x, y, w, h, stroke=LINE, fill=PANEL, r=16, dash=''):
    return '<rect x="%g" y="%g" width="%g" height="%g" rx="%g" fill="%s" stroke="%s" stroke-width="2"%s/>' % (x, y, w, h, r, fill, stroke, ' stroke-dasharray="%s"' % dash if dash else '')

def arrow(x1, y1, x2, y2, color=MUTED, dash='', w=2.5):
    return '<line x1="%g" y1="%g" x2="%g" y2="%g" stroke="%s" stroke-width="%g" marker-end="url(#ah-%s)"%s/>' % (x1, y1, x2, y2, color, w, color[1:], ' stroke-dasharray="%s"' % dash if dash else '')

def defs():
    m = ''.join('<marker id="ah-%s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="%s"/></marker>' % (c[1:], c) for c in (MUTED, ORANGE, '#3ECC78'))
    return '<defs>%s<linearGradient id="cool" x1="0" x2="1"><stop offset="0" stop-color="#157EE9"/><stop offset="1" stop-color="#3ECC78"/></linearGradient><linearGradient id="warm" x1="0" x2="1"><stop offset="0" stop-color="#EF2008"/><stop offset="1" stop-color="#FF6428"/></linearGradient></defs>' % m

def lock(cx, cy, color=ORANGE):
    return '<g fill="none" stroke="%s" stroke-width="2.4" stroke-linecap="round"><rect x="%g" y="%g" width="18" height="14" rx="3"/><path d="M%g %gv-5a6 6 0 0 1 12 0v5"/></g>' % (color, cx - 9, cy - 4, cx - 6, cy - 4)

def parts(L):
    s = defs() + box(10, 12, 200, 70, ORANGE) + T(110, 40, L['browser'], 16, TEXT, 700, 20) + T(110, 63, L['encDec'], 12, MUTED, 400, 26)
    s += arrow(110, 86, 110, 140, '#3ECC78') + T(120, 116, L['encData'], 12, '#3ECC78', 700, 14, 'start')
    s += box(10, 146, 200, 70) + T(110, 174, L['server'], 16, TEXT, 700, 20) + T(110, 197, L['storesOnly'], 12, MUTED, 400, 26)
    s += arrow(110, 220, 110, 274, '#3ECC78') + T(120, 250, L['encData'], 12, '#3ECC78', 700, 14, 'start')
    s += box(10, 280, 200, 70, ORANGE) + T(110, 308, L['recipient'], 16, TEXT, 700, 20) + T(110, 331, L['encDec'], 12, MUTED, 400, 26)
    s += '<path d="M214 47 C 290 47, 290 315, 218 315" fill="none" stroke="%s" stroke-width="2.5" stroke-dasharray="6 5" marker-end="url(#ah-%s)"/>' % (ORANGE, ORANGE[1:])
    s += T(318, 160, L['link'], 13, ORANGE, 700, 10) + T(318, 215, L['neverServer'], 11, MUTED, 400, 11)
    return 360, 362, s

def lifecycle(L):
    keys = ['stChoose', 'stKey', 'stEncrypt', 'stUpload', 'stShare', 'stOpen', 'stDeleted']
    s = defs() + '<line x1="40" y1="30" x2="40" y2="%g" stroke="%s" stroke-width="3"/>' % (30 + 6 * 52, LINE)
    for i, k in enumerate(keys):
        y = 30 + i * 52; c = ORANGE if k in ('stKey', 'stEncrypt') else ('#3ECC78' if k in ('stUpload', 'stOpen') else MUTED)
        s += '<circle cx="40" cy="%g" r="15" fill="%s" stroke="%s" stroke-width="3"/>' % (y, DEEP, c) + T(40, y + 5, str(i + 1), 13, TEXT, 700)
        s += T(70, y + 5, L[k], 15, TEXT, 600, 40, 'start')
    return 360, 30 + 6 * 52 + 28, s

def link(L):
    s = defs() + box(10, 14, 340, 52, LINE, DEEP, 26)
    s += '<text x="30" y="47" font-size="15" fill="%s">https://your-locker/<tspan fill="%s" font-weight="700">#Tm4wJx…</tspan></text>' % (MUTED, ORANGE)
    s += '<path d="M30 76 h150 M30 70 v12 M180 70 v12" stroke="%s" stroke-width="2" fill="none"/>' % MUTED
    s += '<path d="M200 76 h130 M200 70 v12 M330 70 v12" stroke="%s" stroke-width="2" fill="none"/>' % ORANGE
    s += T(105, 104, L['address'], 13, TEXT, 700, 18) + T(105, 140, L['sentServer'], 12, MUTED, 400, 20)
    s += T(265, 104, L['key'], 13, ORANGE, 700, 16) + T(265, 140, L['neverServer'], 12, MUTED, 400, 18)
    return 360, 172, s

def derive(L):
    s = defs() + box(80, 10, 200, 52, ORANGE) + T(180, 41, L['secret'], 15, TEXT, 700)
    s += arrow(180, 66, 180, 96) + box(110, 100, 140, 38, LINE, DEEP, 19) + T(180, 124, 'HKDF-SHA-512', 13, MUTED, 600)
    s += '<path d="M150 142 C 120 165, 95 170, 90 186" fill="none" stroke="%s" stroke-width="2.5" marker-end="url(#ah-%s)"/>' % (MUTED, MUTED[1:])
    s += '<path d="M210 142 C 240 165, 265 170, 270 186" fill="none" stroke="%s" stroke-width="2.5" marker-end="url(#ah-%s)"/>' % (ORANGE, ORANGE[1:])
    s += box(10, 192, 160, 110) + T(90, 222, L['identifier'], 14, TEXT, 700, 16) + T(90, 270, L['namesLocker'], 12, MUTED, 400, 18)
    s += box(190, 192, 160, 110, ORANGE) + T(270, 222, L['fileKey'], 14, ORANGE, 700, 16) + T(270, 270, L['encryptsStays'], 12, MUTED, 400, 18)
    return 360, 312, s

def plk3(L):
    s = defs(); y = 10
    rows = [(L['header'], '24 B', LINE), (L['metadata'], '4096 B', LINE), (L['record'] + ' 1', '1 MiB', '#3ECC78'), (L['record'] + ' 2', '1 MiB', '#3ECC78'), ('…', '', LINE), (L['record'] + ' n', '1 MiB', '#3ECC78')]
    for name, size, c in rows:
        h = 46 if name != '…' else 22
        if name == '…': s += T(150, y + 15, '…', 16, MUTED)
        else:
            s += box(10, y, 280, h, c, PANEL, 10) + T(24, y + 20, name, 13, TEXT, 600, 34, 'start') + T(24, y + 37, size, 11, MUTED, 400, 34, 'start')
            if c == '#3ECC78': s += '<rect x="298" y="%g" width="52" height="%g" rx="8" fill="%s" stroke="%s" stroke-width="2"/>' % (y, h, DEEP, ORANGE) + T(324, y + 28, L['tag'], 11, ORANGE, 700, 8)
        y += h + 8
    s += T(180, y + 24, L['plkNote'], 12, MUTED, 400, 46)
    return 360, y + 52, s

def passmodes(L):
    s = defs()
    for i, (title, linkkey, color) in enumerate([(L['linkAndPass'], True, ORANGE), (L['passOnly'], False, MUTED)]):
        x = 10 + i * 175
        s += box(x, 10, 165, 230, color) + T(x + 82, 42, title, 14, TEXT, 700, 16)
        s += box(x + 15, 72, 135, 40, LINE, DEEP, 20) + T(x + 82, 97, L['linkWithKey'] if linkkey else L['linkNoKey'], 12, ORANGE if linkkey else MUTED, 700, 18)
        s += T(x + 82, 132, '+', 18, TEXT, 700)
        s += box(x + 15, 146, 135, 40, LINE, DEEP, 20) + T(x + 82, 171, L['passphrase'], 12, TEXT, 700, 18)
        s += T(x + 82, 214, L['bothNeeded'] if linkkey else L['passAlone'], 11, MUTED, 400, 22)
    return 360, 250, s

def nearby(L):
    s = defs() + box(110, 10, 140, 54, LINE, DEEP) + T(180, 32, L['server'], 13, TEXT, 700, 16) + T(180, 52, L['introOnly'], 11, MUTED, 400, 20)
    for x in (20, 250):
        s += '<rect x="%g" y="100" width="90" height="150" rx="16" fill="%s" stroke="%s" stroke-width="2"/>' % (x, PANEL, ORANGE)
        s += '<rect x="%g" y="112" width="70" height="104" rx="6" fill="%s"/>' % (x + 10, DEEP)
        s += T(x + 45, 165, '🦊 🌵', 16) + T(x + 45, 190, '🚲 🎈', 16)
    s += '<path d="M70 98 L 140 66 M290 98 L 220 66" stroke="%s" stroke-width="2" stroke-dasharray="4 5" fill="none"/>' % MUTED
    s += arrow(116, 230, 244, 230, '#3ECC78', '', 3) + arrow(244, 230, 116, 230, '#3ECC78', '', 3)
    s += T(180, 214, L['direct'], 12, '#3ECC78', 700, 16)
    s += T(65, 270, L['sending'], 12, TEXT, 600, 14) + T(295, 270, L['receiving'], 12, TEXT, 600, 14)
    s += T(180, 310, L['sameEmoji'], 12, MUTED, 400, 44)
    return 360, 334, s

DIAGRAMS = {'parts': parts, 'lifecycle': lifecycle, 'link': link, 'derive': derive, 'plk3': plk3, 'passmodes': passmodes, 'nearby': nearby}

RED = '#FF8A80'; GREEN = '#3ECC78'

def endtoend(L):
    s = defs() + box(10, 10, 340, 132, ORANGE) + T(180, 36, L['e2eDevice'], 15, TEXT, 700, 30)
    s += T(180, 66, L['e2eSecret'], 12, MUTED, 400, 46) + T(180, 98, L['e2eEncrypt'], 12, TEXT, 400, 46) + T(180, 126, L['e2eOnlyEnc'], 12, GREEN, 700, 46)
    s += arrow(180, 146, 180, 174, GREEN) + T(192, 164, L['e2eUp'], 11, GREEN, 700, 14, 'start')
    s += box(10, 178, 340, 112) + T(180, 204, L['e2eServer'], 15, TEXT, 700, 30)
    s += T(180, 234, L['e2eStores'], 12, MUTED, 400, 46) + T(180, 270, L['e2eNever'], 12, RED, 400, 46)
    s += arrow(180, 294, 180, 322, GREEN) + T(192, 312, L['e2eDown'], 11, GREEN, 700, 14, 'start')
    s += box(10, 326, 340, 104, ORANGE) + T(180, 352, L['e2eRecipient'], 15, TEXT, 700, 30)
    s += T(180, 382, L['e2eDecrypt'], 12, MUTED, 400, 46) + T(180, 414, L['e2eOnlyThere'], 12, TEXT, 400, 46)
    s += T(180, 458, L['e2eLink'], 12, ORANGE, 700, 46) + T(180, 496, L['e2eDeleted'], 11, MUTED, 400, 50)
    return 360, 516, s

def keeps(L):
    s = defs() + box(10, 10, 340, 196, GREEN) + T(24, 36, L['kKept'], 13, GREEN, 700, 40, 'start')
    for i, k in enumerate(['kLocker', 'kCounts', 'kFingerprints', 'kRate']): s += T(24, 70 + i * 38, L[k], 12, TEXT, 400, 50, 'start')
    s += box(10, 218, 340, 210, RED) + T(24, 244, L['kNever'], 13, RED, 700, 40, 'start')
    for i, k in enumerate(['kNames', 'kKeys', 'kIP', 'kLogs', 'kWho']):
        y = 278 + i * 34; s += T(30, y, '✕', 13, RED, 700, 4) + T(46, y, L[k], 12, TEXT, 400, 46, 'start')
    s += T(180, 454, L['kMotto'], 13, TEXT, 700, 40) + T(180, 482, L['kInfra'], 11, MUTED, 400, 52)
    return 360, 502, s

def access(L):
    s = defs() + box(10, 10, 340, 46, ORANGE, DEEP, 23) + T(180, 38, L['aYou'], 14, TEXT, 700, 40)
    for i, (k, sub, c) in enumerate([('aCode', 'aCodeSub', ORANGE), ('aPhrase', 'aPhraseSub', LINE), ('aRevoke', 'aRevokeSub', RED)]):
        y = 68 + i * 92
        s += box(10, y, 340, 82, c) + T(180, y + 26, L[k], 14, TEXT, 700, 40) + T(180, y + 56, L[sub], 12, MUTED, 400, 48)
    s += box(10, 348, 340, 92, LINE, DEEP) + T(180, 372, L['aServer'], 13, TEXT, 700, 40) + T(180, 410, L['aServerSub'], 11, MUTED, 400, 54)
    s += T(180, 472, L['aNotFile'], 12, ORANGE, 700, 48)
    return 360, 500, s

def local(L):
    s = defs()
    for x, who, does in ((10, 'lSender', 'lShows'), (220, 'lReceiver', 'lReads')):
        s += box(x, 12, 130, 150, ORANGE) + T(x + 65, 42, L[who], 13, TEXT, 700, 16) + T(x + 65, 96, L[does], 11, MUTED, 400, 18)
    s += arrow(146, 120, 214, 120, GREEN, '', 3) + arrow(214, 120, 146, 120, GREEN, '', 3) + T(180, 104, L['lDirect'], 11, GREEN, 700, 10)
    s += T(180, 196, '🦊 🌵 🚲 🎈 🐢 🍋 🎻 🪐', 16) + T(180, 226, L['lCompare'], 12, TEXT, 400, 46)
    s += box(40, 252, 280, 52, RED, DEEP, 12, '6 5') + T(180, 283, L['lNoRelay'], 12, RED, 700, 40)
    s += T(180, 334, L['lNotPath'], 12, MUTED, 400, 46)
    return 360, 354, s

def ppflow(L):
    s = defs() + box(10, 10, 340, 66, ORANGE) + T(180, 34, L['pDevice'], 14, TEXT, 700, 40) + T(180, 58, L['pDeviceSub'], 11, MUTED, 400, 52)
    s += arrow(110, 80, 92, 112, ORANGE) + T(30, 98, L['pBlind'], 10, ORANGE, 700, 12, 'start')
    s += arrow(250, 80, 268, 112, GREEN) + T(274, 98, L['pTokenLbl'], 10, GREEN, 700, 14, 'start')
    for x, who, does, sees in ((10, 'pIssuer', 'pIssuerDoes', 'pIssuerSees'), (185, 'pOrigin', 'pOriginDoes', 'pOriginSees')):
        s += box(x, 116, 165, 162) + T(x + 82, 142, L[who], 13, TEXT, 700, 18) + T(x + 82, 186, L[does], 11, MUTED, 400, 22) + T(x + 82, 246, L[sees], 11, GREEN, 700, 22)
    return 360, 290, s

def services(L):
    # Where access is required: the issuer and the upload service are separate services; the
    # market-data service is a third, optional one that only fetches public prices.
    s = defs() + box(10, 10, 340, 56, ORANGE) + T(180, 33, L['browser'], 14, TEXT, 700, 40) + T(180, 54, L['encDec'], 11, MUTED, 400, 52)
    s += arrow(24, 70, 24, 128, ORANGE) + T(96, 86, L['svAccess'], 10, ORANGE, 700, 24)
    s += arrow(336, 70, 336, 128, GREEN) + T(264, 86, L['svToken'], 10, GREEN, 700, 24)
    for x, who, does, sees in ((10, 'pIssuer', 'pIssuerDoes', 'pIssuerSees'), (185, 'svUpload', 'pOriginDoes', 'pOriginSees')):
        s += box(x, 132, 165, 166) + T(x + 82, 158, L[who], 13, TEXT, 700, 18) + T(x + 82, 202, L[does], 11, MUTED, 400, 22) + T(x + 82, 264, L[sees], 11, GREEN, 700, 22)
    s += box(10, 328, 340, 92, LINE, DEEP, 12) + T(180, 352, L['svMarket'], 13, TEXT, 700, 40) + T(180, 378, L['svMarketDoes'], 11, MUTED, 400, 52) + T(180, 406, L['svMarketNever'], 11, GREEN, 700, 52)
    s += arrow(267, 324, 267, 304, MUTED) + T(256, 318, L['svPrices'], 10, MUTED, 700, 22, 'end')
    s += arrow(180, 424, 180, 446, MUTED) + T(192, 440, 'CoinGecko API', 10, MUTED, 700, 14, 'start')
    s += T(180, 474, L['svNote'], 11, ORANGE, 700, 52)
    return 360, 500, s

DIAGRAMS.update({'endtoend': endtoend, 'keeps': keeps, 'access': access, 'local': local, 'ppflow': ppflow, 'services': services})

def render(name, L, rtl=False):
    w, h, body = DIAGRAMS[name](L)
    did = 'dg-' + name
    # The drawing's layout is always left to right (Arabic and Hebrew labels still read right
    # to left inside each label); the description is in the page's language and direction.
    return ('<figure class="diagram"><svg viewBox="0 0 %d %d" role="img" aria-labelledby="%s" xmlns="http://www.w3.org/2000/svg" direction="ltr" style="direction:ltr">'
            '<title id="%s"%s>%s</title>%s</svg></figure>') % (w, h, did, did, ' dir="rtl"' if rtl else '', html.escape(L['title-' + name]), body)
