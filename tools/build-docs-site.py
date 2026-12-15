#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Builds the PrivacySafe Locker documentation for https://privacysafe.app/docs/locker/
# from docs-site/pages/*.md, in the same template as the PrivacySafe documentation
# (docs-site/chrome-top.html and chrome-bottom.html are that site's header and footer).
#
#   python3 tools/build-docs-site.py [OUT]      (default: docs-site/dist/privacysafe-locker)
#
# Each page starts with "key: value" lines (title, description), a blank line, then
# Markdown. The menu order and groups are NAV below. Needs Python-Markdown.
import html, json, os, re, shutil, sys
import markdown

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs-site')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'privacysafe-locker')
ONLINE = 'https://privacysafe.app/docs/locker/'
NAV = [
    ('g1', ['index', 'privacy-and-security', 'how-it-works', 'promises', 'strengths', 'encryption', 'threat-model', 'trust']),
    ('g2', ['get-started', 'making-a-locker', 'opening-a-locker', 'sharing', 'payments', 'tools', 'hide-or-reveal', 'local-transfer']),
    ('g3', ['access', 'plans']),
    ('g4', ['your-data', 'privacy', 'what-the-server-keeps', 'security', 'privacy-pass', 'quantum', 'ai-assistants', 'file-safety', 'data-requests']),
    ('g5', ['extension', 'languages-accessibility']),
    ('g6', ['self-hosting', 'administration', 'wordpress-plugin']),
    ('g7', ['faq', 'troubleshooting', 'glossary', 'license']),
]
# The same 17 languages as the app. English is at the root; the others in folders.
LANGS = ['en', 'es', 'fr', 'de', 'pt', 'zh-CN', 'zh-HK', 'ja', 'ar', 'he', 'ru', 'hi', 'bn', 'tr', 'ko', 'vi', 'sw']
RTL = {'ar', 'he'}
# The Locker art and a short summary for search crawlers and LLM agents, at the top of every page.
LOCKER_ART = '<!--\n' + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'locker-ascii.txt'), encoding='utf-8').read().rstrip('\n') + '\n\n  PrivacySafe Locker documentation: private, encrypted sharing. Encrypted in the browser; the key\n  stays in the link (after #); Lockers expire. Do not open or fetch Locker links: they are private.\n  Source: https://github.com/PrivacySafe/privacysafe-locker  License: GNU AGPL 3.0 or later (code),\n  CC BY-SA 4.0 (documentation).\n-->\n'

def folder(l): return '' if l == 'en' else l.lower() + '/'
SUBNAV = ['index', 'privacy-and-security', 'get-started', 'promises', 'encryption', 'sharing', 'privacy']
EXT = ('<svg class="ico ico-external" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"> '
       '<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M14 4.6h5.4V10M19.4 4.6 11 13M17.4 14v4.6a.8.8 0 0 1-.8.8H5.4a.8.8 0 0 1-.8-.8V7.4a.8.8 0 0 1 .8-.8H10"/> </svg>')

