<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Design: smartphone first

PrivacySafe Locker is designed as a phone app first and a web page second. The full PrivacySafe guidelines apply; in short:

- **One obvious primary action per screen**, full width on phones: Lock it, Open Locker, Share (the phone's share sheet) or Copy, Download.
- **Create, then lock, then share**; for recipients **open, then decrypt, then download**. Everything else is one step away (Change, More, the small links under the box).
- **Touch targets of at least 48 by 48 CSS pixels** (44 for small secondary buttons; checkboxes and radios use their whole label as the target).
- **One column on phones**; tablets and desktops add space, not a different layout. Safe areas, rotation and on-screen keyboards are respected; the Lock it bar stays reachable at the bottom of the screen.
- **WCAG 2.2 AA**, visible focus, reduced motion, text enlargement, screen readers.
- **Privacy:** no remote resources, no metrics by default, keys never leave the browser.

## Shape, motion and dialogs

Locker follows an Apple-style design language for structure while keeping PrivacySafe's own colors (dark surfaces, flame orange, green for success):

- **Pill buttons** for every action; the pill shape is the "this is an action" signal.
- **No shadows** on cards, buttons, dialogs or sheets. Depth comes from a change of surface color and 1px hairlines.
- **Hairlines, not borders:** 1px separators and outlines; 2px only for keyboard focus.
- **Radius scale:** 6, 10, 14 (cards, dialogs, sheets), 20 (large surfaces), pill. Continuous (squircle) corners where the browser supports them.
- **Weights 400, 600 and 700 only.**
- **Press feedback:** a quick scale to 96%, 160 to 220ms ease-out; nothing bounces.
- **Our own dialogs:** confirmations use Locker's centered dialog (title, message, Cancel and the action side by side), never the browser's gray one.

## Checks

`tests/browser/mobile.mjs` walks every screen at 320, 375, 390 and 430 pixel phones, a phone in landscape, a tablet and a desktop, and at 200% text size, and fails on sideways scrolling, anything wider than the screen, or touch targets under 44 pixels. `tests/browser/a11y.mjs` runs axe on every screen at phone and desktop sizes. Try real devices too: an older small Android phone, an iPhone, and a tablet in both orientations.

## Light and dark themes

The app has a light theme and a dark theme. **Automatic** (the default) follows the device through `prefers-color-scheme` and changes with it; Settings, Appearance offers Light and Dark, remembered in `localStorage` as `locker-theme` (a display preference only, nothing else). `client/js/lockdown.js`, the first script loaded, sets `data-theme` on `<html>` before the page is drawn, so there is no flash of the other theme, and updates the `theme-color` meta.

Colors are tokens on `:root` in `client/css/locker.css`; the light values are declared for `[data-theme="light"]` and, as a fallback, under `prefers-color-scheme: light`. In the light theme the brand orange is deepened (`#C2380C`) for text, icons, borders and buttons, with white text on buttons, and green, red and focus are darkened, so everything passes WCAG AA on light surfaces. The logo's own gradients never change. The photo editor keeps the dark palette in both themes so a photo's colors read true. QR codes always sit on white.

The header shows `privacysafe-locker-logo-on-light.svg` in the light theme and `privacysafe-locker-logo-on-dark.svg` in the dark theme (see `branding/README.md`). The browser extension follows the browser's light or dark setting with the same palette.

Both themes are tested: the default browser suites run with the device in light mode, and `tests/browser/in_theme.py dark` runs the accessibility audit, keyboard, touch-target, shoulder-surfing and extension suites with it in dark mode. `tests/browser/themes.py` checks switching, remembering, following the device, the logo swap, and that only the preference is stored.

## Brand alignment (PrivacySafe brand guide 3.2)

The app's colors and fonts follow the PrivacySafe press kit (`brand.json` 3.2.0, `BRAND-GUIDE.md`), within Apple's Human Interface Guidelines and WCAG 2.2 AA. `tests/browser/brand_style.py` checks the values below in both themes.

| Token | Dark theme | Light theme | Name |
|---|---|---|---|
| `--bg` | `#1A1916` | `#FAF9F5` | Charcoal 900 / Warm off-white |
| `--surface` (cards) | `#262624` | `#FFFFFF` | Charcoal 700 / White |
| `--surface-2` (panels, pressed, hover) | `#2A2926` | `#F1EFE8` | Warm gray 650 / Surface 2 |
| `--line`, `--line-strong` (dividers) | `#4A4A45` | 12% and 20% charcoal | Warm gray 500 / Divider |
| `--text` | `#FAF9F5` | `#1A1916` (16.7:1) | Soft white / Charcoal 900 |
| `--muted` | `#C2C0B6` | `#55534C` (7.3:1) | Warm gray 200 / Muted |
| `--quiet` | `#A6A49B` | `#6B6962` (5.2:1) | Warm gray 300 / Quiet |
| `--orange` (marks, outlines, fills) | `#FB521F` | `#297AAE` | PrivacySafe orange / Blue |
| `--orange-text` (links, small accent text) | `#FD9C7F` | `#1F5F88` (6.5:1) | Orange tint / Blue dark |
| link hover | | `#1D6070` (6.7:1) | Turquoise dark |
| `--primary` (primary buttons) | the orange gradient, dark text | `#297AAE` 52% to `#267B8D` 68% at 120°, white text (4.68:1 or better); hover `#1F5F88` to `#1D6070` | Flame / Blue to turquoise |
| `--focus` | `#FF8A5C` | `#1F5F88` | Orange 2 / Blue dark |
| `--green`, `--ok` | `#45DA64` | `#1F7A4A` | Product success / darkened for light |
| `--warn` | `#FFA11A` | `#8A5A00` | Product warning / darkened for light |
| `--red` | `#FF8F7A` | `#B3261E` | Lightened and darkened from product error `#EF2008` |

**Light theme (December 2026, decision D70):** the PrivacySafe light palette shared with PrivacySafe Sound Suite. Four accent tones only: blue `#297AAE` and turquoise `#267B8D` for outlines, icons, fills, large text and gradients (3:1 and up as non-text), and their dark tones `#1F5F88` and `#1D6070` for small text. Tints are those accents at low opacity: hover 12% blue, page glow 7% blue. Fields are white with a quiet outline; cards are white on the warm page. The blue and turquoise aren't official PrivacySafe logo colors, so the logos keep their own colors.

**Dark theme:** the warm charcoal with the PrivacySafe flame, `#EF2008` to `#FF6428`, on primary buttons, progress bars and highlights. The cool logo gradient (`#157EE9` to `#3ECC78`) appears only inside the logos.

**Type:** Stack Sans (Stack Sans Text) and then Inter, both bundled and SIL OFL 1.1, then libre fallbacks (Liberation Sans, DejaVu Sans, Noto Sans, Roboto) and generic families. No proprietary font is named; emoji fonts are listed only to supply emoji glyphs. Exported contact cards and pages use the same families and charcoal surfaces.

**Kept on purpose:** rounded pill buttons, the spacing and shape tokens, the always-dark photo editor, and white tiles behind QR codes. The pixel-art code palettes in `pixelcode.js` are part of that code format and never change with the brand.

**Small phones:** every main screen is checked at 320 CSS pixels in English, German and Russian (`tests/browser/small_phones.py`): no sideways scrolling, nothing off-screen, no clipped button text.

**Apple HIG:** 44 by 44 point targets, 16 px fields, nothing under 11 points (the smallest text is 13 px), safe areas, Reduce Motion, and Increase Contrast (`prefers-contrast: more`: stronger dividers and field borders, secondary text closer to the main text, thicker link underlines). Buttons use sentence case, Locker's established style.

## Mobile UI guidelines review (November 2026)

Reviewed against the PrivacySafe, Ivy Cyber and Foundation mobile-first UI guidelines (PrivacySafe Locker and all-apps documents), keeping Locker's pill buttons and PrivacySafe colors. Measured at 390 CSS pixels wide:

| Screen | Before | After |
|---|---|---|
| Home (page height) | 1,171 px | 936 px |
| Home tiles (each) | 128 to 141 px | 64 px (icon beside label) |
| Done (page height) | 1,836 px | 1,380 px |
| Footer (every screen) | 434 px | about 300 px |

**Followed:** one obvious primary action per screen (Share where the device has a share sheet, otherwise Copy); the QR code behind its own button (progressive disclosure), still blurred until tapped because it holds the key; Show and Copy side by side under the link; every target at least 48 by 48 CSS pixels; a single column on phones; safe areas; the existing tokens, pills, colors and components (the compact layout is one labeled section at the end of `client/css/locker.css`).

**Deviations, on purpose:** the guidelines' "email and emoji recognition" section describes an earlier access design; Locker now uses Words or Emojis with no email (docs/ACCESS.md), and the guidelines' cautions still apply (a recognition cue is not cryptographic proof). Footer text links keep 44 px targets (above WCAG 2.2's 24 px) to keep the footer short.
