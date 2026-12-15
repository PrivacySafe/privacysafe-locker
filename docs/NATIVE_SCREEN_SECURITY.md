<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# Screen security in the native wrappers (specification)

The web app does what a web page can (see `client/js/lockdown.js`, "Screen security"): it hides
everything when the page is hidden, opts text fields out of spellcheck and writing extensions,
and opts the page out of browser translation. A web page cannot block screenshots or an
operating system's AI assistant reading the screen. The Android and iOS wrappers can do more,
and should, matching Signal (signal.org/blog/protecting-your-privacy, 20 November 2026). The
wrappers are not in this repository; this is what they should implement.

## Both platforms

- A **Screen security** setting, on by default, mirroring the web app's (the web app keeps its
  choice in `localStorage` key `locker-screen-security`; the wrapper should read it, or offer its
  own and write the same value, so one switch controls both).
- Turning it off shows a warning and asks to confirm: "Turning this off may let your device and
  its AI assistant capture what Locker shows."
- Never put Locker content in notifications (Locker sends none today).

## Android

- Set `WindowManager.LayoutParams.FLAG_SECURE` on the activity hosting the WebView while screen
  security is on. This blocks screenshots, screen recording and the recents thumbnail, and keeps
  assistants that capture the screen from seeing Locker. It also blocks the user's own
  screenshots: say so in the setting's description.
- Signal's experience: on some vendors' Android builds, an app can't tell when a screenshot was
  attempted once screenshots are disabled. Signal instead detects an assistant reading the screen
  and then turns screen security on. If FLAG_SECURE always on is too disruptive, follow that
  approach where detection is reliable, and keep FLAG_SECURE on by default elsewhere.
- Don't declare support for Gemini's app access feature, so Gemini can't read Locker's content
  directly.

## iOS and iPadOS

- Hide content in the app switcher: on `sceneWillResignActive`, cover the WebView with a plain
  view; remove it on `sceneDidBecomeActive`.
- Block screenshots and Siri AI's onscreen reading while screen security is on, as Signal's
  "Block Siri AI" does on iOS 27, using the technique Signal ships (render protected content in a
  layer the system excludes from capture). Verify on each iOS release; there is no documented
  public API for this, which Signal also notes.
- Point users to Settings > Siri > Excluded Apps (iOS 27.2 and later) to exclude the Locker app.

## macOS and desktop browsers

No reliable screenshot blocking is available (Signal reports the same for macOS). Users should
add their browser to System Settings > Siri > Excluded Apps, and on Windows add the Locker
address to Recall's website filter or turn Recall off. The docs page `ai-assistants` explains this.

## Not possible anywhere today

Blocking an assistant from reading content already saved on the device (downloaded files),
through the clipboard, or through accessibility permissions a user granted to an assistant app.
