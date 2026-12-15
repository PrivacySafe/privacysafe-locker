<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Translating PrivacySafe Locker

All interface text lives in `client/js/i18n-strings.js`. `KEYS` lists every string once; each language is an array in the same order, with its code, its name in its own language, and its direction (`ltr` or `rtl`).

Languages, in menu order: English, Spanish, French, German, Portuguese, Mandarin (Simplified Chinese, `zh-CN`), Cantonese (Traditional Chinese, written colloquial Cantonese, `zh-HK`), Japanese, Arabic, Hebrew, Russian, Hindi, Bengali, Turkish, Korean, Vietnamese, Swahili.

- **Keep placeholders** such as `{x}` and `{n}` exactly; the tests fail if one is missing.
- **Keep product names** (Locker, PrivacySafe) in Latin script.
- **Durations and dates** are not translated by hand: the browser's `Intl` formats them in the chosen language.
- **Arabic and Hebrew** switch the whole page to right to left. Links and secrets stay left to right so they copy correctly.
- **Fonts:** Stack Sans Text covers Latin and Cyrillic. Chinese, Japanese, Korean, Arabic, Hebrew, Hindi and Bengali use the system's own fonts (listed in `client/css/locker.css`), so nothing extra is downloaded.

To add a language, add an entry to `LANGS` and its code to the test in `client/js/i18n.test.js`.

## What is translated

The interface and the documentation are translated into all 17 languages, interface strings by block in `client/js/i18n-strings.js`: home tiles, Share contact and Crypto & Payments, capture and the photo editor, the Lock it step and the share panel, passphrases, Secrets, Settings, the footer and upload hints, and the formatted memo editor. Sentences with values are whole sentences with placeholders, never joined fragments; durations go through `lockerI18n.amount`. Time zone names stay in their standard international form (for example America/New_York), and the file-type labels in the mismatch warning (such as "a Windows program", from `client/js/file-safety.js`) are English.

## Reviewing translations

Translations are checked and corrected through a workbook:

1. Make it: `python3 tools/make-translation-review.py --plugin ../privacysafe-locker-wordpress --out review.xlsx`. One sheet per language holds every documentation page (split into parts), every interface string and every WordPress plugin string, English beside the translation. High priority rows are the security pages, the revocation and billing messages, and the setup email.
2. Reviewers set Status to OK or Needs change and, for a change, write a Suggested translation. They keep `{{ui:...}}` and `{x}` placeholders, links, `code`, product and plan names exactly, never translate Access Words or Emojis, and use no em or en dashes.
3. Check what would change: `python3 tools/apply-translation-review.py reviewed.xlsx --plugin ../privacysafe-locker-wordpress`. Each suggestion is checked against the English, and a row whose translation changed after the workbook was made is refused. Rows that can't be placed safely are listed to apply by hand.
4. Apply with `--apply`, then run `tools/test-docs-site.py`, the client tests and the plugin tests. Plugin catalogs (.po) are updated and their .mo files rebuilt.

`tools/test-translation-review.py --plugin ../privacysafe-locker-wordpress` tests both tools end to end on temporary copies.