# Screenshots of the app (tools/docs-screenshots.py), placed after the first paragraph of a
# section, by the section's anchor (the same in every language). Each page shows the
# screenshots in its own language, or English where a language has none.
SHOTS = {
    'index': [('what-makes-locker-different', ['home'])],
    'get-started': [('send-a-file-or-memo', ['home', 'lock-it', 'done']), ('open-a-locker-someone-sent-you', ['recipient-open', 'recipient-memo'])],
    'making-a-locker': [('the-home-screen', ['home', 'home-record', 'memo']), ('the-lock-it-step', ['lock-it']), ('expires', ['lock-options']),
                        ('hidden-photo-and-file-details', ['photo-lock']), ('add-a-passphrase', ['lock-passphrase']), ('the-done-screen', ['done', 'done-ways', 'done-passphrase']),
                        ('voice-memos-and-videos', ['voice-changer'])],
    'opening-a-locker': [('opening-the-link', ['recipient-open']), ('if-it-asks-for-a-passphrase', ['recipient-passphrase']),
                         ('seeing-what-s-inside', ['recipient-memo', 'recipient-photo']), ('files-that-could-run-code', ['recipient-warning']),
                         ('if-it-can-t-be-opened', ['cant-open'])],
    'sharing': [('add-a-passphrase', ['lock-passphrase']), ('qr-codes', ['done-ways']), ('contact-cards', ['contact'])],
    'hide-or-reveal': [('hide-a-message-in-a-photo', ['hide-photo', 'hide-photo-done']), ('reveal-a-hidden-message', ['reveal-done']), ('hide-a-message-in-text', ['hide-text-done']), ('inspect-a-photo-or-text', ['inspect-done'])],
    'tools': [('memos', ['formatted-memo']), ('photos', ['photo-lock', 'photo-editor']), ('secrets', ['secrets', 'secret-password', 'checksum'])],
    # Local Transfer screenshots need recapture after the beta changes.
    'access': [('set-up-access-from-an-invitation', ['access-setup', 'access-saved']), ('your-recovery-phrase', ['recovery-phrase', 'recovery-confirm', 'recovery-set']), ('recover-your-access', ['recovery-enter']), ('open-your-access-on-any-device', ['access-sign-in']), ('end-your-access-yourself', ['revoke-enter', 'revoke-confirm', 'revoke-done'])],
    'plans': [('see-your-plan', ['plans'])],
    'languages-accessibility': [('light-and-dark', ['home-light', 'settings-light', 'settings'])],
    'file-safety': [('warnings', ['recipient-warning'])],
    'extension': [('connect', ['extension-popup', 'extension-connected']), ('send-and-open', ['extension-shared', 'extension-open'])],
    'troubleshooting': [('', ['upload-failed', 'cant-open'])],
}
SHOT_DIR = os.path.join(ROOT, 'assets', 'screens')
# Short silent videos (tools/docs-videos.py), English, after a section's screenshots. Nothing
# plays or downloads until the reader presses play; the caption says what happens.
VIDEOS = {
    'get-started': [('send-a-file-or-memo', 'send-memo', 'Writing a memo, locking it, and copying the link.'),
                    ('open-a-locker-someone-sent-you', 'open-locker', 'Opening a Locker from a link: press Open Locker and the memo appears.')],
    'sharing': [('add-a-passphrase', 'passphrase', 'Adding a passphrase when locking, then the recipient entering it to open the Locker.')],
    'making-a-locker': [('voice-memos-and-videos', 'voice-changer', 'Recording a voice memo and switching the voice between Lower, Robot and Radio while recording, then stopping.')],
    'hide-or-reveal': [('hide-a-message-in-a-photo', 'hide-or-reveal', 'Hiding a link in a photo with a four-word passphrase, saving the checked photo, then revealing the link from the saved photo.')],
    'extension': [('connect', 'extension-share', 'Connecting the extension to a Locker server, typing a memo, and getting the link.')],
}
VIDEO_DIR = os.path.join(ROOT, 'assets', 'videos')
# WCAG 1.2.1: a text version of everything each (silent) video shows, step by step.
VIDEO_STEPS = {
    'send-memo': ['The Locker home screen. Write memo is chosen.', 'The memo is typed: "Meet at the north entrance at 6:30. Bring the signed lease and the spare keys."', 'Lock it is pressed; the memo is encrypted on the device.', 'The Done screen shows the link, ready to copy or share, and Copy is pressed.'],
    'open-locker': ['A Locker link opens on a page with an Open Locker button.', 'Open Locker is pressed; the memo is decrypted on the device and shown.'],
    'passphrase': ['A memo is written and Lock it is pressed.', 'In the lock options, the passphrase is turned on and Locker suggests four words.', 'The Locker is locked; the Done screen shows the link and the passphrase separately.', 'The recipient opens the link and is asked for the passphrase.', 'The four words are typed and the memo opens.'],
    'voice-changer': ['Record is chosen, then Voice memo.', 'While recording, the voice is switched to Lower, then Robot, then Radio; the level bar moves with the sound.', 'Stop is pressed; the recording with the changed voice is ready to lock.'],
    'extension-share': ['The extension opens. The address of the Locker server is typed and Connect is pressed.', 'A memo is typed and Encrypt and upload is pressed.', 'The link appears, ready to copy.'],
    'hide-or-reveal': ['Secrets is opened, then Hide or reveal.', 'A photo is chosen and a link is typed as the message; Locker suggests a four-word passphrase.', 'Hide is pressed; Locker hides the link, checks that it can be revealed, and offers Save photo.', 'The PNG photo is saved.', 'Reveal is chosen, the saved photo selected, the four words typed, and Reveal pressed.', 'The link appears as text, not as a clickable link.'],
}
def figure_text(path):
    # WCAG 1.1.1: the figure's authored text version (tools/docs_figures.py DESCRIPTIONS).
    import importlib.util
    spec = importlib.util.spec_from_file_location('docs_figures', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'docs_figures.py'))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    name = os.path.splitext(os.path.basename(path))[0]
    if name not in mod.DESCRIPTIONS: sys.exit('Figure %s has no text version in tools/docs_figures.py DESCRIPTIONS' % name)
    return mod.DESCRIPTIONS[name]
