/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * File safety checks for decrypted Lockers. Everything here runs in the recipient's
 * browser after decryption: nothing is sent anywhere and the server learns nothing.
 *
 *   cleanName(name)       removes right-to-left overrides, invisible and control
 *                         characters, path separators and reserved names
 *   splitName(name)       {base, ext} with the real extension, lowercase
 *   isExecutable(name)    programs, installers, scripts and macro-enabled Office files
 *   sniff(bytes)          what the first bytes say the file really is
 *   mismatch(name, bytes) a short description when the bytes contradict the extension
 *   viewMime(mime)        the type to open in a new tab, or null (download only)
 *   normalizeMime(mime)   a strict type/subtype, or application/octet-stream
 *   typeFor(name)         the type for an extension, used when the browser gives none
 *   macros(bytes)         true when an OpenDocument or Office file holds macros or scripts
 *
 * Libre and open formats are first class: OpenDocument (LibreOffice, Collabora,
 * Calligra) including templates and flat XML, EPUB, Ogg (Vorbis, Opus, Speex, Theora),
 * FLAC, WavPack, WebM and Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster, Krita,
 * GIMP and Blender.
 */
(function (root) {
  'use strict';

  // Bidirectional overrides and isolates, zero-width and other invisible format
  // characters, the BOM, soft hyphen, variation selectors and tag characters, plus
  // C0/C1 controls. Any of these can make a name display differently from what it is.
  var INVISIBLE = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFF8]|\uDB40[\uDC00-\uDDEF]/g;
  var RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

  function cleanName(value, fallback) {
    fallback = fallback || 'Locker-file';
    var name = String(value == null ? '' : value).normalize('NFC')
      .replace(INVISIBLE, '')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[.\s]+|[.\s]+$/g, '');
    if (name.length > 180) {
      var parts = splitName(name);
      var ext = parts.ext ? '.' + parts.ext.slice(0, 16) : '';
      name = parts.base.slice(0, 180 - ext.length) + ext;
    }
    if (!name || RESERVED.test(name)) return fallback;
    return name;
  }

  function splitName(name) {
    var s = String(name || '');
    var dot = s.lastIndexOf('.');
    if (dot <= 0 || dot === s.length - 1) return {base: s, ext: ''};
    var ext = s.slice(dot + 1).toLowerCase();
    if (!/^[\p{L}\p{N}_+-]{1,16}$/u.test(ext)) return {base: s, ext: ''};
    return {base: s.slice(0, dot), ext: ext};
  }

  // Files that can run code when opened. Macro-enabled Office formats included.
  var EXECUTABLE = ['exe', 'msi', 'msix', 'msp', 'com', 'scr', 'pif', 'cpl', 'dll', 'sys', 'apk', 'aab', 'xapk',
    'appimage', 'deb', 'rpm', 'snap', 'flatpak', 'run', 'bin', 'sh', 'bash', 'zsh', 'csh', 'ksh', 'command',
    'bat', 'cmd', 'ps1', 'psm1', 'psd1', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'hta', 'lnk', 'reg', 'inf',
    'jar', 'app', 'pkg', 'dmg', 'scpt', 'workflow', 'desktop', 'py', 'pyw', 'pl', 'rb', 'php',
    'docm', 'dotm', 'xlsm', 'xltm', 'xlam', 'pptm', 'potm', 'ppsm', 'sldm', 'iso', 'img', 'vhd', 'vhdx',
    // Office suite and browser extensions install code; .bas is Basic macro source.
    'oxt', 'bas', 'xpi', 'crx', 'flatpakref', 'flatpakrepo',
    // Web pages run scripts when opened from disk.
    'html', 'htm', 'xhtml', 'shtml', 'mht', 'mhtml'];
  function isExecutable(name) { return EXECUTABLE.indexOf(splitName(name).ext) >= 0; }

  // Magic numbers, checked against the start of the decrypted file.
  var SIGS = [
    {kind: 'windows-program', label: 'a Windows program', test: function (b) { return b[0] === 0x4D && b[1] === 0x5A; }},
    {kind: 'elf-program', label: 'a GNU/Linux or Android program', test: function (b) { return b[0] === 0x7F && b[1] === 0x45 && b[2] === 0x4C && b[3] === 0x46; }},
    {kind: 'mac-program', label: 'a macOS program', test: function (b) {
      var w = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
      return w === 0xFEEDFACE || w === 0xFEEDFACF || w === 0xCEFAEDFE || w === 0xCFFAEDFE || w === 0xCAFEBABE; }},
    {kind: 'script', label: 'a script', test: function (b) { return b[0] === 0x23 && b[1] === 0x21; }},
    {kind: 'pdf', label: 'a PDF', test: function (b) { return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; }},
    {kind: 'png', label: 'a PNG image', test: function (b) { return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47; }},
    {kind: 'jpeg', label: 'a JPEG image', test: function (b) { return b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF; }},
    {kind: 'gif', label: 'a GIF image', test: function (b) { return b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38; }},
    {kind: 'webp', label: 'a WebP image', test: function (b) { return ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP'; }},
    {kind: 'wav', label: 'a WAV recording', test: function (b) { return ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WAVE'; }},
    {kind: 'odf', label: null, test: function (b) { return zipMimetype(b).indexOf('application/vnd.oasis.opendocument.') === 0; },
      labelFor: function (b) { var m = zipMimetype(b).slice(35).replace(/-template$/, ''); return {text: 'an OpenDocument text', spreadsheet: 'an OpenDocument spreadsheet',
        presentation: 'an OpenDocument presentation', graphics: 'an OpenDocument drawing', formula: 'an OpenDocument formula', base: 'an OpenDocument database',
        chart: 'an OpenDocument chart', image: 'an OpenDocument image', 'text-master': 'an OpenDocument master document', 'text-web': 'an OpenDocument web page template'}[m] || 'an OpenDocument file'; }},
    {kind: 'epub', label: 'an EPUB book', test: function (b) { return zipMimetype(b) === 'application/epub+zip'; }},
    {kind: 'ora', label: 'an OpenRaster image', test: function (b) { return zipMimetype(b) === 'image/openraster'; }},
    {kind: 'kra', label: 'a Krita image', test: function (b) { return zipMimetype(b) === 'application/x-krita'; }},
    {kind: 'zip', label: 'a ZIP archive', test: function (b) { return b[0] === 0x50 && b[1] === 0x4B && (b[2] === 3 || b[2] === 5 || b[2] === 7); }},
    {kind: 'xcf', label: 'a GIMP image', test: function (b) { return ascii(b, 0, 9) === 'gimp xcf '; }},
    {kind: 'blend', label: 'a Blender file', test: function (b) { return ascii(b, 0, 7) === 'BLENDER'; }},
    {kind: 'jxl', label: 'a JPEG XL image', test: function (b) { return (b[0] === 0xFF && b[1] === 0x0A) || (ascii(b, 4, 4) === 'JXL ' && b[3] === 0x0C); }},
    {kind: 'wavpack', label: 'a WavPack recording', test: function (b) { return ascii(b, 0, 4) === 'wvpk'; }},
    {kind: 'fodf', label: 'an OpenDocument flat XML file', test: function (b) { var t = ascii(b, 0, Math.min(b.length, 512)); return /^(\uFEFF)?\s*<\?xml[^>]*>\s*<office:document[\s>]/.test(t); }},
    {kind: 'gzip', label: 'a compressed archive', test: function (b) { return b[0] === 0x1F && b[1] === 0x8B; }},
    {kind: '7z', label: 'a 7-Zip archive', test: function (b) { return b[0] === 0x37 && b[1] === 0x7A && b[2] === 0xBC && b[3] === 0xAF; }},
    {kind: 'rar', label: 'a RAR archive', test: function (b) { return ascii(b, 0, 4) === 'Rar!'; }},
    {kind: 'ole', label: 'an older Office file', test: function (b) { return b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0; }},
    {kind: 'avif', label: 'an AVIF image', test: function (b) { return ascii(b, 4, 4) === 'ftyp' && /^avi[fs]$/.test(ascii(b, 8, 4)); }},
    {kind: 'heif', label: 'a HEIC photo', test: function (b) { return ascii(b, 4, 4) === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(ascii(b, 8, 4)); }},
    {kind: 'mp4', label: 'a video or audio file', test: function (b) { return ascii(b, 4, 4) === 'ftyp'; }},
    {kind: 'ogg', label: 'an Ogg media file', test: function (b) { return ascii(b, 0, 4) === 'OggS'; }},
    {kind: 'webm', label: 'a WebM or Matroska file', test: function (b) { return b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3; }},
    {kind: 'mp3', label: 'an MP3 recording', test: function (b) { return ascii(b, 0, 3) === 'ID3' || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0 && b[1] !== 0xFF); }},
    {kind: 'flac', label: 'a FLAC recording', test: function (b) { return ascii(b, 0, 4) === 'fLaC'; }},
    {kind: 'html', label: 'a web page', test: function (b) {
      var head = ascii(b, 0, Math.min(b.length, 512)).replace(/^\uFEFF?\s+/, '').toLowerCase();
      return /^<!doctype html|^<html[\s>]|^<head[\s>]|^<script[\s>]|^<body[\s>]|^<iframe[\s>]/.test(head); }}
  ];
  // ODF, EPUB, OpenRaster and Krita store a "mimetype" file first, uncompressed.
  function zipMimetype(b) {
    if (b.length < 40 || b[0] !== 0x50 || b[1] !== 0x4B || b[2] !== 3 || b[3] !== 4) return '';
    var nameLen = b[26] | (b[27] << 8), extra = b[28] | (b[29] << 8), size = b[18] | (b[19] << 8);
    if (nameLen !== 8 || ascii(b, 30, 8) !== 'mimetype' || b[8] !== 0 || size > 80) return '';
    return ascii(b, 38 + extra, size);
  }
  function ascii(b, at, n) { var s = ''; for (var i = at; i < at + n && i < b.length; i++) s += String.fromCharCode(b[i]); return s; }

  function sniff(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if (b.length < 2) return null;
    for (var i = 0; i < SIGS.length; i++) if (SIGS[i].test(b)) return {kind: SIGS[i].kind, label: SIGS[i].labelFor ? SIGS[i].labelFor(b) : SIGS[i].label};
    return null;
  }

  // Which sniffed kinds each extension may legitimately have. Extensions not listed
  // are not checked (plain text and many formats have no reliable signature).
  var EXPECT = {
    jpg: ['jpeg'], jpeg: ['jpeg'], jfif: ['jpeg'], png: ['png'], apng: ['png'], gif: ['gif'], webp: ['webp'], pdf: ['pdf'],
    jxl: ['jxl'], avif: ['avif'], heic: ['heif'], heif: ['heif'], xcf: ['xcf'], ora: ['ora'], kra: ['kra'], blend: ['blend'],
    wav: ['wav'], mp3: ['mp3'], flac: ['flac'], wv: ['wavpack'],
    ogg: ['ogg'], oga: ['ogg'], ogv: ['ogg'], ogx: ['ogg'], opus: ['ogg'], spx: ['ogg'],
    mp4: ['mp4', 'avif', 'heif'], m4a: ['mp4'], m4v: ['mp4'], mov: ['mp4'],
    webm: ['webm'], mkv: ['webm'], mka: ['webm'], mks: ['webm'], mk3d: ['webm'],
    zip: ['zip', 'odf', 'epub', 'ora', 'kra'], gz: ['gzip'], tgz: ['gzip'], svgz: ['gzip'], '7z': ['7z'], rar: ['rar'],
    docx: ['zip'], xlsx: ['zip'], pptx: ['zip'], fcstd: ['zip'],
    epub: ['epub', 'zip'],
    doc: ['ole'], xls: ['ole'], ppt: ['ole'],
    txt: [null, 'script'], md: [null], csv: [null], json: [null], svg: [null, 'html'], xml: [null, 'fodf'],
    fodt: ['fodf'], fods: ['fodf'], fodp: ['fodf'], fodg: ['fodf']
  };
  // OpenDocument: documents, templates, master documents. Some tools write them
  // without the leading mimetype entry, so a plain ZIP is accepted too.
  ['odt', 'ods', 'odp', 'odg', 'odf', 'odb', 'odc', 'odi', 'odm', 'ott', 'ots', 'otp', 'otg', 'oth', 'otm'].forEach(function (e) { EXPECT[e] = ['odf', 'zip']; });
  var DANGEROUS = ['windows-program', 'elf-program', 'mac-program', 'script', 'html'];

  function mismatch(name, bytes) {
    var ext = splitName(name).ext, found = sniff(bytes);
    if (!ext) return found && DANGEROUS.indexOf(found.kind) >= 0 ? found.label : null;
    var want = EXPECT[ext];
    if (!want) return null;
    var kind = found ? found.kind : null;
    if (want.indexOf(kind) >= 0) return null;
    // Text-like extensions only complain about programs or web pages.
    if (want.indexOf(null) >= 0) return kind && DANGEROUS.indexOf(kind) >= 0 && want.indexOf(kind) < 0 ? found.label : null;
    return found ? found.label : 'not ' + (ext === 'jpg' || ext === 'jpeg' ? 'a JPEG image' : 'a .' + ext + ' file');
  }

  function normalizeMime(mime) {
    var m = String(mime || '').toLowerCase().split(';')[0].trim();
    return /^[a-z0-9][a-z0-9.+-]{0,63}\/[a-z0-9][a-z0-9.+-]{0,126}$/.test(m) ? m : 'application/octet-stream';
  }

  // "View in browser" opens a new tab, so only types the browser shows as inert
  // media qualify. Text of any kind opens as plain text. SVG, HTML, XML, PDF and
  // everything else are download only.
  var VIEW_MEDIA = /^(image\/(png|apng|jpeg|gif|webp|avif|jxl|bmp|x-icon)|audio\/(mpeg|mp4|ogg|opus|wav|wave|x-wav|webm|aac|flac|x-flac|x-m4a|x-matroska)|video\/(mp4|webm|ogg|quicktime|x-matroska))$/;
  function viewMime(mime) {
    var m = normalizeMime(mime);
    if (VIEW_MEDIA.test(m)) return m;
    if (/^text\//.test(m) || m === 'application/json') return 'text/plain;charset=utf-8';
    return null;
  }

  // Types for extensions browsers often leave blank (common on GNU/Linux and for
  // libre formats), so the recipient gets the right preview or download.
  var TYPES = {
    odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet',
    odp: 'application/vnd.oasis.opendocument.presentation', odg: 'application/vnd.oasis.opendocument.graphics',
    odf: 'application/vnd.oasis.opendocument.formula', odb: 'application/vnd.oasis.opendocument.base',
    odc: 'application/vnd.oasis.opendocument.chart', odi: 'application/vnd.oasis.opendocument.image',
    odm: 'application/vnd.oasis.opendocument.text-master', ott: 'application/vnd.oasis.opendocument.text-template',
    ots: 'application/vnd.oasis.opendocument.spreadsheet-template', otp: 'application/vnd.oasis.opendocument.presentation-template',
    otg: 'application/vnd.oasis.opendocument.graphics-template', oth: 'application/vnd.oasis.opendocument.text-web',
    otm: 'application/vnd.oasis.opendocument.text-master-template',
    fodt: 'application/vnd.oasis.opendocument.text-flat-xml', fods: 'application/vnd.oasis.opendocument.spreadsheet-flat-xml',
    fodp: 'application/vnd.oasis.opendocument.presentation-flat-xml', fodg: 'application/vnd.oasis.opendocument.graphics-flat-xml',
    epub: 'application/epub+zip', ora: 'image/openraster', kra: 'application/x-krita', xcf: 'image/x-xcf', blend: 'application/x-blender',
    ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', spx: 'audio/ogg', ogv: 'video/ogg', ogx: 'application/ogg',
    flac: 'audio/flac', wv: 'audio/x-wavpack', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4',
    webm: 'video/webm', mkv: 'video/x-matroska', mka: 'audio/x-matroska', mk3d: 'video/x-matroska', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime',
    webp: 'image/webp', avif: 'image/avif', jxl: 'image/jxl', png: 'image/png', apng: 'image/apng', gif: 'image/gif',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', heic: 'image/heic', heif: 'image/heif', svg: 'image/svg+xml',
    txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', pdf: 'application/pdf'
  };
  function typeFor(name) { return TYPES[splitName(name).ext] || ''; }

  // Reads a ZIP's central directory (no decompression). True when it holds macro or
  // script code: OpenDocument Basic/ modules or Scripts/ (Python, JavaScript, BeanShell),
  // or an Office vbaProject.bin. Such files keep their usual extension, so the
  // extension alone can't tell.
  function macros(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if (b.length < 22 || b[0] !== 0x50 || b[1] !== 0x4B) return false;
    var u16 = function (o) { return b[o] | (b[o + 1] << 8); }, u32 = function (o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; };
    var eocd = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (b[i] === 0x50 && b[i + 1] === 0x4B && b[i + 2] === 5 && b[i + 3] === 6) { eocd = i; break; }
    if (eocd < 0) return false;
    var count = Math.min(u16(eocd + 10), 20000), at = u32(eocd + 16);
    for (var n = 0; n < count && at + 46 <= b.length; n++) {
      if (u32(at) !== 0x02014B50) return false;
      var len = u16(at + 28), name = ascii(b, at + 46, Math.min(len, 255));
      if (/^Basic\/[^/]+\/(?!script-lb\.xml$|dialog-lb\.xml$)[^/]+\.xml$/i.test(name) || /^Scripts\/.+[^/]$/i.test(name) || /(^|\/)vbaProject\.bin$/i.test(name)) return true;
      at += 46 + len + u16(at + 30) + u16(at + 32);
    }
    return false;
  }

  var api = {typeFor: typeFor, macros: macros, cleanName: cleanName, splitName: splitName, isExecutable: isExecutable, sniff: sniff, mismatch: mismatch,
    normalizeMime: normalizeMime, viewMime: viewMime, EXECUTABLE: EXECUTABLE};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerFileSafety = api;
}(typeof self !== 'undefined' ? self : this));
