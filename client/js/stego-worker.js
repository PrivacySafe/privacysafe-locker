/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Worker for "Hide or reveal" (experimental), started only when the person uses it and terminated
 * when they leave. Reuses encryption.js (passphrase normalization and scrypt) unchanged, with
 * stego-core.js (PSS1) and stego-png.js (PNG carrier). Nothing leaves the device.
 *
 *   hide-photo  {file, mode, secret, type, content} -> {png: Uint8Array, verified: true}
 *   reveal-photo {file, mode, secret}               -> {type, content}
 *   seal-text   {mode, secret, type, content}       -> {bytes: Uint8Array}
 *   open-text   {mode, secret, bytes}               -> {type, content}
 */
'use strict';
importScripts('encryption.js', 'stego-core.js', 'stego-png.js');
const MAX_FILE = 20 * 1024 * 1024, MAX_PIXELS = 12000000;

// JPEG dimensions from the frame header, read before anything is decoded (AUD-029): markers are
// walked with bounds checks (fill bytes and stand-alone markers allowed); anything unexpected,
// truncated or without a frame header means the photo is refused, never handed to a decoder.
function jpegSize(b) {
  if (b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8 || b[2] !== 0xFF) return null;
  let i = 2, guard = 0;
  while (i + 3 < b.length && guard++ < 10000) {
    if (b[i] !== 0xFF) return null;
    let m = b[i + 1];
    while (m === 0xFF && i + 2 < b.length) { i++; m = b[i + 1]; }   // fill bytes
    if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }   // no length
    if (m === 0xD9 || m === 0xDA) return null;   // image data or end before a frame header
    if (i + 3 >= b.length) return null;
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      if (len < 8) return null;
      const height = (b[i + 5] << 8) | b[i + 6], width = (b[i + 7] << 8) | b[i + 8];
      return width && height ? {width, height} : null;
    }
    i += 2 + len;
  }
  return null;
}
const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
async function readPhoto(file) {
  if (!(file instanceof Blob) || file.size > MAX_FILE) throw Error('The image is too large (20 MB at most)');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (PNG_SIG.every((v, k) => bytes[k] === v)) return lockerStegoPng.decode(bytes);   // own parser: checked before inflating
  const size = jpegSize(bytes);
  if (!size) throw Error('Use a PNG or JPEG photo');   // unsupported or damaged: refused before any decoding
  if (size.width * size.height > MAX_PIXELS) throw Error('The image is too large (12 megapixels at most)');
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') throw Error('This browser cannot read this kind of photo here. Use a PNG photo.');
  const bmp = await createImageBitmap(file);
  if (bmp.width !== size.width || bmp.height !== size.height || bmp.width * bmp.height > MAX_PIXELS) { bmp.close(); throw Error('Use a PNG or JPEG photo'); }
  const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d');
  g.drawImage(bmp, 0, 0); bmp.close();
  const d = g.getImageData(0, 0, c.width, c.height).data;
  return {width: c.width, height: c.height, channels: 4, data: new Uint8Array(d.buffer)};
}
function protection(e) { return {mode: e.mode, secret: e.mode === 'key' ? new Uint8Array(e.secret) : String(e.secret || '')}; }

async function handle(e) {
  if (e.action === 'hide-photo') {
    let img = await readPhoto(e.file);
    const max = Math.min(lockerStegoPng.capacity(img), PSS.BUCKETS[PSS.BUCKETS.length - 1]);
    const payload = await pssSeal(Object.assign(protection(e), {carrier: 'png', type: e.type || 'text', content: e.content, max}));
    lockerStegoPng.embed(img, payload);
    const png = await lockerStegoPng.encode(img);
    img = null;   // released before verification reads the result back (one full image in memory, not two)
    // Verify: read the finished carrier back and open it before handing it over.
    const back = await lockerStegoPng.decode(png), check = await pssOpen(Object.assign(protection(e), {carrier: 'png', bytes: lockerStegoPng.extract(back, payload.length)}));
    if (check.content !== String(e.content || '')) throw Error('Could not verify the hidden message');
    return {png, verified: true, transfer: [png.buffer]};
  }
  if (e.action === 'reveal-photo') {
    const img = await readPhoto(e.file);
    return pssOpen(Object.assign(protection(e), {carrier: 'png', bytes: lockerStegoPng.extract(img, PSS.BUCKETS[PSS.BUCKETS.length - 1])}));
  }
  if (e.action === 'seal-text') return {bytes: await pssSeal(Object.assign(protection(e), {carrier: 'text', type: e.type || 'text', content: e.content, max: 512}))};
  if (e.action === 'open-text') return pssOpen(Object.assign(protection(e), {carrier: 'text', bytes: new Uint8Array(e.bytes)}));
  throw Error('Unsupported action');
}
onmessage = function (event) {
  const e = event.data || {};
  handle(e).then(function (r) { const t = r.transfer || []; delete r.transfer; postMessage(Object.assign({id: e.id}, r), t); },
                 function (err) { postMessage({id: e.id, error: String(err && err.message || 'Something went wrong')}); });
};
