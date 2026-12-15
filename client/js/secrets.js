/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Strong secret generation for PrivacySafe Locker: passwords, passphrases and
 * BIP-39-style recovery phrases. Inspired by PrivacySafe Bot, rewritten so that:
 *   - every random choice is uniform (rejection sampling on crypto.getRandomValues),
 *     so the bits shown are the bits you get;
 *   - passwords have an entropy floor; short memorable phrases are explicitly labeled;
 *   - words come from the PrivacySafe Positive Mnemonic Wordlist (psafe-mnemonic-en-v1).
 * Nothing here touches the network.
 */
(function (root) {
  'use strict';

  var MIN_BITS = 80;        // floor for anything this generator will make
  var STRONGEST_BITS = 128; // "secret agent tier"

  var CHARSETS = {
    lower: 'abcdefghijkmnopqrstuvwxyz',   // no l: confusable with 1 and I
    upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',    // no I or O
    digits: '23456789',                   // no 0 or 1
    symbols: '!#$%&*+-=?@^_~'             // no quotes, slashes or brackets: safe to paste anywhere
  };
  var PASSWORD_MAX = 64;
  var PASSPHRASE_MAX = 24;
  var MNEMONIC_WORDS = [12, 15, 18, 21, 24];

  function cryptoObj() {
    var c = (typeof root.crypto !== 'undefined' && root.crypto) || (typeof globalThis !== 'undefined' && globalThis.crypto);
    if (!c || !c.getRandomValues) throw Error('A secure random number generator is required');
    return c;
  }
  // Uniform integer in [0, n) by rejection sampling: no modulo bias.
  function randomInt(n) {
    if (!(n > 0 && n <= 0x100000000)) throw Error('Bad range');
    var limit = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1);
    do { cryptoObj().getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
  }
  function pick(arr) { return arr[randomInt(arr.length)]; }

  function pool(classes) {
    return Object.keys(CHARSETS).filter(function (k) { return classes[k]; })
      .map(function (k) { return CHARSETS[k]; }).join('');
  }
  function passwordBits(length, classes) {
    var p = pool(classes).length;
    return p ? length * Math.log2(p) : 0;
  }
  function passwordMinLength(classes) {
    var p = pool(classes).length;
    return p ? Math.ceil(MIN_BITS / Math.log2(p)) : Infinity;
  }
  function password(length, classes) {
    var chars = pool(classes);
    if (!chars) throw Error('Choose at least one kind of character');
    length = Math.min(PASSWORD_MAX, Math.max(passwordMinLength(classes), length | 0));
    // Every chosen class appears at least once; resample until it does. Uniform over
    // the qualifying strings; the bits shown stay a safe (slight) overestimate only
    // for very short lengths, and the floor keeps lengths well above that.
    for (;;) {
      var s = '';
      for (var i = 0; i < length; i++) s += chars[randomInt(chars.length)];
      var ok = Object.keys(CHARSETS).every(function (k) {
        return !classes[k] || [].some.call(s, function (c) { return CHARSETS[k].indexOf(c) >= 0; });
      });
      if (ok) return {value: s, length: length, bits: passwordBits(length, classes)};
    }
  }

  var DELIMITERS = {hyphen: '-', space: ' ', period: '.', digit: null, none: ''};
  function wordlist() {
    var w = (typeof module !== 'undefined' && module.exports) ? require('./wordlist-psafe-en-v1.js') : root.psafeWordlist;
    if (!w || w.words.length !== 2048) throw Error('Wordlist unavailable');
    return w;
  }
  function passphraseBits(words, delimiter) {
    return words * 11 + (delimiter === 'digit' ? (words - 1) * Math.log2(10) : 0);
  }
  function passphraseMinWords(delimiter) {
    return 4;
  }
  function passphrase(words, delimiter) {
    if (!(delimiter in DELIMITERS)) delimiter = 'hyphen';
    words = Math.min(PASSPHRASE_MAX, Math.max(passphraseMinWords(delimiter), words | 0));
    var list = wordlist().words, out = [];
    for (var i = 0; i < words; i++) {
      out.push(pick(list));
      if (delimiter === 'digit' && i < words - 1) out.push(String(randomInt(10)));
    }
    var sep = delimiter === 'digit' ? '' : DELIMITERS[delimiter];
    return {value: out.join(sep), words: words, bits: passphraseBits(words, delimiter)};
  }

  // BIP-39 encoding (entropy + SHA-256 checksum, 11-bit indexes) over the PrivacySafe
  // wordlist. Same sizing as BIP-39, different dictionary: not wallet-compatible.
  function mnemonicFromEntropy(bytes, sha256) {
    var ent = bytes.length * 8;
    if ([128, 160, 192, 224, 256].indexOf(ent) < 0) throw Error('Entropy must be 128-256 bits in steps of 32');
    var cs = ent / 32;
    return Promise.resolve(sha256(bytes)).then(function (hash) {
      var bits = '';
      for (var i = 0; i < bytes.length; i++) bits += bytes[i].toString(2).padStart(8, '0');
      bits += new Uint8Array(hash)[0].toString(2).padStart(8, '0').slice(0, cs);
      var list = wordlist().words, idx = [];
      for (var j = 0; j < bits.length; j += 11) idx.push(parseInt(bits.slice(j, j + 11), 2));
      return {indexes: idx, words: idx.map(function (n) { return list[n]; })};
    });
  }
  function subtleSha256(bytes) { return cryptoObj().subtle.digest('SHA-256', bytes); }
  function mnemonic(wordsCount) {
    if (MNEMONIC_WORDS.indexOf(wordsCount) < 0) wordsCount = 12;
    var bytes = new Uint8Array(wordsCount * 11 * 32 / 33 / 8);
    cryptoObj().getRandomValues(bytes);
    return mnemonicFromEntropy(bytes, subtleSha256).then(function (m) {
      return {value: m.words.join(' '), words: wordsCount, bits: bytes.length * 8, dictionary: wordlist().id};
    });
  }
  function mnemonicIsValid(phrase) {
    var list = wordlist().words, words = String(phrase).trim().split(/\s+/);
    if (MNEMONIC_WORDS.indexOf(words.length) < 0) return Promise.resolve(false);
    var idx = words.map(function (w) { return list.indexOf(w); });
    if (idx.some(function (i) { return i < 0; })) return Promise.resolve(false);
    var bits = idx.map(function (i) { return i.toString(2).padStart(11, '0'); }).join('');
    var ent = bits.length * 32 / 33, bytes = new Uint8Array(ent / 8);
    for (var i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
    return mnemonicFromEntropy(bytes, subtleSha256).then(function (m) { return m.words.join(' ') === words.join(' '); });
  }

  // Verification codes: a short random code to read aloud on a call or show in person, to
  // confirm you're dealing with the right person. Digits, or emojis from the same 64
  // cross-platform set Locker uses for Access Emojis (each has a name to say out loud).
  var CODE_MIN = 4, CODE_MAX = 24;
  var CODE_EMOJI = [["🐶", "dog"], ["🐱", "cat"], ["🐘", "elephant"], ["🐰", "rabbit"], ["🐧", "penguin"], ["🐢", "turtle"], ["🐙", "octopus"], ["🦋", "butterfly"], ["🦊", "fox"], ["🐔", "chicken"], ["🐸", "frog"], ["🐬", "dolphin"], ["🦀", "crab"], ["🐼", "panda"], ["🐞", "ladybug"], ["🐵", "monkey"], ["🦖", "dinosaur"], ["🐝", "bee"], ["🐍", "snake"], ["🍎", "apple"], ["🍌", "banana"], ["🍓", "strawberry"], ["🍉", "watermelon"], ["🍕", "pizza"], ["🎂", "cake"], ["🍦", "ice cream"], ["🍿", "popcorn"], ["🥕", "carrot"], ["🌽", "corn"], ["🍇", "grapes"], ["🍍", "pineapple"], ["🍒", "cherries"], ["🍔", "hamburger"], ["🥚", "egg"], ["🌻", "sunflower"], ["🌳", "tree"], ["🍄", "mushroom"], ["🌈", "rainbow"], ["🌞", "sun"], ["🌙", "moon"], ["☘️", "three-leaf clover"], ["🚀", "rocket"], ["🚲", "bicycle"], ["🚗", "car"], ["🚂", "train"], ["🚁", "helicopter"], ["🔑", "key"], ["🔒", "lock"], ["🔨", "hammer"], ["🎸", "guitar"], ["🏀", "basketball"], ["💡", "light bulb"], ["🤖", "robot"], ["👻", "ghost"], ["💻", "laptop"], ["📱", "smartphone"], ["👑", "crown"], ["🎲", "dice"], ["🎩", "top hat"], ["💎", "diamond"], ["🧩", "puzzle piece"], ["📷", "camera"], ["🎧", "headphones"], ["🔋", "battery"]];
  function verificationCode(length, kind) {
    length = Math.min(CODE_MAX, Math.max(CODE_MIN, length | 0));
    var parts = [], names = [];
    for (var i = 0; i < length; i++) {
      if (kind === 'emoji') { var e = pick(CODE_EMOJI); parts.push(e[0]); names.push(e[1]); }
      else parts.push(String(randomInt(10)));
    }
    var value = kind === 'emoji' ? parts.join('') : parts.join('').replace(/(\d{3})(?=\d)/g, '$1 ').trim();
    return {value: value, spoken: kind === 'emoji' ? names.join(', ') : parts.join(' '), length: length,
      bits: length * Math.log2(kind === 'emoji' ? CODE_EMOJI.length : 10), kind: kind === 'emoji' ? 'emoji' : 'number'};
  }

  function strength(bits) {
    if (bits >= STRONGEST_BITS) return {label: 'Strongest: secret agent tier', emoji: '😎', tier: 2};
    if (bits >= MIN_BITS) return {label: 'Strong: tough to crack', emoji: '🙂', tier: 1};
    return {label: 'Short secret: not recommended as the sole encryption key', emoji: '😬', tier: 0};
  }

  var api = {MIN_BITS: MIN_BITS, STRONGEST_BITS: STRONGEST_BITS, CHARSETS: CHARSETS, PASSWORD_MAX: PASSWORD_MAX,
    PASSPHRASE_MAX: PASSPHRASE_MAX, MNEMONIC_WORDS: MNEMONIC_WORDS, randomInt: randomInt,
    password: password, passwordBits: passwordBits, passwordMinLength: passwordMinLength,
    passphrase: passphrase, passphraseBits: passphraseBits, passphraseMinWords: passphraseMinWords,
    mnemonic: mnemonic, mnemonicFromEntropy: mnemonicFromEntropy, verificationCode: verificationCode, CODE_MIN: CODE_MIN, CODE_MAX: CODE_MAX, CODE_EMOJI: CODE_EMOJI, mnemonicIsValid: mnemonicIsValid, strength: strength};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.lockerSecrets = api;
}(typeof self !== 'undefined' ? self : this));