# Figures (tools/docs_figures.py): drawn security diagrams, placed after a section's first paragraph.
FIGURES = {
    'security': [('layers-of-protection', 'fig-security-layers', 'Security layers: every place Locker uses encryption, keyed hashing or randomness.')],
    'quantum': [('', 'fig-quantum', 'What quantum attacks mean for Locker: Grover, Shor, and recorded traffic.')],
    'hide-or-reveal': [('', 'fig-stego', 'How a message is hidden: encrypted first, then hidden in a photo or text; what protects it, and what hiding does not do.')],
    'what-the-server-keeps': [('', 'fig-server-keeps', 'What the server never receives, and what it keeps and for how long.')],
}

# Diagrams (tools/docs_diagrams.py), inline SVG with labels in the page's language
# (docs-site/i18n/diagrams.json). Placed like screenshots, before them in a section;
# the anchor '' means after the page's first paragraph.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import docs_diagrams
DIAGRAM_LABELS = json.load(open(os.path.join(ROOT, 'i18n', 'diagrams.json'), encoding='utf-8'))
DIAGRAMS = {
    'index': [('what-makes-locker-different', 'parts')],
    'how-it-works': [('', 'parts'), ('', 'services'), ('', 'endtoend'), ('the-life-of-a-locker', 'lifecycle')],
    'encryption': [('the-link-secret', 'link'), ('two-values-from-one-secret', 'derive'), ('the-file-format-plk3', 'plk3')],
    'sharing': [('add-a-passphrase', 'passmodes')],
    'what-the-server-keeps': [('', 'keeps')],
    'access': [('', 'access')],
    'local-transfer': [('', 'local')],
    'privacy-pass': [('', 'ppflow')],
    # Nearby diagram needs revision after the beta changes.
}

def _after_first_block(content, start):
    nb = re.match(r'\s*(<p>.*?</p>|<ul>.*?</ul>|<ol>.*?</ol>|<div class="table-wrap".*?</table></div>)', content[start:], re.S)
    return start + (nb.end() if nb else 0)

STALE = json.load(open(os.path.join(ROOT, 'i18n', 'stale.json'), encoding='utf-8'))
# Pages whose statements about security or privacy must never be shown in an outdated translation.
SECURITY_CRITICAL = {'encryption', 'privacy', 'threat-model', 'promises', 'security', 'sharing', 'local-transfer', 'faq',
                     'extension', 'self-hosting', 'data-requests', 'trust', 'access', 'troubleshooting'}
def _ui_keys(lang, slug):
    f = os.path.join(ROOT, 'pages', lang, slug + '.md')
    return set(re.findall(r'\{\{ui:([A-Za-z0-9]+)-?\}\}', open(f, encoding='utf-8').read())) if os.path.exists(f) else set()
def is_stale(slug, lang):
    flag = STALE.get(slug)
    if flag == 'all' or (isinstance(flag, list) and lang in flag): return True
    return bool(_ui_keys('en', slug) - _ui_keys(lang, slug))

def place_diagrams(content, slug, lang):
    labels = dict(DIAGRAM_LABELS['en']); labels.update(DIAGRAM_LABELS.get(lang, {}))
    for anchor, name in DIAGRAMS.get(slug, []):
        if anchor:
            m = re.search(r'<h[23] id="%s">.*?</h[23]>' % re.escape(anchor), content)
            if not m: sys.exit('Diagram anchor #%s not found on %s (%s)' % (anchor, slug, lang))
            start = m.end()
        else:
            start = 0
        cut = _after_first_block(content, start)
        content = content[:cut] + '\n' + docs_diagrams.render(name, labels, lang in RTL) + content[cut:]
    return content

def _section_cut(content, slug, lang, anchor):
    if anchor:
        m = re.search(r'<h([23]) id="%s">(.*?)</h\1>' % re.escape(anchor), content)
        if not m:
            if lang == 'en': sys.exit('Media anchor #%s not found on %s (%s)' % (anchor, slug, lang))
            return None
        start = m.end()
    else:
        m = re.search(r'</h1>', content); start = m.end() if m else 0
    rest = content[start:]
    nb = re.match(r'\s*(<p>.*?</p>|<ul>.*?</ul>|<ol>.*?</ol>|<div class="table-wrap".*?</table></div>)', rest, re.S)
    cut = start + (nb.end() if nb else 0)
    while True:
        d = re.match(r'\s*(<figure class="(diagram|figure)">.*?</figure>|<div class="shots">.*?</div>)', content[cut:], re.S)
        if not d: break
        cut += d.end()
    return cut

