# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Builds the payment icons: a disc in each project's color with an original
typographic mark (the currency's symbol or ticker, drawn from Inter Bold, SIL OFL 1.1).
They are not the projects' official logos; an operator may swap in official marks
under each project's brand terms. Output: src/icons.mjs (used by the app and QR codes),
../img/pay/*.svg (one file each, for review and the extension) and ../img/pay/INVENTORY.md.

Run: python3 -I make-icons.py /path/to/Inter-Bold.otf
"""
import os, sys, json, hashlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

FONT = TTFont(sys.argv[1] if len(sys.argv) > 1 else '/usr/share/fonts/opentype/inter/Inter-Bold.otf')
GS, CMAP = FONT.getGlyphSet(), FONT.getBestCmap()
HERE = os.path.dirname(os.path.abspath(__file__))

def text_path(text, cx, cy, h, max_w, tracking=0.04):
    """Outline of `text`, centered on (cx, cy), cap height scaled to h, at most max_w wide."""
    names = [CMAP[ord(ch)] for ch in text]
    xs, x = [], 0
    upm = FONT['head'].unitsPerEm
    for n in names:
        xs.append(x); x += GS[n].width + tracking * upm
    x -= tracking * upm
    bp = BoundsPen(GS)
    for n, ox in zip(names, xs):
        GS[n].draw(TransformPen(bp, (1, 0, 0, 1, ox, 0)))
    x0, y0, x1, y1 = bp.bounds
    s = min(h / (y1 - y0), max_w / (x1 - x0))
    tx, ty = cx - s * (x0 + x1) / 2, cy + s * (y0 + y1) / 2
    sp = SVGPathPen(GS, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
    for n, ox in zip(names, xs):
        GS[n].draw(TransformPen(sp, (s, 0, 0, -s, tx + s * ox, ty)))
    return sp.getCommands()

GRAD = ('<linearGradient id="g" x1="0" y1="32" x2="32" y2="0" gradientUnits="userSpaceOnUse">'
        '<stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient>')
GRAD_B = GRAD.replace('id="g"', 'id="gb"').replace('x1="0" y1="32" x2="32" y2="0"', 'x1="20" y1="32" x2="32" y2="20"')

def sol_mark(cx, cy, r, fill):
    # The SOL currency sign: a ring with a center dot.
    return ('<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="%s"/><circle cx="%s" cy="%s" r="%s" fill="%s"/>'
            % (cx, cy, r, fill, round(r * 0.42, 2), cx, cy, round(r * 0.42, 2), fill))

def badge(chain):
    # A small chain marker at the bottom right, on a white ring.
    if chain == 'eth':
        return ('<circle cx="26" cy="26" r="6.5" fill="#627EEA" stroke="#fff" stroke-width="1.5"/>'
                '<path fill="#fff" d="%s"/>' % text_path('Ξ', 26, 26, 6, 7))
    return (GRAD_B + '<circle cx="26" cy="26" r="6.5" fill="url(#gb)" stroke="#fff" stroke-width="1.5"/>' + sol_mark(26, 26, 2.6, '#fff'))

def disc(color, inner, chain=None, ring=None):
    bg = '<circle cx="16" cy="16" r="16" fill="%s"/>' % color if not ring else \
         '<circle cx="16" cy="16" r="14.75" fill="#fff" stroke="%s" stroke-width="2.5"/>' % ring
    return bg + inner + (badge(chain) if chain else '')

def glyph(text, fill='#fff', h=15, w=18, cx=16, cy=16):
    return '<path fill="%s" d="%s"/>' % (fill, text_path(text, cx, cy, h, w))

BOLT = '<path fill="#FFD43B" d="M17.6 5.5 9.6 17.4h5.6l-1.6 9.1 8.8-12.6h-5.8z"/>'
DOTS = ''.join('<circle cx="%s" cy="16" r="2.3" fill="#fff"/>' % x for x in (9.5, 16, 22.5))

ICONS = {
    'btc':       ('Bitcoin', '#F7931A', disc('#F7931A', glyph('₿', h=17))),
    'lightning': ('Lightning', '#792EE5', disc('#792EE5', BOLT)),
    'bch':       ('Bitcoin Cash', '#0AC18E', disc('#0AC18E', glyph('₿', h=17))),
    'xmr':       ('Monero', '#FF6600', disc('#FF6600', glyph('ɱ', h=13.5, w=17))),
    'zec':       ('Zcash shielded', '#F4B728', disc('#F4B728', glyph('Z', '#231F20', h=15))),
    'zec-t':     ('Zcash transparent', '#F4B728', disc(None, glyph('Z', '#231F20', h=14), ring='#F4B728')),
    'ltc':       ('Litecoin', '#345D9D', disc('#345D9D', glyph('Ł', h=15))),
    'doge':      ('Dogecoin', '#C2A633', disc('#C2A633', glyph('Ð', h=15))),
    'eth':       ('Ethereum', '#627EEA', disc('#627EEA', glyph('Ξ', h=14))),
    'sol':       ('Solana', '#9945FF to #14F195', GRAD + disc('url(#g)', sol_mark(16, 16, 6.2, '#fff'))),
    'ada':       ('Cardano', '#0033AD', disc('#0033AD', glyph('₳', h=16))),
    'xrp':       ('XRP', '#23292F', disc('#23292F', glyph('X', h=13))),
    'usdc-eth':  ('USDC on Ethereum', '#2775CA', disc('#2775CA', glyph('$', h=17), 'eth')),
    'usdc-sol':  ('USDC on Solana', '#2775CA', disc('#2775CA', glyph('$', h=17), 'sol')),
    'usdt-eth':  ('USDT on Ethereum', '#26A17B', disc('#26A17B', glyph('₮', h=15), 'eth')),
    'usdt-sol':  ('USDT on Solana', '#26A17B', disc('#26A17B', glyph('₮', h=15), 'sol')),
    'audd-sol':  ('AUDD on Solana', '#00843D', disc('#00843D', glyph('A$', h=12, w=19), 'sol')),
    'cia-sol':   ('CIA on Solana', '#1B2A41', disc('#1B2A41', glyph('CIA', h=9.5, w=20), 'sol')),
    'spl':       ('Other Solana token', '#9945FF to #14F195', GRAD + disc(None, glyph('SPL', '#1F2937', h=8.5, w=17), ring='url(#g)')),
    'x402':      ('x402 payment request', '#111827', disc('#111827', glyph('402', h=9.5, w=19))),
    'other':     ('Other payment method', '#6B7280', disc('#6B7280', DOTS)),
}

def svg(body, title):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="%s">%s</svg>'
            % (title, body))

out_dir = os.path.join(HERE, '..', 'img', 'pay')
os.makedirs(out_dir, exist_ok=True)
data, rows = {}, []
for k, (title, color, body) in ICONS.items():
    s = svg(body, title)
    assert '<script' not in s and 'href="http' not in s and 'xlink' not in s and 'on' + 'load' not in s
    data[k] = s
    with open(os.path.join(out_dir, k + '.svg'), 'w') as f:
        f.write(s + '\n')
    rows.append('| `%s.svg` | %s | %s | %s |' % (k, title, color, hashlib.sha256(s.encode()).hexdigest()[:16]))

with open(os.path.join(HERE, 'src', 'icons.mjs'), 'w') as f:
    f.write('// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC\n// SPDX-License-Identifier: AGPL-3.0-or-later\n'
            '// Generated by make-icons.py. Do not edit by hand.\n'
            '// Original marks in each project\'s color (glyph outlines from Inter Bold, SIL OFL 1.1).\n'
            'export const ICONS = ' + json.dumps(data, ensure_ascii=False, indent=0) + ';\n')

with open(os.path.join(out_dir, 'INVENTORY.md'), 'w') as f:
    f.write('<!--\nSPDX-FileCopyrightText: 2026 Ivy Cyber LLC\nSPDX-License-Identifier: CC-BY-SA-4.0\n-->\n\n'
            '# Payment icons\n\nGenerated by `client/payments/make-icons.py` from Inter Bold (SIL Open Font License 1.1). '
            'Each is a disc in the project\'s color with an original typographic mark: the currency sign or ticker. '
            'None is an official logo. Tokens carry a small chain marker (Ethereum or Solana). '
            'The files contain only paths, circles and gradients: no scripts, links, fonts or remote references.\n\n'
            '| File | For | Color | SHA-256 (first 16) |\n|---|---|---|---|\n' + '\n'.join(rows) + '\n')
print(len(data), 'icons')
