<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Take photo

A Take photo button sits under the home tiles (back camera) and beside Add photo in Share contact (front camera). It is shown only where a camera can work, and it looks and behaves the same on phones and desktops: the photo goes into the same Lock it step as a chosen file.

**Phones and tablets** (browsers that support `<input capture>`): the device's own camera app opens, with its focus, flash and HDR. Locker never gets camera access; it receives only the finished photo, exactly like choosing a file. Location and other details are removed on the Lock it step as for any JPEG, PNG or WebP photo.

**Desktops**: a Locker viewfinder opens. The camera starts only when the person presses Take photo and the browser grants permission. It stops the moment the picture is taken, the viewfinder is closed, or the tab is hidden. The picture is drawn to a canvas and saved as a new JPEG named Photo.jpg, so it carries no location, camera model or time. Frames never leave the device; nothing is uploaded until the person locks the photo, encrypted like any file. The microphone is never requested. Switch camera appears when there is more than one.

The viewfinder needs a secure context (HTTPS, or a .onion address in Tor Browser) and `Permissions-Policy: camera=(self)`, which the server and the nginx and Apache templates send. The microphone is allowed for this site too, for voice memos and video (see CAPTURE.md); location and the rest stay off. Browsers that block cameras (Tor Browser's safest level, for example) simply don't show the button, and Add photo or Choose a file still work. Read a code in Secrets doesn't offer a camera, because pixel art codes must be read pixel for pixel from the original image.

Code: `client/js/camera.js`. Tested in `tests/browser/contact_camera_safety.py` with Chromium's fake camera. The phone path is the browser's own file input with `capture` and needs a real phone to check.