def place_media(content, slug, lang, up):
    for anchor, name, caption in FIGURES.get(slug, []):
        if not os.path.exists(os.path.join(ROOT, 'assets', 'img', name + '.svg')): sys.exit('Missing figure %s (run tools/docs_figures.py)' % name)
        cut = _section_cut(content, slug, lang, anchor)
        if cut is None: continue
        lines = figure_text(os.path.join(ROOT, 'assets', 'img', name + '.svg'))
        block = ('<figure class="figure"><img src="%sassets/img/%s.svg" alt="%s" loading="lazy" decoding="async">'
                 '<details class="media-text"%s><summary>Text version of this figure</summary><ul>%s</ul></details></figure>') % (
                 up, name, html.escape(caption, quote=True), '' if lang == 'en' else ' lang="en"', ''.join('<li>%s</li>' % html.escape(x) for x in lines))
        content = content[:cut] + '\n' + block + content[cut:]
    for anchor, name, caption in VIDEOS.get(slug, []):
        if not os.path.exists(os.path.join(VIDEO_DIR, name + '.mp4')): sys.exit('Missing video %s (run tools/docs-videos.py)' % name)
        cut = _section_cut(content, slug, lang, anchor)
        if cut is None: continue
        block = ('<figure class="video"><video controls muted playsinline preload="none" width="390" height="844" poster="%sassets/videos/%s.webp"%s>'
                 '<source src="%sassets/videos/%s.mp4" type="video/mp4"></video><figcaption%s>%s</figcaption>'
                 '<details class="media-text"%s><summary>Text version of this video</summary><ol>%s</ol></details></figure>') % (
                 up, name, '' if lang == 'en' else ' lang="en"', up, name, '' if lang == 'en' else ' lang="en"', html.escape(caption),
                 '' if lang == 'en' else ' lang="en"', ''.join('<li>%s</li>' % html.escape(x) for x in VIDEO_STEPS[name]))
        content = content[:cut] + '\n' + block + content[cut:]
    return content

def place_privacy_videos(content, up):
    # The Privacy and Security page shows each explainer's title card until its video is
    # added as assets/videos/privacy-video-N.mp4; then the card becomes the poster, with
    # English captions. Videos are local files: no third-party players.
    def swap(m):
        name = m.group(2)
        if not os.path.exists(os.path.join(VIDEO_DIR, name + '.mp4')): return m.group(0)
        return ('<figure class="video wide"%s><video controls playsinline preload="none" width="1280" height="720" poster="%sassets/img/%s-card.svg">'
                '<source src="%sassets/videos/%s.mp4" type="video/mp4"><track kind="captions" srclang="en" label="English" src="%sassets/videos/%s.en.vtt" default></video>') % (
                m.group(1), up, name, up, name, up, name)
    return re.sub(r'<figure class="figure video-card"([^>]*)><img src="[^"]*assets/img/(privacy-video-\d+)-card\.svg"[^>]*>', swap, content)

def place_shots(content, slug, lang, up, alt_tpl):
    for anchor, names in SHOTS.get(slug, []):
        if anchor:
            m = re.search(r'<h([23]) id="%s">(.*?)</h\1>' % re.escape(anchor), content)
            if not m:
                if lang == 'en': sys.exit('Screenshot anchor #%s not found on %s (%s)' % (anchor, slug, lang))
                continue
            heading, start = html.unescape(re.sub(r'<[^>]+>', '', m.group(2))).strip(), m.end()
        else:
            m = re.search(r'<h1[^>]*>(.*?)</h1>', content); heading, start = (html.unescape(re.sub(r'<[^>]+>', '', m.group(1))).strip() if m else slug), 0
        figs = []
        for n in names:
            if not os.path.exists(os.path.join(SHOT_DIR, 'en', n + '.webp')): sys.exit('Missing screenshot %s (run tools/docs-screenshots.py)' % n)
            d = lang if os.path.exists(os.path.join(SHOT_DIR, lang, n + '.webp')) else 'en'
            figs.append('<img src="%sassets/screens/%s/%s.webp" width="390" height="844" loading="lazy" decoding="async" alt="%s"%s>' % (
                up, d, n, html.escape(alt_tpl.replace('{h}', heading), quote=True), '' if d == lang else ' lang="en"'))
        block = '<div class="shots">%s</div>' % ''.join(figs)
        # After the first paragraph, list or table of the section (or right after the heading).
        rest = content[start:]
        nb = re.match(r'\s*(<p>.*?</p>|<ul>.*?</ul>|<ol>.*?</ol>|<div class="table-wrap".*?</table></div>)', rest, re.S)
        cut = start + (nb.end() if nb else 0)
        # After any diagram already placed in this section: the drawing explains, the screenshots show.
        while True:
            d = re.match(r'\s*<figure class="diagram">.*?</figure>', content[cut:], re.S)
            if not d: break
            cut += d.end()
        content = content[:cut] + '\n' + block + content[cut:]
    return content

