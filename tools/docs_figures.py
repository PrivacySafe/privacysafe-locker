#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Draws the documentation's security figures as SVG, in the PrivacySafe deck style (charcoal
rounded panels, hairline borders, orange accents, green for protected, spaced-capital labels).
Every statement is taken from the code and docs/DATA_INVENTORY.md; update both together.
Run: python3 tools/docs_figures.py  (writes docs-site/assets/img/fig-*.svg)"""
import os
from xml.sax.saxutils import escape as x
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs-site', 'assets', 'img')
BG, PANEL, LINE, TEXT, MUTED, ORANGE, GREEN, BLUE = '#1A1916', '#24231F', '#3A3833', '#F5F2EA', '#B8B5AA', '#FB521F', '#45DA64', '#5AA9E6'
FONT = "Inter, 'Helvetica Neue', Arial, sans-serif"
def spaced(t): return ' '.join(t.upper())
def svg(w, h, title, body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" role="img" aria-labelledby="t">'
            '<title id="t">%s</title><rect width="100%%" height="100%%" rx="24" fill="%s"/>%s</svg>\n') % (w, h, x(title), BG, body)
def text(xp, y, s, size=15, fill=TEXT, weight=400, anchor='start', spacing=0):
    return '<text xml:space="preserve" x="%d" y="%d" font-family="%s" font-size="%d" font-weight="%d" fill="%s" text-anchor="%s" letter-spacing="%s">%s</text>' % (xp, y, FONT, size, weight, fill, anchor, spacing, x(s))
def panel(xp, y, w, h, stroke=LINE, fill=PANEL): return '<rect x="%d" y="%d" width="%d" height="%d" rx="18" fill="%s" stroke="%s"/>' % (xp, y, w, h, fill, stroke)
def dot(xp, y, c): return '<circle cx="%d" cy="%d" r="6" fill="%s"/>' % (xp, y, c)
def eyebrow(xp, y, s, c=ORANGE): return text(xp, y, spaced(s) + ' _', 14, c, 700, spacing=1)

def layers():
    rows = [
        ('Link key', '256 random bits from the browser\'s secure generator; travels only after # in the link, never to the server', GREEN),
        ('File encryption', 'HKDF-SHA-512 derives per-chunk keys; AES-256-GCM seals every chunk; tampering is detected', GREEN),
        ('Hidden size and name', 'File name and type are encrypted inside; stored size is padded so it does not reveal content length', GREEN),
        ('Passphrase', 'Optional second secret, stretched with memory-hard scrypt (128 MB) on the device', GREEN),
        ('Identifiers', 'Random 128-bit locators in day namespaces keyed with HMAC-SHA-256; no permanent history', BLUE),
        ('Access', 'Words or Emojis are checked on the server against encrypted check data; access never opens files', BLUE),
        ('Server records', 'Shop replay records sealed (AES-256-GCM), expire after 60 days; rate counters keyed, in memory', BLUE),
        ('Nearby (beta)', 'Pairing by camera codes; each direction has its own AES-256-GCM key over WebRTC; no signaling server', ORANGE),
        ('Camera Codes', 'Encrypted frames screen to camera; enhanced mode adds a separate 256-bit key QR', ORANGE),
        ('Transport', 'HTTPS, TLS 1.3 only, with hybrid ML-KEM key exchange (P-384 first) where supported; Tor optional', ORANGE),
    ]
    w, top, rh = 1200, 120, 66; h = top + rh * len(rows) + 60; b = eyebrow(48, 56, 'security layers')
    b += text(48, 92, 'Every place Locker uses encryption, keyed hashing or randomness', 26, TEXT, 700)
    for i, (name, desc, c) in enumerate(rows):
        y = top + i * rh
        b += panel(48, y, w - 96, rh - 12) + dot(78, y + (rh - 12) // 2, c)
        b += text(100, y + 34, name, 17, TEXT, 700) + text(330, y + 34, desc, 14.5, MUTED)
    b += dot(60, h - 30, GREEN) + text(74, h - 25, 'Your files', 13, MUTED) + dot(200, h - 30, BLUE) + text(214, h - 25, 'The server\'s records', 13, MUTED) + dot(400, h - 30, ORANGE) + text(414, h - 25, 'Transfers and transport', 13, MUTED)
    return svg(w, h, 'Security layers: every place Locker uses encryption, keyed hashing or randomness', b)

def quantum():
    w, h = 1200, 640; b = eyebrow(48, 56, 'quantum resistance')
    b += text(48, 96, 'Locker\'s file keys never depend on public-key cryptography', 26, TEXT, 700)
    cols = [
        ('Grover\'s algorithm', 'Speeds up guessing symmetric keys', ['Halves the effective strength of a key', '256-bit AES keeps about 128 bits', 'Still far beyond any practical attack'], GREEN, 'Locker files: protected'),
        ('Shor\'s algorithm', 'Breaks RSA and elliptic-curve exchange', ['Locker never sends file keys this way', 'The key travels in the link, after #', 'Nothing to break in stored Lockers'], GREEN, 'Locker files: not exposed'),
        ('Recorded traffic', '"Harvest now, decrypt later"', ['HTTPS: hybrid ML-KEM, P-384 first', 'where supported; certificates not yet PQ', 'The file stays AES-encrypted inside'], ORANGE, 'Transport: hardened, qualified'),
    ]
    cw = (w - 96 - 48) // 3
    for i, (head, sub, pts, c, verdict) in enumerate(cols):
        xp = 48 + i * (cw + 24); y = 136
        b += panel(xp, y, cw, 400) + text(xp + 28, y + 52, head, 21, TEXT, 700) + text(xp + 28, y + 80, sub, 14.5, MUTED)
        for k, pt in enumerate(pts): b += dot(xp + 36, y + 136 + k * 56, c) + text(xp + 54, y + 141 + k * 56, pt, 14.5, TEXT)
        b += '<rect x="%d" y="%d" width="%d" height="48" rx="24" fill="none" stroke="%s"/>' % (xp + 28, y + 318, cw - 56, c) + text(xp + cw // 2, y + 348, verdict, 15, c, 700, 'middle')
    b += text(48, h - 52, 'Passphrases are the exception that depends on you: a short passphrase can be guessed offline, quantum computer or not.', 14.5, MUTED)
    b += text(48, h - 28, 'Use the link plus passphrase, or a longer generated phrase, for sensitive files.', 14.5, MUTED)
    return svg(w, h, 'Quantum resistance: what Grover and Shor attacks mean for Locker', b)

def keeps():
    w, h = 1200, 700; b = eyebrow(48, 56, 'what the server keeps')
    b += text(48, 96, 'Not collected beats encrypted: most things never reach the server', 26, TEXT, 700)
    never = ['File names and contents', 'File keys and passphrases', 'IP addresses (not stored)', 'Browser details (not stored)', 'Names, emails, phone numbers', 'Accounts or profiles', 'Upload or download history', 'Which access made which Locker']
    b += panel(48, 130, 520, 500, GREEN) + text(80, 176, 'NEVER RECEIVED OR NEVER KEPT', 15, GREEN, 700, spacing=1)
    for i, s in enumerate(never): b += text(80, 226 + i * 48, '\u2715', 18, GREEN, 700) + text(112, 226 + i * 48, s, 17, TEXT)
    kept = [('Encrypted Locker', 'until it expires (14 days at most) or its last open', 0.62),
            ('Expiry and open count', 'with the Locker, nothing after', 0.62),
            ('Anti-reuse marker', 'until the upload day closes', 0.10),
            ('Rate counters', 'in memory, keyed, about an hour', 0.05),
            ('Shop replay record', 'sealed, removed after 60 days', 1.0),
            ('Request logs', 'none: the server prints nothing about requests', 0.0)]
    b += panel(600, 130, 552, 500) + text(632, 176, 'KEPT, AND FOR HOW LONG', 15, ORANGE, 700, spacing=1)
    for i, (name, when, frac) in enumerate(kept):
        y = 214 + i * 68
        b += text(632, y, name, 16.5, TEXT, 700) + text(632, y + 22, when, 13.5, MUTED)
        b += '<rect x="900" y="%d" width="220" height="10" rx="5" fill="%s"/>' % (y - 12, LINE)
        if frac: b += '<rect x="900" y="%d" width="%d" height="10" rx="5" fill="%s"/>' % (y - 12, max(10, int(220 * frac)), ORANGE)
    b += text(48, h - 34, 'Infrastructure is separate: hosting providers, backups, DNS and network observers are outside the application. See Data inventory.', 14, MUTED)
    return svg(w, h, 'What the Locker server never receives, and what it keeps and for how long', b)


def stego():
    w, h = 1200, 640; b = eyebrow(48, 56, 'hide or reveal')
    b += text(48, 94, 'Encrypted first, then hidden: the carrier holds only random-looking bytes', 24, TEXT, 700)
    steps = [('1', 'Your message', ['A memo, link or secret', 'up to 16 KB in a photo,', '465 bytes in text']),
             ('2', 'Encrypt (PSS1)', ['AES-256-GCM with', 'HKDF-SHA-512 keys from', 'scrypt or a random key']),
             ('3', 'Payload', ['salt, nonce, ciphertext, tag', 'no header, no length', 'eight fixed sizes']),
             ('4', 'Hide', ['PNG: one-level changes,', 'spread over the photo', 'text: invisible characters']),
             ('5', 'Verify and save', ['read back and decrypted', 'before saving; saved', 'only when you choose'])]
    bw, gap, y0 = 204, 20, 130
    for i, (n, t, lines) in enumerate(steps):
        x0 = 48 + i * (bw + gap)
        b += panel(x0, y0, bw, 176) + text(x0 + 18, y0 + 34, n, 20, ORANGE, 700) + text(x0 + 46, y0 + 34, t, 16, TEXT, 700)
        for k, ln in enumerate(lines): b += text(x0 + 18, y0 + 76 + k * 26, ln, 14, MUTED)
        if i < 4: b += text(x0 + bw + 3, y0 + 96, '\u203a', 22, ORANGE, 700)
    y1 = 336
    def items(x0, color, entries):
        out, y = '', y1 + 80
        for lines in entries:
            out += dot(x0 + 32, y - 5, color)
            for ln in lines: out += text(x0 + 50, y, ln, 14.5, TEXT); y += 24
            y += 10
        return out
    b += panel(48, y1, 540, 210, GREEN) + text(72, y1 + 38, 'What protects it', 18, GREEN, 700)
    b += items(48, GREEN, [['The encryption: without the passphrase or key,', 'the hidden bytes look like random noise'], ['Any change makes revealing fail;', 'altered text is never released'], ['An enhanced-security key travels separately']])
    b += panel(612, y1, 540, 210, ORANGE) + text(636, y1 + 38, 'What hiding does not do', 18, ORANGE, 700)
    b += items(612, ORANGE, [['Hide its presence from statistical analysis'], ['Survive JPEG conversion, resizing, editing,', 'social networks or messaging apps'], ['Make a short passphrase strong: four words', 'can be guessed offline by whoever finds it']])
    b += text(48, h - 40, 'Everything happens on the device: no photo, message, passphrase, key or result is sent anywhere.', 14, MUTED)
    return svg(w, h, 'Hide or reveal: how a message is hidden', b)


# Text versions of the figures (WCAG 1.1.1), written as sentences and kept next to the drawings so
# both change together. The documentation builder refuses to place a figure without one.
DESCRIPTIONS = {
    'fig-security-layers': [
        'Security layers: every place Locker uses encryption, keyed hashing or randomness.',
        'Your files. Link key: 256 random bits from the browser\'s secure generator, carried only after # in the link and never sent to the server.',
        'Your files. File encryption: HKDF-SHA-512 derives a key for each chunk and AES-256-GCM seals every chunk, so tampering is detected.',
        'Your files. Hidden size and name: the file name and type are encrypted inside, and the stored size is padded so it does not reveal the content length.',
        'Your files. Passphrase: an optional second secret, stretched on the device with memory-hard scrypt (128 MB).',
        'The server\'s records. Identifiers: random 128-bit locators in day namespaces, keyed with HMAC-SHA-256; no permanent history.',
        'The server\'s records. Access: Access Words or Emojis are checked on the server against encrypted check data; access never opens files.',
        'The server\'s records. Shop replay records are sealed with AES-256-GCM and expire after 60 days; rate counters are keyed and kept in memory.',
        'Transfers and transport. Nearby (beta): pairing by camera codes; each direction has its own AES-256-GCM key over WebRTC, with no signaling server.',
        'Transfers and transport. Camera Codes: encrypted frames from screen to camera; enhanced mode adds a separate 256-bit key QR.',
        'Transfers and transport. HTTPS (TLS 1.3 only) with hybrid ML-KEM key exchange, the P-384 hybrid first, where the server\'s OpenSSL supports it; a Tor onion address is optional.',
    ],
    'fig-quantum': [
        'Quantum resistance: Locker\'s file keys never depend on public-key cryptography.',
        'Grover\'s algorithm speeds up guessing symmetric keys and halves a key\'s effective strength: 256-bit AES keeps about 128 bits, still far beyond any practical attack. Verdict: Locker files are protected.',
        'Shor\'s algorithm breaks RSA and elliptic-curve key exchange. Locker never sends file keys that way: the key travels in the link, after #, so there is nothing to break in stored Lockers. Verdict: Locker files are not exposed.',
        'Recorded traffic ("harvest now, decrypt later"): HTTPS uses hybrid ML-KEM key exchange (the P-384 hybrid first) where supported, though certificates are not yet post-quantum, and the file stays AES-encrypted inside anyway. Verdict: transport hardened, with that qualification.',
        'Passphrases are the exception that depends on you: a short passphrase can be guessed offline, quantum computer or not. For sensitive files, use the link plus a passphrase, or a longer generated phrase.',
    ],
    'fig-server-keeps': [
        'What the server keeps. Not collected beats encrypted: most things never reach the server.',
        'Never received or never kept: file names and contents; file keys and passphrases; IP addresses and browser details (not stored); names, emails and phone numbers; accounts or profiles; upload or download history; which access made which Locker.',
        'Kept, and for how long: the encrypted Locker until it expires (14 days at most) or its last open; its expiry and open count, removed with it; an anti-reuse marker until the upload day closes; rate counters in memory, keyed, for about an hour; shop replay records, sealed and removed after 60 days.',
        'Request logs: none. The server prints nothing about requests.',
        'Infrastructure is separate: hosting providers, backups, DNS and network observers are outside the application. See the data inventory.',
    ],
    'fig-stego': [
        'Hide or reveal: encrypted first, then hidden, so the photo or text carries only random-looking bytes.',
        'Step 1, your message: a memo, link or secret, up to 16 KB in a photo or 465 bytes in text.',
        'Step 2, encrypt (PSS1): AES-256-GCM, with keys derived by HKDF-SHA-512 from scrypt (for a passphrase) or from a random 256-bit key.',
        'Step 3, payload: salt, nonce, ciphertext and tag, with no header and no length field, padded to one of eight fixed sizes.',
        'Step 4, hide: in a PNG photo as one-level changes spread over the image, or in text as invisible characters.',
        'Step 5, verify and save: the result is read back and decrypted before saving, and saved only when you choose.',
        'What protects it: the encryption. Without the passphrase or key the hidden bytes look like random noise; any change makes revealing fail and altered text is never released; an enhanced-security key travels separately.',
        'What hiding does not do: hide its presence from statistical analysis; survive JPEG conversion, resizing, editing, social networks or messaging apps; or make a short passphrase strong, since four words can be guessed offline by whoever finds the data.',
        'Everything happens on the device: no photo, message, passphrase, key or result is sent anywhere.',
    ],
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (('fig-security-layers.svg', layers), ('fig-quantum.svg', quantum), ('fig-server-keeps.svg', keeps), ('fig-stego.svg', stego)):
        open(os.path.join(OUT, name), 'w', encoding='utf-8').write(fn()); print('wrote', name)
