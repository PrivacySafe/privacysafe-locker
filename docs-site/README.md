<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# PrivacySafe Locker documentation site

The user and operator documentation published at <https://privacysafe.app/docs/locker/>, in the same template as the PrivacySafe documentation.

- **Edit** a page in `pages/en/` (a few `key: value` lines, a blank line, then Markdown). The menu order and groups are `NAV` in `tools/build-docs-site.py`.
- **Translate** by adding the same file under `pages/<language>/` (es, fr, de, pt, zh-CN, zh-HK, ja, ar, he, ru, hi, bn, tr, ko, vi, sw): translate `title`, `menu`, `description` and the text; keep links, headings in the same order (anchors are taken from the English headings by position, so links like `#add-a-passphrase` work in every language), placeholders and code as they are. A page without a translation is shown in English with a notice in the reader's language. `TRANSLATION_STATUS.md` shows coverage. The site's own labels (menu, search, header) are in `i18n/chrome.json`.
- **App labels:** write `{{ui:key}}` (for example `**{{ui:lockIt}}**`) to name a button or message exactly as the app shows it; the build fills in the app's own text for the page's language from `client/js/i18n-strings.js`, so the docs and the app never disagree. `{{ui:key-}}` drops a trailing period. An unknown key stops the build, and the docs check fails on any unfilled placeholder.
- **Screenshots:** `tools/docs-screenshots.py` takes screenshots of the real app in every language (iPhone size, 2x, dark theme, WebP) into `assets/screens/<language>/`; run it against test Lockers with `BASE`, and `GBASE`/`GCONF` for a Locker that requires access (for the access and Plans screens), and rerun it when screens change. `SHOTS` in `tools/build-docs-site.py` places them after the first paragraph of a section, by anchor, so they appear in every language without editing the pages; each page shows its own language's screenshots or English, and the alt text is "Screenshot:" with the section's heading in that language. The docs check fails on any missing image or image without alt text.
- **Diagrams:** drawn in `tools/docs_diagrams.py` as inline SVG (real text, sharp at any size, brand colors, portrait layouts for phones), with every label in `i18n/diagrams.json` for all 17 languages, including a full description (`title-<name>`) that screen readers announce. `DIAGRAMS` in `tools/build-docs-site.py` places them by anchor, before any screenshots in the section (`''` means after the page's first paragraph). The drawing's layout stays left to right in Arabic and Hebrew; the labels themselves read right to left. The docs check fails on any diagram without a description.
- **Languages:** English is at `/docs/locker/`, the others in folders (`/es/`, `/zh-hk/`); every page has a language menu and `hreflang` links; Arabic and Hebrew are right to left. Help links in the app open the docs in the app's language.
- **Build:** `python3 tools/build-docs-site.py` (needs Python-Markdown) writes `dist/privacysafe-locker/`; upload its contents to `/docs/locker/` on privacysafe.app.
- **Check:** `python3 tools/test-docs-site.py` builds into a temporary folder and verifies titles, descriptions, links, anchors, no dashes, and that every help link in the app and the extension points to a page that exists. It runs in `tools/release-checks.sh`.
- **Template:** `chrome-top.html` and `chrome-bottom.html` are the documentation header and footer; `assets/` holds its stylesheets and script.

Pages are CC BY-SA 4.0; the template script and base stylesheet are CC0; `docs.css` and the build tools are AGPL-3.0-or-later. `weblabels.html` lists the scripts for GNU LibreJS.

Help links in the app all go through `window.lockerHelpLink(page)` (in `client/js/lockdown.js`), so the address lives in one place.

- **Onion links (optional):** when the guides are also served on an onion address, put an `onion-links.json` at their root (next to `index.html`), for example `{"https://ivycyber.com": "http://<v3>.onion", "https://privacysafe.app": "http://<v3>.onion"}`. Readers on the onion address then get links to those sites' onion addresses, paths kept. It is fetched only on onion addresses; edit it when an address changes. Nothing is hardcoded.