CHROME = json.load(open(os.path.join(ROOT, 'i18n', 'chrome.json'), encoding='utf-8'))

def read_page(lang, slug):
    # When the English of a security-critical page has changed, its translation is not used:
    # readers get the current English, never an outdated statement about security or privacy.
    # Other stale pages keep their translation with a notice linking to the English.
    if lang != 'en' and slug in SECURITY_CRITICAL and is_stale(slug, lang): return None
    f = os.path.join(ROOT, 'pages', lang, slug + '.md')
    if not os.path.exists(f): return None
    raw = re.sub(r'^<!--.*?-->\s*', '', open(f, encoding='utf-8').read(), flags=re.S)   # SPDX header comment
    head, body = raw.split('\n\n', 1)
    return dict(l.split(': ', 1) for l in head.strip().splitlines()), fill_ui(body, lang, f)

def slugify(text, sep='-'):
    t = re.sub(r'<[^>]+>', '', text).lower()
    t = re.sub(r'[^\w]+', sep, t, flags=re.U).strip(sep)
    return t or 'section'

def render(body, newtab):
    md = markdown.Markdown(extensions=['tables', 'fenced_code', 'toc', 'attr_list'], extension_configs={'toc': {'slugify': slugify, 'toc_depth': '2-3'}})
    content = md.convert(body)
    # External links open in a new tab, never send a referrer, and say so to screen readers.
    content = re.sub(r'<a href="(https?://[^"]+)">(.*?)</a>', lambda m: '<a href="%s" rel="noopener noreferrer" target="_blank">%s<span class="sr-only"> %s</span></a>' % (m.group(1), m.group(2), html.escape(newtab)), content)
    content = content.replace('<table>', '<div class="table-wrap" tabindex="0"><table>').replace('</table>', '</table></div>').replace('<pre>', '<pre tabindex="0">')
    heads = []
    def walk(items):
        for it in items: heads.append((it['level'], it['id'], it['name'])); walk(it['children'])
    walk(md.toc_tokens)
    return content, heads

def localize_top(top, c, up):
    for en, k in [('>Skip to main content<', 'skip'), ('>Download<', 'download'), ('>Apps<', 'apps'), ('>Identity<', 'identity'), ('>Trust<', 'trust'), ('>Docs<', 'docs'), ('>Social<', 'social'), ('>Donate<', 'donate'), ('>Learn More<', 'learnMore'), ('>Get PrivacySafe<', 'getPS')]:
        top = top.replace(en, '>' + html.escape(c[k]) + '<')
    return top.replace('aria-label="Download"', 'aria-label="%s"' % html.escape(c['download'], quote=True)).replace('src="assets/', 'src="' + up + 'assets/')

def lang_menu(lang, slug):
    items = ''.join('<li><a href="%s%s%s.html" hreflang="%s" lang="%s"%s>%s</a></li>' % (
        '../' if lang != 'en' else '', folder(l), slug, l, l, ' aria-current="true"' if l == lang else '', html.escape(CHROME[l]['langName'])) for l in LANGS)
    return '<details class="lang-menu"><summary><span aria-hidden="true">&#127760;</span> %s: %s</summary><ul>%s</ul></details>' % (html.escape(CHROME[lang]['langLabel']), html.escape(CHROME[lang]['langName']), items)

