<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Capture: photo, video and voice memos

The home screen has one Capture row under the four tiles: **Photo**, **Video** and **Voice**. Each button appears only where it can work. Whatever is captured goes through the same Lock it step as a chosen file and is encrypted on the device. Nothing is sent anywhere while capturing, and no outside service is involved.

## Photo
See CAMERA.md. On phones the device's own camera app opens, and Locker never gets camera access. On desktops, Locker's viewfinder saves a new JPEG with no hidden details.

## Video and voice memos
Recorded in the browser with MediaRecorder (`client/js/recorder.js`), in the most open format the browser offers: WebM with Opus (and VP9 or VP8 video) where available, otherwise MP4 (Safari).

- **Voice memos start recording at once**, so a memo can be captured quickly. Videos open a viewfinder first so they can be framed, then Record.
- **Limits:** voice memos stop at 15 minutes or 20 MB, videos at 3 minutes or 90 MB, whichever comes first. The limit is shown before recording starts, and recording stops by itself at the limit. To change them, edit `LIMITS` in `recorder.js`; keep them below the server's file size limit.
- **The microphone and camera turn off** as soon as recording stops, the sheet closes, or the tab is hidden (what was recorded so far is kept and can be reviewed).
- Recordings carry no location. Play back before using; Record again discards the take.

## High-frequency guard
Near-ultrasonic tones (17.8 to 24.2 kHz, mostly above what adults hear) are used by some cross-device tracking beacons and can carry data as a side channel. The interface calls this the high-frequency guard: 17.8 kHz is below the usual 20 kHz ultrasound threshold, and a detected tone shows something is emitting, not who or why, so the message says the source is unknown. While the microphone is open, every analyser frame (about ten a second) is checked by `client/js/ultrasonic.js`, up to the highest frequency the microphone delivers (about 24 kHz at the usual 48 kHz sample rate; Locker doesn't change the sample rate): a narrow tone standing at least 18 dB above the rest of that band, louder than -82 dBFS, for four frames in a row trips the guard. Then, at once:

- the microphone and camera are turned off;
- the recording is deleted (it may contain the beacon);
- the person is told the frequency that was heard and why the microphone was turned off, with Try again and Cancel.

To make those frequencies audible to the check, echo cancellation, noise suppression and automatic gain control are turned off for Locker's recordings. If a microphone's sample rate can't capture above 17.8 kHz (some Bluetooth headsets), the sheet says that ultrasonic tones can't be checked with it rather than implying they were.

Tested in `client/js/ultrasonic.test.js` (beacons from 17.9 to 24.1 kHz found; speech, loud audible tones, hiss and faint noise ignored) and in `tests/browser/capture_editor.py` with a 19 kHz test tone played into Chromium's microphone.

## Headers
The camera and microphone are allowed for Locker's own pages only: `Permissions-Policy: camera=(self), microphone=(self)`, sent by the server and the nginx and Apache templates. Location, payment and USB stay off.
