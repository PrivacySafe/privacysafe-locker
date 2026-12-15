<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Photo editor

When a photo (JPEG, PNG, WebP, AVIF, HEIC or BMP) is about to be locked, the Lock it step shows a preview and **Edit photo**. Everything happens on a canvas in the browser (`client/js/photo-editor.js`); no outside code, model or service is used.

- **Hide** (the first tab): Pixelate, Blur or Fill, as a Box or a Brush with an adjustable size. Pixelate and blur work from a much smaller copy, so the detail is discarded, not just softened (the browser test measures this). For text that must never be read, use Fill. **Find faces** appears only in browsers with a built-in face detector (`window.FaceDetector`); everywhere else, faces are covered with the box or brush.
- **Crop**: drag the area to keep, freely or as a square, then Apply crop.
- **Adjust**: Touch up (an automatic levels correction), Brightness, Contrast, Color and Warmth, previewed live. These work pixel by pixel, so every browser gives the same result.
- **Rotate** a quarter turn at a time. **Undo** steps back (up to 12 steps; Ctrl+Z or Cmd+Z too).

Done saves a new file from the canvas (PNG stays PNG; everything else becomes JPEG), so none of the original's hidden details come along, and the Lock it step doesn't need to strip them again. Very large photos are edited at up to 4096 pixels on the long side.

Limitations: drawing on the photo needs a pointer (mouse, pen or finger). Keyboard users can rotate, adjust, touch up and use Find faces where it exists.

## Tools (like Signal's editor)

- **Hide:** draw anywhere to blur (the default, as in Signal), or pixelate or fill, with a brush or a box. Find faces appears where the browser can detect faces on the device; detection misses some faces, so the brush is always there. For text that must never be read, use Fill: blur and pixels can sometimes be undone.
- **Draw:** a pen in six named colors (white, black, orange, yellow, blue, green; each has a name for screen readers) with a size slider.
- **Text:** type, then tap where it goes; outlined so it reads on any background.
- **Crop, Adjust, Rotate, Flip**, and Undo (up to 12 steps).

Every edit is drawn into the pixels of a new copy, made on this device; nothing is layered on top that could be removed, and the original's hidden details don't carry over. The tools sit in one row that scrolls sideways on narrow phones.

## View once

On the Lock it step, View once (one tap) sets the Locker to open once and then be deleted; it is the same as choosing one open in the detailed options and stays in step with it, with the warning that whoever opens the link first uses the open. When a recipient opens the last allowed open, a notice beside the content says it's now deleted from the server and to save it if they need it.

Tested in `tests/browser/editor_view_once.py` (pixels change for each tool; View once opens once and is gone; axe; no overflow at 320 px).