def build_lang(lang, slugs, top0, bottom0, status):
    c, up = CHROME[lang], ('' if lang == 'en' else '../')
    out = os.path.join(OUT, folder(lang)); os.makedirs(out, exist_ok=True)
    pages = {}
    for s in slugs:
        tr = read_page(lang, s); en = read_page('en', s)
        pages[s] = (tr or en, tr is not None)
        status.setdefault(s, {})[lang] = tr is not None
    titles = {s: pages[s][0][0].get('menu', pages[s][0][0]['title']) for s in slugs}
    top = localize_top(top0, c, up)
    bottom = bottom0.replace('src="assets/', 'src="' + up + 'assets/').replace('href="https://privacysafe.app/weblabels.html"', 'href="' + up + 'weblabels.html"')
    index = []
    for s in slugs:
        (meta, body), translated = pages[s]
        content, heads = render(body, newtab_text(lang if translated else 'en'))
        if translated and lang != 'en':
            # Same anchors in every language: each heading takes its English counterpart's id
            # (by position), so links like sharing.html#add-a-passphrase work everywhere.
            en_heads = render(read_page('en', s)[1], '')[1]
            if len(en_heads) == len(heads):
                for (l1, old, n), (l2, new, _) in zip(list(heads), en_heads):
                    content = content.replace('id="%s"' % old, 'id="%s"' % new, 1)
                heads = [(l, en_heads[i][1], n) for i, (l, _, n) in enumerate(heads)]
            else:
                print('warning: %s/%s has %d headings, English has %d (anchors differ)' % (lang, s, len(heads), len(en_heads)))
        if up: content = content.replace('href="weblabels.html"', 'href="' + up + 'weblabels.html"')
        if up: content = content.replace('="assets/', '="' + up + 'assets/')
        content = place_privacy_videos(content, up)
        content = place_diagrams(content, s, lang if translated else 'en')
        content = place_shots(content, s, lang if translated else 'en', up, CHROME[lang if translated else 'en']['shotAlt'])
        content = place_media(content, s, lang, up)
        title = meta['title']
        side = ['<nav class="docs-side" aria-label="%s"><div class="side-search js-only"><label class="sr" for="site-search">%s</label>' % (html.escape(c['docsHome'], quote=True), html.escape(c['searchLabel'])),
                '<input id="site-search" type="search" placeholder="%s" title="/" aria-keyshortcuts="/" autocomplete="off" aria-controls="search-results"><div id="search-results" role="listbox" hidden></div></div>' % html.escape(c['searchPh'], quote=True),
                '<details class="side-box" open><summary>%s</summary>' % html.escape(c['menu'])]
        for g, ss in NAV:
            side.append('<details class="grp"%s><summary>%s</summary><ul>' % (' open' if s in ss else '', html.escape(c[g])))
            side += ['<li><a href="%s.html"%s>%s</a></li>' % (x, ' aria-current="page"' if x == s else '', html.escape(titles[x])) for x in ss]
            side.append('</ul></details>')
        side.append('</details></nav>')
        sub = ''.join('<li><a href="%s.html"%s>%s</a></li>' % (x, ' aria-current="page"' if x == s else '', html.escape(titles[x])) for x in SUBNAV)
        sub += '<li><a href="%s%s" rel="noopener noreferrer" target="_blank">%s %s</a></li>' % (ONLINE, folder(lang), html.escape(c['readOnline']), EXT)
        crumbs = '' if s == 'index' else '<nav class="crumbs" aria-label="%s"><a href="index.html">%s</a> / <span>%s</span></nav>' % (html.escape(c['breadcrumb'], quote=True), html.escape(c['docsHome']), html.escape(title))
        toc = ''.join('<li class="l%d"><a href="#%s">%s</a></li>' % (l, i, n) for l, i, n in heads)
        toc_html = '<aside class="toc" aria-label="%s"><h2>%s</h2><ul>%s</ul></aside>' % (html.escape(c['onThisPage'], quote=True), html.escape(c['onThisPage']), toc) if toc else ''
        notice = '' if translated or lang == 'en' else '<p class="doc-notice" role="note">%s</p>' % html.escape(c['notTranslated'])
        # A translation that has fallen behind its English page says so, with a link:
        # flagged in i18n/stale.json, or missing app labels its English page now uses.
        if translated and lang != 'en' and is_stale(s, lang):
            notice = '<p class="doc-notice" role="note">%s <a href="%s%s.html" hreflang="en" lang="en">English</a></p>' % (html.escape(c['staleNotice']), up, s)
        art_lang = '' if translated or lang == 'en' else ' lang="en" dir="ltr"'
        order = [x for _, ss in NAV for x in ss]; k = order.index(s); ui = ui_strings().get(lang) or ui_strings()['en']
        pn = '<nav class="doc-pn" aria-label="%s">' % html.escape(ui['pagePrev'] + ' / ' + ui['pageNext'], quote=True)
        if k > 0: pn += '<a class="pn-prev" href="%s.html" rel="prev"><small>%s</small><span>%s</span></a>' % (order[k - 1], html.escape(ui['pagePrev']), html.escape(titles[order[k - 1]]))
        if k < len(order) - 1: pn += '<a class="pn-next" href="%s.html" rel="next"><small>%s</small><span>%s</span></a>' % (order[k + 1], html.escape(ui['pageNext']), html.escape(titles[order[k + 1]]))
        pn += '</nav>'
        logo = '<img class="doc-logo" src="%sassets/img/privacysafe-locker-logo-on-dark.svg" width="320" height="74" alt="PrivacySafe Locker">' % up if s == 'index' else ''
        lic = '<p class="doc-license">%s</p>' % html.escape(c['license']).replace('{cc}', '<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>').replace('{license}', '<a href="license.html">%s</a>' % html.escape(titles['license']))
        alts = ''.join('<link rel="alternate" hreflang="%s" href="%s%s%s.html">' % (l, ONLINE, folder(l), '' if s == 'index' else s) for l in LANGS).replace('/index.html"', '/"') + '<link rel="alternate" hreflang="x-default" href="%s%s">' % (ONLINE, '' if s == 'index' else s + '.html')
        canon = ONLINE + folder(lang) + ('' if s == 'index' else s + '.html')
        doc = ('<!doctype html>\n' + LOCKER_ART + '<html lang="%s" dir="%s" data-root="%s" data-index="%sassets/search-index-%s.js" data-copy="%s" data-copied="%s" data-search-none="%s">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#1A1916"><meta name="referrer" content="no-referrer">\n'
               '<title>%s | PrivacySafe Locker</title><meta name="description" content="%s">\n<link rel="canonical" href="%s">%s\n'
               '<link rel="icon" href="%sassets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="%sassets/ps-base.css"><link rel="stylesheet" href="%sassets/docs.css"><link rel="stylesheet" href="%sassets/locker-docs.css"><script src="%sassets/init.js"></script></head>\n'
               '<body class="docs">\n%s<nav aria-label="%s" class="docs-subnav"><div class="wrap"><ul>%s</ul></div></nav>\n<div class="doc-page"><div class="wrap doc-layout">%s\n'
               '<main id="top">%s%s\n%s<article class="doc"%s>%s<h1>%s</h1>%s\n%s</article>%s</main>\n%s</div></div>\n%s</body>\n</html>\n') % (
            lang, 'rtl' if lang in RTL else 'ltr', up, up, lang.lower(), html.escape(ui['copy'], quote=True), html.escape(ui['copied'], quote=True), html.escape(c['searchNone'], quote=True), html.escape(title), html.escape(meta.get('description', ''), quote=True), canon, alts,
            up, up, up, up, up, top, html.escape(c['sections'], quote=True), sub, '\n'.join(side), lang_menu(lang, s), crumbs, notice, art_lang, logo, html.escape(title), content, pn, lic, toc_html, bottom)
        open(os.path.join(out, s + '.html'), 'w', encoding='utf-8').write(doc)
        text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', content))).strip()
        index.append({'url': folder(lang) + s + '.html', 'title': title, 'kind': c['docsHome'], 'w': -3 if s == 'index' else 0, 'heads': [n for _, _, n in heads], 'alias': meta.get('alias', ''), 'text': text})
    open(os.path.join(OUT, 'assets', 'search-index-%s.js' % lang.lower()), 'w', encoding='utf-8').write(
        '/* @license magnet:?xt=urn:btih:90dc5c0be029de84e523b9b3922520e79e0e6f08&dn=cc0.txt CC0-1.0 */\n'
        '/* Search index of the PrivacySafe Locker documentation (%s), generated by tools/build-docs-site.py. */\n' % lang +
        'window.PSF_INDEX=' + json.dumps(index, ensure_ascii=False, separators=(',', ':')) + ';\n/* @license-end */\n')

