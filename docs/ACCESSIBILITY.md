<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Accessibility

PrivacySafe Locker aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at Level AA, which also covers WCAG 2.0 and 2.1 AA, and meets many Level AAA criteria where that does not weaken privacy or security. This statement covers the web app, the browser extension and the documentation site. It is based on automated and scripted testing; it is not a formal conformance claim, and some things are not yet tested (see the end).

## How it is tested

Every release runs these suites in Chromium (tools/release-checks.sh):

- **Every screen, both themes and right to left** (tests/browser/wcag_full.py): about 44 screens, including the extension, access and Plans, Hide or reveal, and the recipient's screens, checked with axe-core against all WCAG 2.0, 2.1 and 2.2 A and AA rules, and against AAA rules and best practices. Scripted checks for what automated rules miss: 2.5.8 target size (24 px), 2.5.5 (44 px), 1.4.12 text spacing (the WCAG override causes no clipped text and no sideways scrolling), 2.4.7 focus visible and 2.4.11 focus not obscured (every control reached with Tab shows a focus indicator and is not hidden under the sticky header or footer), and 2.1.2 no keyboard trap.
- **The documentation site** (tests/browser/docs_a11y.py): every page in English plus right-to-left and Japanese samples: axe A and AA, target size, text spacing, reflow at 320 px, focus visible, a text version for every figure and video, and no video that plays by itself.
- **Earlier suites** for keyboard use, small phones, 200% zoom, landscape and tablets, reduced motion, light and dark themes, Apple's interface guidelines, and the accessible names of every control.

## Results (26 November 2026)

- Zero axe-core WCAG A and AA violations on every screen in the dark and light themes, and in Arabic (right to left), German, Japanese, Hindi and Russian; zero on every documentation page.
- AA is the gate everywhere. AAA and best-practice findings from axe-core are reported, not required. Every target outside sentences is at least 44 px (AAA 2.5.5).
- Text spacing, focus visibility and focus-not-obscured checks pass everywhere.
- Contrast: the dark theme's text meets AAA enhanced contrast (7:1). The light theme uses the PrivacySafe light palette, which meets AA: body text 16.7:1, secondary text 7.3:1, captions 5.2:1, links 6.5:1, white text on the button gradient 4.68:1 or better, and 3:1 or better for outlines and icons.

## Level AAA criteria met

1.4.6 enhanced contrast (the app's dark theme), 1.4.8 visual presentation (light and dark themes, text that reflows, no justified text), 2.1.3 keyboard with no exceptions, 2.2.3 no timing (nothing times out while you work; a passphrase pause is a security measure on repeated wrong answers), 2.3.2 three flashes (no flashing content), 2.4.8 location (breadcrumbs in the documentation), 2.5.5 target size (with the exceptions below), 2.5.6 concurrent input mechanisms, 3.3.6 error prevention (everything that sends or deletes asks first or can be undone).

## Known exceptions and limits

- **Brand-orange buttons in the documentation site** reach 5.97:1 (AA) but not 7:1 (AAA): no text color reaches 7:1 on the brand orange.
- **Videos** in the documentation are silent screen recordings; each has a step-by-step text version (1.2.1). There is no audio, so captions and sign language do not apply.
- **Access Words and Access Emojis** ask you to recognize your own words or emojis among others; you can also copy and paste them, and nothing blocks password managers (3.3.8).

## Tell us

If anything in Locker is hard to use with your setup, please report it; accessibility problems are treated as bugs.
