# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# WCAG 2.3.1 (Three Flashes or Below Threshold) check of a screen recording. Between consecutive
# frames (30 per second), pixels whose relative luminance changes by at least 0.10 with the
# darker state below 0.80 are counted inside every 341 x 256 px window (25% of 10 degrees of
# visual field at 1024 x 768, applied as CSS px); a change counts when that area exceeds 21,824 px
# (25% of the window). It passes when no one-second window holds more than 6 such changes
# (3 flashes, each a pair of opposing changes). Prints JSON: {"max_per_second": n, "pass": bool}.
import glob, json, os, shutil, subprocess, sys, tempfile
import numpy as np
from PIL import Image
W, H, AREA = 341, 256, 21824
def lum(f):
    a = np.asarray(Image.open(f).convert('RGB'), dtype=np.float64) / 255
    a = np.where(a <= 0.03928, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
def biggest(mask):
    ii = np.pad(mask.astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0))); h, w = mask.shape; bh, bw = min(H, h), min(W, w)
    return int((ii[bh:, bw:] - ii[:-bh, bw:] - ii[bh:, :-bw] + ii[:-bh, :-bw]).max())
def check(video):
    d = tempfile.mkdtemp(prefix='flash-frames-')
    try:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', 'fps=30', d + '/f%04d.png'], check=True)
        fs = sorted(glob.glob(d + '/f*.png')); prev = lum(fs[0]); changes = []
        for k, f in enumerate(fs[1:], 1):
            cur = lum(f); diff = cur - prev; darker = np.minimum(cur, prev)
            if max(biggest((s * diff >= 0.10) & (darker < 0.80)) for s in (1, -1)) > AREA: changes.append(k)
            prev = cur
    finally:
        shutil.rmtree(d, ignore_errors=True)   # frames are large: never leave them behind
    most = max((sum(1 for t in changes if s <= t < s + 30) for s in range(len(fs))), default=0)
    return {'frames': len(fs), 'max_per_second': most, 'pass': most <= 6}
if __name__ == '__main__':
    print(json.dumps(check(sys.argv[1])))