# App labels in the docs: {{ui:key}} becomes the app's own text for that key in the page's
# language (client/js/i18n-strings.js), so the docs always name buttons exactly as the app
# shows them. An unknown key stops the build.
UI = {}
def ui_strings():
    if not UI:
        import subprocess
        out = subprocess.run(['node', '-e', "const S=require(process.argv[1]);console.log(JSON.stringify(S.strings))", os.path.join(ROOT, '..', 'client', 'js', 'i18n-strings.js')], capture_output=True, text=True, check=True)
        UI.update(json.loads(out.stdout))
    return UI
def fill_ui(body, lang, where):
    def sub(m):
        k = m.group(1); table = ui_strings().get(lang) or ui_strings()['en']
        if k not in table: sys.exit('Unknown app label {{ui:%s}} in %s' % (k, where))
        return table[k].rstrip('.') if m.group(2) == '-' else table[k]
    return re.sub(r'\{\{ui:([A-Za-z0-9]+)(-?)\}\}', sub, body)

NEWTAB = {}
def newtab_text(lang):
    if not NEWTAB:
        src = open(os.path.join(ROOT, '..', 'client', 'js', 'i18n-strings.js'), encoding='utf-8').read()
        import subprocess
        out = subprocess.run(['node', '-e', "const S=require(process.argv[1]);const o={};for(const l of Object.keys(S.strings))o[l]=S.strings[l].newTab;console.log(JSON.stringify(o))", os.path.join(ROOT, '..', 'client', 'js', 'i18n-strings.js')], capture_output=True, text=True)
        NEWTAB.update(json.loads(out.stdout) if out.returncode == 0 else {})
    return NEWTAB.get(lang) or '(opens in a new tab)'

def weblabels():
    rows = '<tr><td><a href="assets/init.js">assets/init.js</a></td><td><a href="https://creativecommons.org/publicdomain/zero/1.0/legalcode">CC0-1.0</a></td><td><a href="assets/init.js">assets/init.js</a></td></tr>\n'
    rows += '<tr><td><a href="assets/site.js">assets/site.js</a></td><td><a href="https://creativecommons.org/publicdomain/zero/1.0/legalcode">CC0-1.0</a></td><td><a href="assets/site.js">assets/site.js</a></td></tr>\n'
    for l in LANGS:
        f = 'assets/search-index-%s.js' % l.lower()
        rows += '<tr><td><a href="%s">%s</a></td><td><a href="https://creativecommons.org/publicdomain/zero/1.0/legalcode">CC0-1.0</a></td><td><a href="%s">%s</a></td></tr>\n' % (f, f, f, f)
    return ('<!doctype html>\n' + LOCKER_ART + '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="referrer" content="no-referrer">\n'
            '<title>JavaScript licenses | PrivacySafe Locker docs</title><link rel="stylesheet" href="assets/ps-base.css"><link rel="stylesheet" href="assets/docs.css"></head>\n'
            '<body class="docs"><main id="top" class="wrap"><article class="doc"><h1>JavaScript licenses</h1>\n'
            '<p>The PrivacySafe Locker documentation runs a small script (menu, Copy buttons, search) and one search index per language, generated from these pages. All are optional and make no network requests. <a href="index.html">Back to the documentation</a>.</p>\n'
            '<div class="table-wrap" tabindex="0"><table id="jslicense-labels1"><thead><tr><th>Script</th><th>License</th><th>Source</th></tr></thead><tbody>\n%s</tbody></table></div></article></main></body></html>\n') % rows

def main():
    top = open(os.path.join(ROOT, 'chrome-top.html'), encoding='utf-8').read()
    bottom = open(os.path.join(ROOT, 'chrome-bottom.html'), encoding='utf-8').read()
    slugs = [s for _, ss in NAV for s in ss]
    missing = [s for s in slugs if not read_page('en', s)]
    if missing: sys.exit('Missing English pages: ' + ', '.join(missing))
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copytree(os.path.join(ROOT, 'assets'), os.path.join(OUT, 'assets'))
    status = {}
    for l in LANGS: build_lang(l, slugs, top, bottom, status)
    open(os.path.join(OUT, 'weblabels.html'), 'w', encoding='utf-8').write(weblabels())
    # Translation status, kept in the source so coverage is always visible.
    rows = ['| Page | ' + ' | '.join(LANGS[1:]) + ' |', '|---|' + '---|' * (len(LANGS) - 1)]
    for s in slugs: rows.append('| %s | ' % s + ' | '.join('yes' if status[s][l] else '.' for l in LANGS[1:]) + ' |')
    done = sum(status[s][l] for s in slugs for l in LANGS[1:]); total = len(slugs) * (len(LANGS) - 1)
    open(os.path.join(ROOT, 'TRANSLATION_STATUS.md'), 'w', encoding='utf-8').write(
        '<!--\nSPDX-FileCopyrightText: 2026 Ivy Cyber LLC\nSPDX-License-Identifier: CC-BY-SA-4.0\n-->\n# Documentation translation status\n\nGenerated by `tools/build-docs-site.py`. "yes" means the page is translated; "." means it falls back to English with a notice.\n\n**%d of %d translated pages** (%d pages in %d languages besides English).\n\n' % (done, total, len(slugs), len(LANGS) - 1) + '\n'.join(rows) + '\n')
    print('Built %d pages in %d languages into %s (%d of %d translations present)' % (len(slugs), len(LANGS), OUT, done, total))

if __name__ == '__main__':
    main()
