/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-FileCopyrightText: 2022 Paul Miller (paulmillr.com)
 * SPDX-License-Identifier: AGPL-3.0-or-later AND MIT
 *
 * PrivacySafe Locker payments core, built from client/payments/src with @noble/hashes,
 * @noble/curves and @scure/base (MIT). Generated: do not edit.
 */
var lockerPayments = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod2) => __copyProps(__defProp({}, "__esModule", { value: true }), mod2);

  // src/index.mjs
  var index_exports = {};
  __export(index_exports, {
    ASSETS: () => ASSETS,
    CIA_DISCLAIMER: () => CIA_DISCLAIMER,
    CIA_PROFILE: () => CIA_PROFILE,
    FIATS: () => FIATS,
    ICONS: () => ICONS,
    LIMITS: () => LIMITS,
    PAY_LIMITS: () => PAY_LIMITS,
    SOURCES: () => SOURCES,
    X402_LIMITS: () => X402_LIMITS,
    asset: () => asset,
    atomicToFiat: () => atomicToFiat,
    checkAddress: () => checkAddress,
    checkEntry: () => checkEntry,
    decodeBolt11: () => decodeBolt11,
    describe: () => describe,
    describeAccept: () => describeAccept,
    divideDecimal: () => divideDecimal,
    eip55: () => eip55,
    exportBase64: () => exportBase64,
    exportJSON: () => exportJSON,
    fiatToAtomic: () => fiatToAtomic,
    formatDecimal: () => formatDecimal,
    fromAtomic: () => fromAtomic,
    guessKinds: () => guessKinds,
    normalizeEntry: () => normalizeEntry,
    normalizeList: () => normalizeList,
    parsePaymentRequired: () => parsePaymentRequired,
    parseSolanaPay: () => parseSolanaPay,
    paymentURI: () => paymentURI,
    priceOf: () => priceOf,
    readPrices: () => readPrices,
    shortDecimal: () => shortDecimal,
    toAtomic: () => toAtomic,
    xrpTag: () => xrpTag
  });

  // src/registry.mjs
  var CIA_DISCLAIMER = "⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.";
  var CIA_PROFILE = "https://privacysafe.social/@JohnKiriakou";
  var CAIP = {
    btc: "bip122:000000000019d6689c085ae165831e93",
    ltc: "bip122:12a765e31ffd4059bada1e25190f6e98",
    doge: "bip122:1a91e3dace36e2be3bf030a65679fe82",
    bch: "bip122:000000000000000000651ef99cb9fcbe",
    eth: "eip155:1",
    sol: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
    xrp: "xrpl:0",
    ada: "cip34:1-764824073"
  };
  var ASSETS = [
    { id: "btc", name: "Bitcoin", symbol: "BTC", kind: "btc", scheme: "bip21", cg: "bitcoin", caip2: CAIP.btc, decimals: 8, color: "#F7931A" },
    {
      id: "lightning",
      name: "Lightning",
      symbol: "BTC",
      kind: "lightning",
      scheme: "lightning",
      cg: "bitcoin",
      caip2: null,
      decimals: 11,
      color: "#792EE5",
      note: "Use a Lightning address (name@domain) or a single-use BOLT11 invoice."
    },
    { id: "bch", name: "Bitcoin Cash", symbol: "BCH", kind: "bch", scheme: "bip21", cg: "bitcoin-cash", caip2: CAIP.bch, decimals: 8, color: "#0AC18E" },
    { id: "xmr", name: "Monero", symbol: "XMR", kind: "xmr", scheme: "monero", cg: "monero", caip2: null, decimals: 12, color: "#FF6600" },
    { id: "zec", name: "Zcash (shielded)", symbol: "ZEC", kind: "zec-shielded", scheme: "zcash", cg: "zcash", caip2: null, decimals: 8, color: "#F4B728" },
    {
      id: "zec-t",
      name: "Zcash (transparent)",
      symbol: "ZEC",
      kind: "zec-transparent",
      scheme: "zcash",
      cg: "zcash",
      caip2: null,
      decimals: 8,
      color: "#F4B728",
      note: "Transparent Zcash payments are public, like Bitcoin. Shielded addresses offer more privacy."
    },
    { id: "ltc", name: "Litecoin", symbol: "LTC", kind: "ltc", scheme: "bip21", cg: "litecoin", caip2: CAIP.ltc, decimals: 8, color: "#345D9D" },
    { id: "doge", name: "Dogecoin", symbol: "DOGE", kind: "doge", scheme: "bip21", cg: "dogecoin", caip2: CAIP.doge, decimals: 8, color: "#C2A633" },
    { id: "eth", name: "Ethereum", symbol: "ETH", kind: "evm", scheme: "eip681", cg: "ethereum", cgPlat: "ethereum", gt: "eth", caip2: CAIP.eth, chainId: 1, decimals: 18, color: "#627EEA" },
    { id: "sol", name: "Solana", symbol: "SOL", kind: "sol", scheme: "solana", cg: "solana", cgPlat: "solana", gt: "solana", caip2: CAIP.sol, decimals: 9, color: "#9945FF" },
    { id: "ada", name: "Cardano", symbol: "ADA", kind: "ada", scheme: "cardano", cg: "cardano", caip2: CAIP.ada, decimals: 6, color: "#0033AD" },
    { id: "xrp", name: "XRP", symbol: "XRP", kind: "xrp", scheme: null, cg: "ripple", caip2: CAIP.xrp, decimals: 6, color: "#23292F" },
    {
      id: "usdc-eth",
      name: "USDC on Ethereum",
      symbol: "USDC",
      chain: "eth",
      kind: "evm",
      scheme: "eip681",
      cg: "usd-coin",
      cgPlat: "ethereum",
      gt: "eth",
      caip2: CAIP.eth,
      chainId: 1,
      mint: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      decimals: 6,
      verified: true,
      color: "#2775CA"
    },
    {
      id: "usdc-sol",
      name: "USDC on Solana",
      symbol: "USDC",
      chain: "sol",
      kind: "sol",
      scheme: "solana",
      cg: "usd-coin",
      cgPlat: "solana",
      gt: "solana",
      caip2: CAIP.sol,
      mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      decimals: 6,
      verified: true,
      color: "#2775CA"
    },
    {
      id: "usdt-eth",
      name: "USDT on Ethereum",
      symbol: "USDT",
      chain: "eth",
      kind: "evm",
      scheme: "eip681",
      cg: "tether",
      cgPlat: "ethereum",
      gt: "eth",
      caip2: CAIP.eth,
      chainId: 1,
      mint: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
      decimals: 6,
      verified: true,
      color: "#26A17B"
    },
    {
      id: "usdt-sol",
      name: "USDT on Solana",
      symbol: "USDT",
      chain: "sol",
      kind: "sol",
      scheme: "solana",
      cg: "tether",
      cgPlat: "solana",
      gt: "solana",
      caip2: CAIP.sol,
      mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
      decimals: 6,
      verified: true,
      color: "#26A17B"
    },
    // AUDD: mint confirmed from PrivacySafe Payments (server.js, used in production
    // there, which reads decimals on chain). Decimals 6 is expected; verified stays
    // false until verify-live.mjs reads them on chain, so links carry no amount yet.
    {
      id: "audd-sol",
      name: "AUDD on Solana",
      symbol: "AUDD",
      chain: "sol",
      kind: "sol",
      scheme: "solana",
      cg: "novatti-australian-digital-dollar",
      cgPlat: "solana",
      gt: "solana",
      caip2: CAIP.sol,
      mint: "AUDDttiEpCydTm7joUMbYddm72jAWXZnCpPZtDoxqBSw",
      decimals: 6,
      verified: false,
      color: "#00843D"
    },
    // CIA: mint confirmed by the owner. Decimals 6 is the standard for tokens from its
    // launch platform; verified stays false until verify-live.mjs reads it on chain.
    {
      id: "cia-sol",
      name: "CIA (John Kiriakou Fan Community)",
      symbol: "CIA",
      chain: "sol",
      kind: "sol",
      scheme: "solana",
      cg: null,
      cgPlat: "solana",
      gt: "solana",
      caip2: CAIP.sol,
      mint: "2tkoGDwxfhGhHQrFFMJeVKwif75yGwgoyE9WM7UDpump",
      decimals: 6,
      verified: false,
      color: "#1B2A41",
      disclaimer: CIA_DISCLAIMER,
      profile: CIA_PROFILE
    },
    {
      id: "spl",
      name: "Other Solana token",
      symbol: "",
      chain: "sol",
      kind: "sol",
      scheme: "solana",
      cg: null,
      cgPlat: "solana",
      gt: "solana",
      caip2: CAIP.sol,
      mint: null,
      decimals: null,
      custom: true,
      color: "#14F195",
      note: "Only add tokens you trust. Anyone can create a token with any name."
    },
    {
      id: "x402",
      name: "x402 payment request",
      symbol: "",
      kind: "x402",
      scheme: null,
      cg: null,
      caip2: null,
      decimals: null,
      color: "#111827",
      note: "Share the details of a paid web resource. Locker never signs or pays for it."
    },
    { id: "other", name: "Other payment method", symbol: "", kind: "other", scheme: null, cg: null, caip2: null, decimals: null, color: "#6B7280" }
  ];
  var BY_ID = Object.freeze(Object.fromEntries(ASSETS.map((a) => [a.id, Object.freeze(a)])));
  function asset(id) {
    return Object.prototype.hasOwnProperty.call(BY_ID, id) ? BY_ID[id] : null;
  }
  var X402_ASSETS = {
    "eip155:8453|0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913": { symbol: "USDC", decimals: 6, network: "Base" },
    "eip155:1|0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48": { symbol: "USDC", decimals: 6, network: "Ethereum" },
    "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp|EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v": { symbol: "USDC", decimals: 6, network: "Solana" }
  };

  // node_modules/@scure/base/lib/esm/index.js
  /*! scure-base - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  // @__NO_SIDE_EFFECTS__
  function assertNumber(n) {
    if (!Number.isSafeInteger(n))
      throw new Error(`Wrong integer: ${n}`);
  }
  function isBytes(a) {
    return a instanceof Uint8Array || a != null && typeof a === "object" && a.constructor.name === "Uint8Array";
  }
  // @__NO_SIDE_EFFECTS__
  function chain(...args) {
    const id = (a) => a;
    const wrap = (a, b) => (c) => a(b(c));
    const encode = args.map((x) => x.encode).reduceRight(wrap, id);
    const decode = args.map((x) => x.decode).reduce(wrap, id);
    return { encode, decode };
  }
  // @__NO_SIDE_EFFECTS__
  function alphabet(alphabet2) {
    return {
      encode: (digits) => {
        if (!Array.isArray(digits) || digits.length && typeof digits[0] !== "number")
          throw new Error("alphabet.encode input should be an array of numbers");
        return digits.map((i) => {
          /* @__PURE__ */ assertNumber(i);
          if (i < 0 || i >= alphabet2.length)
            throw new Error(`Digit index outside alphabet: ${i} (alphabet: ${alphabet2.length})`);
          return alphabet2[i];
        });
      },
      decode: (input) => {
        if (!Array.isArray(input) || input.length && typeof input[0] !== "string")
          throw new Error("alphabet.decode input should be array of strings");
        return input.map((letter) => {
          if (typeof letter !== "string")
            throw new Error(`alphabet.decode: not string element=${letter}`);
          const index = alphabet2.indexOf(letter);
          if (index === -1)
            throw new Error(`Unknown letter: "${letter}". Allowed: ${alphabet2}`);
          return index;
        });
      }
    };
  }
  // @__NO_SIDE_EFFECTS__
  function join(separator = "") {
    if (typeof separator !== "string")
      throw new Error("join separator should be string");
    return {
      encode: (from) => {
        if (!Array.isArray(from) || from.length && typeof from[0] !== "string")
          throw new Error("join.encode input should be array of strings");
        for (let i of from)
          if (typeof i !== "string")
            throw new Error(`join.encode: non-string input=${i}`);
        return from.join(separator);
      },
      decode: (to) => {
        if (typeof to !== "string")
          throw new Error("join.decode input should be string");
        return to.split(separator);
      }
    };
  }
  // @__NO_SIDE_EFFECTS__
  function convertRadix(data, from, to) {
    if (from < 2)
      throw new Error(`convertRadix: wrong from=${from}, base cannot be less than 2`);
    if (to < 2)
      throw new Error(`convertRadix: wrong to=${to}, base cannot be less than 2`);
    if (!Array.isArray(data))
      throw new Error("convertRadix: data should be array");
    if (!data.length)
      return [];
    let pos = 0;
    const res = [];
    const digits = Array.from(data);
    digits.forEach((d) => {
      /* @__PURE__ */ assertNumber(d);
      if (d < 0 || d >= from)
        throw new Error(`Wrong integer: ${d}`);
    });
    while (true) {
      let carry = 0;
      let done = true;
      for (let i = pos; i < digits.length; i++) {
        const digit = digits[i];
        const digitBase = from * carry + digit;
        if (!Number.isSafeInteger(digitBase) || from * carry / from !== carry || digitBase - digit !== from * carry) {
          throw new Error("convertRadix: carry overflow");
        }
        carry = digitBase % to;
        const rounded = Math.floor(digitBase / to);
        digits[i] = rounded;
        if (!Number.isSafeInteger(rounded) || rounded * to + carry !== digitBase)
          throw new Error("convertRadix: carry overflow");
        if (!done)
          continue;
        else if (!rounded)
          pos = i;
        else
          done = false;
      }
      res.push(carry);
      if (done)
        break;
    }
    for (let i = 0; i < data.length - 1 && data[i] === 0; i++)
      res.push(0);
    return res.reverse();
  }
  var gcd = /* @__NO_SIDE_EFFECTS__ */ (a, b) => !b ? a : /* @__PURE__ */ gcd(b, a % b);
  var radix2carry = /* @__NO_SIDE_EFFECTS__ */ (from, to) => from + (to - /* @__PURE__ */ gcd(from, to));
  // @__NO_SIDE_EFFECTS__
  function convertRadix2(data, from, to, padding) {
    if (!Array.isArray(data))
      throw new Error("convertRadix2: data should be array");
    if (from <= 0 || from > 32)
      throw new Error(`convertRadix2: wrong from=${from}`);
    if (to <= 0 || to > 32)
      throw new Error(`convertRadix2: wrong to=${to}`);
    if (/* @__PURE__ */ radix2carry(from, to) > 32) {
      throw new Error(`convertRadix2: carry overflow from=${from} to=${to} carryBits=${/* @__PURE__ */ radix2carry(from, to)}`);
    }
    let carry = 0;
    let pos = 0;
    const mask = 2 ** to - 1;
    const res = [];
    for (const n of data) {
      /* @__PURE__ */ assertNumber(n);
      if (n >= 2 ** from)
        throw new Error(`convertRadix2: invalid data word=${n} from=${from}`);
      carry = carry << from | n;
      if (pos + from > 32)
        throw new Error(`convertRadix2: carry overflow pos=${pos} from=${from}`);
      pos += from;
      for (; pos >= to; pos -= to)
        res.push((carry >> pos - to & mask) >>> 0);
      carry &= 2 ** pos - 1;
    }
    carry = carry << to - pos & mask;
    if (!padding && pos >= from)
      throw new Error("Excess padding");
    if (!padding && carry)
      throw new Error(`Non-zero padding: ${carry}`);
    if (padding && pos > 0)
      res.push(carry >>> 0);
    return res;
  }
  // @__NO_SIDE_EFFECTS__
  function radix(num2) {
    /* @__PURE__ */ assertNumber(num2);
    return {
      encode: (bytes2) => {
        if (!isBytes(bytes2))
          throw new Error("radix.encode input should be Uint8Array");
        return /* @__PURE__ */ convertRadix(Array.from(bytes2), 2 ** 8, num2);
      },
      decode: (digits) => {
        if (!Array.isArray(digits) || digits.length && typeof digits[0] !== "number")
          throw new Error("radix.decode input should be array of numbers");
        return Uint8Array.from(/* @__PURE__ */ convertRadix(digits, num2, 2 ** 8));
      }
    };
  }
  // @__NO_SIDE_EFFECTS__
  function radix2(bits, revPadding = false) {
    /* @__PURE__ */ assertNumber(bits);
    if (bits <= 0 || bits > 32)
      throw new Error("radix2: bits should be in (0..32]");
    if (/* @__PURE__ */ radix2carry(8, bits) > 32 || /* @__PURE__ */ radix2carry(bits, 8) > 32)
      throw new Error("radix2: carry overflow");
    return {
      encode: (bytes2) => {
        if (!isBytes(bytes2))
          throw new Error("radix2.encode input should be Uint8Array");
        return /* @__PURE__ */ convertRadix2(Array.from(bytes2), 8, bits, !revPadding);
      },
      decode: (digits) => {
        if (!Array.isArray(digits) || digits.length && typeof digits[0] !== "number")
          throw new Error("radix2.decode input should be array of numbers");
        return Uint8Array.from(/* @__PURE__ */ convertRadix2(digits, bits, 8, revPadding));
      }
    };
  }
  // @__NO_SIDE_EFFECTS__
  function unsafeWrapper(fn) {
    if (typeof fn !== "function")
      throw new Error("unsafeWrapper fn should be function");
    return function(...args) {
      try {
        return fn.apply(null, args);
      } catch (e) {
      }
    };
  }
  // @__NO_SIDE_EFFECTS__
  function checksum(len, fn) {
    /* @__PURE__ */ assertNumber(len);
    if (typeof fn !== "function")
      throw new Error("checksum fn should be function");
    return {
      encode(data) {
        if (!isBytes(data))
          throw new Error("checksum.encode: input should be Uint8Array");
        const checksum2 = fn(data).slice(0, len);
        const res = new Uint8Array(data.length + len);
        res.set(data);
        res.set(checksum2, data.length);
        return res;
      },
      decode(data) {
        if (!isBytes(data))
          throw new Error("checksum.decode: input should be Uint8Array");
        const payload = data.slice(0, -len);
        const newChecksum = fn(payload).slice(0, len);
        const oldChecksum = data.slice(-len);
        for (let i = 0; i < len; i++)
          if (newChecksum[i] !== oldChecksum[i])
            throw new Error("Invalid checksum");
        return payload;
      }
    };
  }
  var genBase58 = (abc) => /* @__PURE__ */ chain(/* @__PURE__ */ radix(58), /* @__PURE__ */ alphabet(abc), /* @__PURE__ */ join(""));
  var base58 = /* @__PURE__ */ genBase58("123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz");
  var base58xrp = /* @__PURE__ */ genBase58("rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz");
  var XMR_BLOCK_LEN = [0, 2, 3, 5, 6, 7, 9, 10, 11];
  var base58xmr = {
    encode(data) {
      let res = "";
      for (let i = 0; i < data.length; i += 8) {
        const block = data.subarray(i, i + 8);
        res += base58.encode(block).padStart(XMR_BLOCK_LEN[block.length], "1");
      }
      return res;
    },
    decode(str) {
      let res = [];
      for (let i = 0; i < str.length; i += 11) {
        const slice = str.slice(i, i + 11);
        const blockLen = XMR_BLOCK_LEN.indexOf(slice.length);
        const block = base58.decode(slice);
        for (let j = 0; j < block.length - blockLen; j++) {
          if (block[j] !== 0)
            throw new Error("base58xmr: wrong padding");
        }
        res = res.concat(Array.from(block.slice(block.length - blockLen)));
      }
      return Uint8Array.from(res);
    }
  };
  var createBase58check = (sha2562) => /* @__PURE__ */ chain(/* @__PURE__ */ checksum(4, (data) => sha2562(sha2562(data))), base58);
  var BECH_ALPHABET = /* @__PURE__ */ chain(/* @__PURE__ */ alphabet("qpzry9x8gf2tvdw0s3jn54khce6mua7l"), /* @__PURE__ */ join(""));
  var POLYMOD_GENERATORS = [996825010, 642813549, 513874426, 1027748829, 705979059];
  // @__NO_SIDE_EFFECTS__
  function bech32Polymod(pre) {
    const b = pre >> 25;
    let chk = (pre & 33554431) << 5;
    for (let i = 0; i < POLYMOD_GENERATORS.length; i++) {
      if ((b >> i & 1) === 1)
        chk ^= POLYMOD_GENERATORS[i];
    }
    return chk;
  }
  // @__NO_SIDE_EFFECTS__
  function bechChecksum(prefix, words, encodingConst = 1) {
    const len = prefix.length;
    let chk = 1;
    for (let i = 0; i < len; i++) {
      const c = prefix.charCodeAt(i);
      if (c < 33 || c > 126)
        throw new Error(`Invalid prefix (${prefix})`);
      chk = /* @__PURE__ */ bech32Polymod(chk) ^ c >> 5;
    }
    chk = /* @__PURE__ */ bech32Polymod(chk);
    for (let i = 0; i < len; i++)
      chk = /* @__PURE__ */ bech32Polymod(chk) ^ prefix.charCodeAt(i) & 31;
    for (let v of words)
      chk = /* @__PURE__ */ bech32Polymod(chk) ^ v;
    for (let i = 0; i < 6; i++)
      chk = /* @__PURE__ */ bech32Polymod(chk);
    chk ^= encodingConst;
    return BECH_ALPHABET.encode(/* @__PURE__ */ convertRadix2([chk % 2 ** 30], 30, 5, false));
  }
  // @__NO_SIDE_EFFECTS__
  function genBech32(encoding) {
    const ENCODING_CONST = encoding === "bech32" ? 1 : 734539939;
    const _words = /* @__PURE__ */ radix2(5);
    const fromWords = _words.decode;
    const toWords = _words.encode;
    const fromWordsUnsafe = /* @__PURE__ */ unsafeWrapper(fromWords);
    function encode(prefix, words, limit = 90) {
      if (typeof prefix !== "string")
        throw new Error(`bech32.encode prefix should be string, not ${typeof prefix}`);
      if (words instanceof Uint8Array)
        words = Array.from(words);
      if (!Array.isArray(words) || words.length && typeof words[0] !== "number")
        throw new Error(`bech32.encode words should be array of numbers, not ${typeof words}`);
      if (prefix.length === 0)
        throw new TypeError(`Invalid prefix length ${prefix.length}`);
      const actualLength = prefix.length + 7 + words.length;
      if (limit !== false && actualLength > limit)
        throw new TypeError(`Length ${actualLength} exceeds limit ${limit}`);
      const lowered = prefix.toLowerCase();
      const sum = /* @__PURE__ */ bechChecksum(lowered, words, ENCODING_CONST);
      return `${lowered}1${BECH_ALPHABET.encode(words)}${sum}`;
    }
    function decode(str, limit = 90) {
      if (typeof str !== "string")
        throw new Error(`bech32.decode input should be string, not ${typeof str}`);
      if (str.length < 8 || limit !== false && str.length > limit)
        throw new TypeError(`Wrong string length: ${str.length} (${str}). Expected (8..${limit})`);
      const lowered = str.toLowerCase();
      if (str !== lowered && str !== str.toUpperCase())
        throw new Error(`String must be lowercase or uppercase`);
      const sepIndex = lowered.lastIndexOf("1");
      if (sepIndex === 0 || sepIndex === -1)
        throw new Error(`Letter "1" must be present between prefix and data only`);
      const prefix = lowered.slice(0, sepIndex);
      const data = lowered.slice(sepIndex + 1);
      if (data.length < 6)
        throw new Error("Data must be at least 6 characters long");
      const words = BECH_ALPHABET.decode(data).slice(0, -6);
      const sum = /* @__PURE__ */ bechChecksum(prefix, words, ENCODING_CONST);
      if (!data.endsWith(sum))
        throw new Error(`Invalid checksum in ${str}: expected "${sum}"`);
      return { prefix, words };
    }
    const decodeUnsafe = /* @__PURE__ */ unsafeWrapper(decode);
    function decodeToBytes(str) {
      const { prefix, words } = decode(str, false);
      return { prefix, words, bytes: fromWords(words) };
    }
    function encodeFromBytes(prefix, bytes2) {
      return encode(prefix, toWords(bytes2));
    }
    return {
      encode,
      decode,
      encodeFromBytes,
      decodeToBytes,
      decodeUnsafe,
      fromWords,
      fromWordsUnsafe,
      toWords
    };
  }
  var bech32 = /* @__PURE__ */ genBech32("bech32");
  var bech32m = /* @__PURE__ */ genBech32("bech32m");

  // node_modules/@noble/hashes/esm/_assert.js
  function number(n) {
    if (!Number.isSafeInteger(n) || n < 0)
      throw new Error(`positive integer expected, not ${n}`);
  }
  function isBytes2(a) {
    return a instanceof Uint8Array || a != null && typeof a === "object" && a.constructor.name === "Uint8Array";
  }
  function bytes(b, ...lengths) {
    if (!isBytes2(b))
      throw new Error("Uint8Array expected");
    if (lengths.length > 0 && !lengths.includes(b.length))
      throw new Error(`Uint8Array expected of length ${lengths}, not of length=${b.length}`);
  }
  function hash(h) {
    if (typeof h !== "function" || typeof h.create !== "function")
      throw new Error("Hash should be wrapped by utils.wrapConstructor");
    number(h.outputLen);
    number(h.blockLen);
  }
  function exists(instance, checkFinished = true) {
    if (instance.destroyed)
      throw new Error("Hash instance has been destroyed");
    if (checkFinished && instance.finished)
      throw new Error("Hash#digest() has already been called");
  }
  function output(out, instance) {
    bytes(out);
    const min = instance.outputLen;
    if (out.length < min) {
      throw new Error(`digestInto() expects output buffer of length at least ${min}`);
    }
  }

  // node_modules/@noble/hashes/esm/crypto.js
  var crypto = typeof globalThis === "object" && "crypto" in globalThis ? globalThis.crypto : void 0;

  // node_modules/@noble/hashes/esm/utils.js
  /*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var u32 = (arr) => new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
  var createView = (arr) => new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
  var rotr = (word, shift) => word << 32 - shift | word >>> shift;
  var isLE = new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68;
  var byteSwap = (word) => word << 24 & 4278190080 | word << 8 & 16711680 | word >>> 8 & 65280 | word >>> 24 & 255;
  var byteSwapIfBE = isLE ? (n) => n : (n) => byteSwap(n);
  function byteSwap32(arr) {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = byteSwap(arr[i]);
    }
  }
  function utf8ToBytes(str) {
    if (typeof str !== "string")
      throw new Error(`utf8ToBytes expected string, got ${typeof str}`);
    return new Uint8Array(new TextEncoder().encode(str));
  }
  function toBytes(data) {
    if (typeof data === "string")
      data = utf8ToBytes(data);
    bytes(data);
    return data;
  }
  function concatBytes(...arrays) {
    let sum = 0;
    for (let i = 0; i < arrays.length; i++) {
      const a = arrays[i];
      bytes(a);
      sum += a.length;
    }
    const res = new Uint8Array(sum);
    for (let i = 0, pad = 0; i < arrays.length; i++) {
      const a = arrays[i];
      res.set(a, pad);
      pad += a.length;
    }
    return res;
  }
  var Hash = class {
    // Safe version that clones internal state
    clone() {
      return this._cloneInto();
    }
  };
  var toStr = {}.toString;
  function wrapConstructor(hashCons) {
    const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
    const tmp = hashCons();
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = () => hashCons();
    return hashC;
  }
  function wrapConstructorWithOpts(hashCons) {
    const hashC = (msg, opts) => hashCons(opts).update(toBytes(msg)).digest();
    const tmp = hashCons({});
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = (opts) => hashCons(opts);
    return hashC;
  }
  function wrapXOFConstructorWithOpts(hashCons) {
    const hashC = (msg, opts) => hashCons(opts).update(toBytes(msg)).digest();
    const tmp = hashCons({});
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = (opts) => hashCons(opts);
    return hashC;
  }
  function randomBytes(bytesLength = 32) {
    if (crypto && typeof crypto.getRandomValues === "function") {
      return crypto.getRandomValues(new Uint8Array(bytesLength));
    }
    throw new Error("crypto.getRandomValues must be defined");
  }

  // node_modules/@noble/hashes/esm/_md.js
  function setBigUint64(view, byteOffset, value, isLE2) {
    if (typeof view.setBigUint64 === "function")
      return view.setBigUint64(byteOffset, value, isLE2);
    const _32n2 = BigInt(32);
    const _u32_max = BigInt(4294967295);
    const wh = Number(value >> _32n2 & _u32_max);
    const wl = Number(value & _u32_max);
    const h = isLE2 ? 4 : 0;
    const l = isLE2 ? 0 : 4;
    view.setUint32(byteOffset + h, wh, isLE2);
    view.setUint32(byteOffset + l, wl, isLE2);
  }
  var Chi = (a, b, c) => a & b ^ ~a & c;
  var Maj = (a, b, c) => a & b ^ a & c ^ b & c;
  var HashMD = class extends Hash {
    constructor(blockLen, outputLen, padOffset, isLE2) {
      super();
      this.blockLen = blockLen;
      this.outputLen = outputLen;
      this.padOffset = padOffset;
      this.isLE = isLE2;
      this.finished = false;
      this.length = 0;
      this.pos = 0;
      this.destroyed = false;
      this.buffer = new Uint8Array(blockLen);
      this.view = createView(this.buffer);
    }
    update(data) {
      exists(this);
      const { view, buffer, blockLen } = this;
      data = toBytes(data);
      const len = data.length;
      for (let pos = 0; pos < len; ) {
        const take = Math.min(blockLen - this.pos, len - pos);
        if (take === blockLen) {
          const dataView = createView(data);
          for (; blockLen <= len - pos; pos += blockLen)
            this.process(dataView, pos);
          continue;
        }
        buffer.set(data.subarray(pos, pos + take), this.pos);
        this.pos += take;
        pos += take;
        if (this.pos === blockLen) {
          this.process(view, 0);
          this.pos = 0;
        }
      }
      this.length += data.length;
      this.roundClean();
      return this;
    }
    digestInto(out) {
      exists(this);
      output(out, this);
      this.finished = true;
      const { buffer, view, blockLen, isLE: isLE2 } = this;
      let { pos } = this;
      buffer[pos++] = 128;
      this.buffer.subarray(pos).fill(0);
      if (this.padOffset > blockLen - pos) {
        this.process(view, 0);
        pos = 0;
      }
      for (let i = pos; i < blockLen; i++)
        buffer[i] = 0;
      setBigUint64(view, blockLen - 8, BigInt(this.length * 8), isLE2);
      this.process(view, 0);
      const oview = createView(out);
      const len = this.outputLen;
      if (len % 4)
        throw new Error("_sha2: outputLen should be aligned to 32bit");
      const outLen = len / 4;
      const state = this.get();
      if (outLen > state.length)
        throw new Error("_sha2: outputLen bigger than state");
      for (let i = 0; i < outLen; i++)
        oview.setUint32(4 * i, state[i], isLE2);
    }
    digest() {
      const { buffer, outputLen } = this;
      this.digestInto(buffer);
      const res = buffer.slice(0, outputLen);
      this.destroy();
      return res;
    }
    _cloneInto(to) {
      to || (to = new this.constructor());
      to.set(...this.get());
      const { blockLen, buffer, length, finished, destroyed, pos } = this;
      to.length = length;
      to.pos = pos;
      to.finished = finished;
      to.destroyed = destroyed;
      if (length % blockLen)
        to.buffer.set(buffer);
      return to;
    }
  };

  // node_modules/@noble/hashes/esm/sha256.js
  var SHA256_K = /* @__PURE__ */ new Uint32Array([
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ]);
  var SHA256_IV = /* @__PURE__ */ new Uint32Array([
    1779033703,
    3144134277,
    1013904242,
    2773480762,
    1359893119,
    2600822924,
    528734635,
    1541459225
  ]);
  var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
  var SHA256 = class extends HashMD {
    constructor() {
      super(64, 32, 8, false);
      this.A = SHA256_IV[0] | 0;
      this.B = SHA256_IV[1] | 0;
      this.C = SHA256_IV[2] | 0;
      this.D = SHA256_IV[3] | 0;
      this.E = SHA256_IV[4] | 0;
      this.F = SHA256_IV[5] | 0;
      this.G = SHA256_IV[6] | 0;
      this.H = SHA256_IV[7] | 0;
    }
    get() {
      const { A, B, C, D, E, F, G: G2, H: H2 } = this;
      return [A, B, C, D, E, F, G2, H2];
    }
    // prettier-ignore
    set(A, B, C, D, E, F, G2, H2) {
      this.A = A | 0;
      this.B = B | 0;
      this.C = C | 0;
      this.D = D | 0;
      this.E = E | 0;
      this.F = F | 0;
      this.G = G2 | 0;
      this.H = H2 | 0;
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        SHA256_W[i] = view.getUint32(offset, false);
      for (let i = 16; i < 64; i++) {
        const W15 = SHA256_W[i - 15];
        const W2 = SHA256_W[i - 2];
        const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
        const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
        SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
      }
      let { A, B, C, D, E, F, G: G2, H: H2 } = this;
      for (let i = 0; i < 64; i++) {
        const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
        const T1 = H2 + sigma1 + Chi(E, F, G2) + SHA256_K[i] + SHA256_W[i] | 0;
        const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
        const T2 = sigma0 + Maj(A, B, C) | 0;
        H2 = G2;
        G2 = F;
        F = E;
        E = D + T1 | 0;
        D = C;
        C = B;
        B = A;
        A = T1 + T2 | 0;
      }
      A = A + this.A | 0;
      B = B + this.B | 0;
      C = C + this.C | 0;
      D = D + this.D | 0;
      E = E + this.E | 0;
      F = F + this.F | 0;
      G2 = G2 + this.G | 0;
      H2 = H2 + this.H | 0;
      this.set(A, B, C, D, E, F, G2, H2);
    }
    roundClean() {
      SHA256_W.fill(0);
    }
    destroy() {
      this.set(0, 0, 0, 0, 0, 0, 0, 0);
      this.buffer.fill(0);
    }
  };
  var sha256 = /* @__PURE__ */ wrapConstructor(() => new SHA256());

  // node_modules/@noble/hashes/esm/_u64.js
  var U32_MASK64 = /* @__PURE__ */ BigInt(2 ** 32 - 1);
  var _32n = /* @__PURE__ */ BigInt(32);
  function fromBig(n, le = false) {
    if (le)
      return { h: Number(n & U32_MASK64), l: Number(n >> _32n & U32_MASK64) };
    return { h: Number(n >> _32n & U32_MASK64) | 0, l: Number(n & U32_MASK64) | 0 };
  }
  function split(lst, le = false) {
    let Ah = new Uint32Array(lst.length);
    let Al = new Uint32Array(lst.length);
    for (let i = 0; i < lst.length; i++) {
      const { h, l } = fromBig(lst[i], le);
      [Ah[i], Al[i]] = [h, l];
    }
    return [Ah, Al];
  }
  var toBig = (h, l) => BigInt(h >>> 0) << _32n | BigInt(l >>> 0);
  var shrSH = (h, _l, s) => h >>> s;
  var shrSL = (h, l, s) => h << 32 - s | l >>> s;
  var rotrSH = (h, l, s) => h >>> s | l << 32 - s;
  var rotrSL = (h, l, s) => h << 32 - s | l >>> s;
  var rotrBH = (h, l, s) => h << 64 - s | l >>> s - 32;
  var rotrBL = (h, l, s) => h >>> s - 32 | l << 64 - s;
  var rotr32H = (_h, l) => l;
  var rotr32L = (h, _l) => h;
  var rotlSH = (h, l, s) => h << s | l >>> 32 - s;
  var rotlSL = (h, l, s) => l << s | h >>> 32 - s;
  var rotlBH = (h, l, s) => l << s - 32 | h >>> 64 - s;
  var rotlBL = (h, l, s) => h << s - 32 | l >>> 64 - s;
  function add(Ah, Al, Bh, Bl) {
    const l = (Al >>> 0) + (Bl >>> 0);
    return { h: Ah + Bh + (l / 2 ** 32 | 0) | 0, l: l | 0 };
  }
  var add3L = (Al, Bl, Cl) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0);
  var add3H = (low, Ah, Bh, Ch) => Ah + Bh + Ch + (low / 2 ** 32 | 0) | 0;
  var add4L = (Al, Bl, Cl, Dl) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0) + (Dl >>> 0);
  var add4H = (low, Ah, Bh, Ch, Dh) => Ah + Bh + Ch + Dh + (low / 2 ** 32 | 0) | 0;
  var add5L = (Al, Bl, Cl, Dl, El) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0) + (Dl >>> 0) + (El >>> 0);
  var add5H = (low, Ah, Bh, Ch, Dh, Eh) => Ah + Bh + Ch + Dh + Eh + (low / 2 ** 32 | 0) | 0;
  var u64 = {
    fromBig,
    split,
    toBig,
    shrSH,
    shrSL,
    rotrSH,
    rotrSL,
    rotrBH,
    rotrBL,
    rotr32H,
    rotr32L,
    rotlSH,
    rotlSL,
    rotlBH,
    rotlBL,
    add,
    add3L,
    add3H,
    add4L,
    add4H,
    add5H,
    add5L
  };
  var u64_default = u64;

  // node_modules/@noble/hashes/esm/sha3.js
  var SHA3_PI = [];
  var SHA3_ROTL = [];
  var _SHA3_IOTA = [];
  var _0n = /* @__PURE__ */ BigInt(0);
  var _1n = /* @__PURE__ */ BigInt(1);
  var _2n = /* @__PURE__ */ BigInt(2);
  var _7n = /* @__PURE__ */ BigInt(7);
  var _256n = /* @__PURE__ */ BigInt(256);
  var _0x71n = /* @__PURE__ */ BigInt(113);
  for (let round = 0, R = _1n, x = 1, y = 0; round < 24; round++) {
    [x, y] = [y, (2 * x + 3 * y) % 5];
    SHA3_PI.push(2 * (5 * y + x));
    SHA3_ROTL.push((round + 1) * (round + 2) / 2 % 64);
    let t = _0n;
    for (let j = 0; j < 7; j++) {
      R = (R << _1n ^ (R >> _7n) * _0x71n) % _256n;
      if (R & _2n)
        t ^= _1n << (_1n << /* @__PURE__ */ BigInt(j)) - _1n;
    }
    _SHA3_IOTA.push(t);
  }
  var [SHA3_IOTA_H, SHA3_IOTA_L] = /* @__PURE__ */ split(_SHA3_IOTA, true);
  var rotlH = (h, l, s) => s > 32 ? rotlBH(h, l, s) : rotlSH(h, l, s);
  var rotlL = (h, l, s) => s > 32 ? rotlBL(h, l, s) : rotlSL(h, l, s);
  function keccakP(s, rounds = 24) {
    const B = new Uint32Array(5 * 2);
    for (let round = 24 - rounds; round < 24; round++) {
      for (let x = 0; x < 10; x++)
        B[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
      for (let x = 0; x < 10; x += 2) {
        const idx1 = (x + 8) % 10;
        const idx0 = (x + 2) % 10;
        const B0 = B[idx0];
        const B1 = B[idx0 + 1];
        const Th = rotlH(B0, B1, 1) ^ B[idx1];
        const Tl = rotlL(B0, B1, 1) ^ B[idx1 + 1];
        for (let y = 0; y < 50; y += 10) {
          s[x + y] ^= Th;
          s[x + y + 1] ^= Tl;
        }
      }
      let curH = s[2];
      let curL = s[3];
      for (let t = 0; t < 24; t++) {
        const shift = SHA3_ROTL[t];
        const Th = rotlH(curH, curL, shift);
        const Tl = rotlL(curH, curL, shift);
        const PI = SHA3_PI[t];
        curH = s[PI];
        curL = s[PI + 1];
        s[PI] = Th;
        s[PI + 1] = Tl;
      }
      for (let y = 0; y < 50; y += 10) {
        for (let x = 0; x < 10; x++)
          B[x] = s[y + x];
        for (let x = 0; x < 10; x++)
          s[y + x] ^= ~B[(x + 2) % 10] & B[(x + 4) % 10];
      }
      s[0] ^= SHA3_IOTA_H[round];
      s[1] ^= SHA3_IOTA_L[round];
    }
    B.fill(0);
  }
  var Keccak = class _Keccak extends Hash {
    // NOTE: we accept arguments in bytes instead of bits here.
    constructor(blockLen, suffix, outputLen, enableXOF = false, rounds = 24) {
      super();
      this.blockLen = blockLen;
      this.suffix = suffix;
      this.outputLen = outputLen;
      this.enableXOF = enableXOF;
      this.rounds = rounds;
      this.pos = 0;
      this.posOut = 0;
      this.finished = false;
      this.destroyed = false;
      number(outputLen);
      if (0 >= this.blockLen || this.blockLen >= 200)
        throw new Error("Sha3 supports only keccak-f1600 function");
      this.state = new Uint8Array(200);
      this.state32 = u32(this.state);
    }
    keccak() {
      if (!isLE)
        byteSwap32(this.state32);
      keccakP(this.state32, this.rounds);
      if (!isLE)
        byteSwap32(this.state32);
      this.posOut = 0;
      this.pos = 0;
    }
    update(data) {
      exists(this);
      const { blockLen, state } = this;
      data = toBytes(data);
      const len = data.length;
      for (let pos = 0; pos < len; ) {
        const take = Math.min(blockLen - this.pos, len - pos);
        for (let i = 0; i < take; i++)
          state[this.pos++] ^= data[pos++];
        if (this.pos === blockLen)
          this.keccak();
      }
      return this;
    }
    finish() {
      if (this.finished)
        return;
      this.finished = true;
      const { state, suffix, pos, blockLen } = this;
      state[pos] ^= suffix;
      if ((suffix & 128) !== 0 && pos === blockLen - 1)
        this.keccak();
      state[blockLen - 1] ^= 128;
      this.keccak();
    }
    writeInto(out) {
      exists(this, false);
      bytes(out);
      this.finish();
      const bufferOut = this.state;
      const { blockLen } = this;
      for (let pos = 0, len = out.length; pos < len; ) {
        if (this.posOut >= blockLen)
          this.keccak();
        const take = Math.min(blockLen - this.posOut, len - pos);
        out.set(bufferOut.subarray(this.posOut, this.posOut + take), pos);
        this.posOut += take;
        pos += take;
      }
      return out;
    }
    xofInto(out) {
      if (!this.enableXOF)
        throw new Error("XOF is not possible for this instance");
      return this.writeInto(out);
    }
    xof(bytes2) {
      number(bytes2);
      return this.xofInto(new Uint8Array(bytes2));
    }
    digestInto(out) {
      output(out, this);
      if (this.finished)
        throw new Error("digest() was already called");
      this.writeInto(out);
      this.destroy();
      return out;
    }
    digest() {
      return this.digestInto(new Uint8Array(this.outputLen));
    }
    destroy() {
      this.destroyed = true;
      this.state.fill(0);
    }
    _cloneInto(to) {
      const { blockLen, suffix, outputLen, rounds, enableXOF } = this;
      to || (to = new _Keccak(blockLen, suffix, outputLen, enableXOF, rounds));
      to.state32.set(this.state32);
      to.pos = this.pos;
      to.posOut = this.posOut;
      to.finished = this.finished;
      to.rounds = rounds;
      to.suffix = suffix;
      to.outputLen = outputLen;
      to.enableXOF = enableXOF;
      to.destroyed = this.destroyed;
      return to;
    }
  };
  var gen = (suffix, blockLen, outputLen) => wrapConstructor(() => new Keccak(blockLen, suffix, outputLen));
  var sha3_224 = /* @__PURE__ */ gen(6, 144, 224 / 8);
  var sha3_256 = /* @__PURE__ */ gen(6, 136, 256 / 8);
  var sha3_384 = /* @__PURE__ */ gen(6, 104, 384 / 8);
  var sha3_512 = /* @__PURE__ */ gen(6, 72, 512 / 8);
  var keccak_224 = /* @__PURE__ */ gen(1, 144, 224 / 8);
  var keccak_256 = /* @__PURE__ */ gen(1, 136, 256 / 8);
  var keccak_384 = /* @__PURE__ */ gen(1, 104, 384 / 8);
  var keccak_512 = /* @__PURE__ */ gen(1, 72, 512 / 8);
  var genShake = (suffix, blockLen, outputLen) => wrapXOFConstructorWithOpts((opts = {}) => new Keccak(blockLen, suffix, opts.dkLen === void 0 ? outputLen : opts.dkLen, true));
  var shake128 = /* @__PURE__ */ genShake(31, 168, 128 / 8);
  var shake256 = /* @__PURE__ */ genShake(31, 136, 256 / 8);

  // node_modules/@noble/hashes/esm/_blake.js
  var SIGMA = /* @__PURE__ */ new Uint8Array([
    0,
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    10,
    11,
    12,
    13,
    14,
    15,
    14,
    10,
    4,
    8,
    9,
    15,
    13,
    6,
    1,
    12,
    0,
    2,
    11,
    7,
    5,
    3,
    11,
    8,
    12,
    0,
    5,
    2,
    15,
    13,
    10,
    14,
    3,
    6,
    7,
    1,
    9,
    4,
    7,
    9,
    3,
    1,
    13,
    12,
    11,
    14,
    2,
    6,
    5,
    10,
    4,
    0,
    15,
    8,
    9,
    0,
    5,
    7,
    2,
    4,
    10,
    15,
    14,
    1,
    11,
    12,
    6,
    8,
    3,
    13,
    2,
    12,
    6,
    10,
    0,
    11,
    8,
    3,
    4,
    13,
    7,
    5,
    15,
    14,
    1,
    9,
    12,
    5,
    1,
    15,
    14,
    13,
    4,
    10,
    0,
    7,
    6,
    3,
    9,
    2,
    8,
    11,
    13,
    11,
    7,
    14,
    12,
    1,
    3,
    9,
    5,
    0,
    15,
    4,
    8,
    6,
    2,
    10,
    6,
    15,
    14,
    9,
    11,
    3,
    0,
    8,
    12,
    2,
    13,
    7,
    1,
    4,
    10,
    5,
    10,
    2,
    8,
    4,
    7,
    6,
    1,
    5,
    15,
    11,
    9,
    14,
    3,
    12,
    13,
    0,
    0,
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    10,
    11,
    12,
    13,
    14,
    15,
    14,
    10,
    4,
    8,
    9,
    15,
    13,
    6,
    1,
    12,
    0,
    2,
    11,
    7,
    5,
    3
  ]);
  var BLAKE = class extends Hash {
    constructor(blockLen, outputLen, opts = {}, keyLen, saltLen, persLen) {
      super();
      this.blockLen = blockLen;
      this.outputLen = outputLen;
      this.length = 0;
      this.pos = 0;
      this.finished = false;
      this.destroyed = false;
      number(blockLen);
      number(outputLen);
      number(keyLen);
      if (outputLen < 0 || outputLen > keyLen)
        throw new Error("outputLen bigger than keyLen");
      if (opts.key !== void 0 && (opts.key.length < 1 || opts.key.length > keyLen))
        throw new Error(`key must be up 1..${keyLen} byte long or undefined`);
      if (opts.salt !== void 0 && opts.salt.length !== saltLen)
        throw new Error(`salt must be ${saltLen} byte long or undefined`);
      if (opts.personalization !== void 0 && opts.personalization.length !== persLen)
        throw new Error(`personalization must be ${persLen} byte long or undefined`);
      this.buffer32 = u32(this.buffer = new Uint8Array(blockLen));
    }
    update(data) {
      exists(this);
      const { blockLen, buffer, buffer32 } = this;
      data = toBytes(data);
      const len = data.length;
      const offset = data.byteOffset;
      const buf = data.buffer;
      for (let pos = 0; pos < len; ) {
        if (this.pos === blockLen) {
          if (!isLE)
            byteSwap32(buffer32);
          this.compress(buffer32, 0, false);
          if (!isLE)
            byteSwap32(buffer32);
          this.pos = 0;
        }
        const take = Math.min(blockLen - this.pos, len - pos);
        const dataOffset = offset + pos;
        if (take === blockLen && !(dataOffset % 4) && pos + take < len) {
          const data32 = new Uint32Array(buf, dataOffset, Math.floor((len - pos) / 4));
          if (!isLE)
            byteSwap32(data32);
          for (let pos32 = 0; pos + blockLen < len; pos32 += buffer32.length, pos += blockLen) {
            this.length += blockLen;
            this.compress(data32, pos32, false);
          }
          if (!isLE)
            byteSwap32(data32);
          continue;
        }
        buffer.set(data.subarray(pos, pos + take), this.pos);
        this.pos += take;
        this.length += take;
        pos += take;
      }
      return this;
    }
    digestInto(out) {
      exists(this);
      output(out, this);
      const { pos, buffer32 } = this;
      this.finished = true;
      this.buffer.subarray(pos).fill(0);
      if (!isLE)
        byteSwap32(buffer32);
      this.compress(buffer32, 0, true);
      if (!isLE)
        byteSwap32(buffer32);
      const out32 = u32(out);
      this.get().forEach((v, i) => out32[i] = byteSwapIfBE(v));
    }
    digest() {
      const { buffer, outputLen } = this;
      this.digestInto(buffer);
      const res = buffer.slice(0, outputLen);
      this.destroy();
      return res;
    }
    _cloneInto(to) {
      const { buffer, length, finished, destroyed, outputLen, pos } = this;
      to || (to = new this.constructor({ dkLen: outputLen }));
      to.set(...this.get());
      to.length = length;
      to.finished = finished;
      to.destroyed = destroyed;
      to.outputLen = outputLen;
      to.buffer.set(buffer);
      to.pos = pos;
      return to;
    }
  };

  // node_modules/@noble/hashes/esm/blake2b.js
  var B2B_IV = /* @__PURE__ */ new Uint32Array([
    4089235720,
    1779033703,
    2227873595,
    3144134277,
    4271175723,
    1013904242,
    1595750129,
    2773480762,
    2917565137,
    1359893119,
    725511199,
    2600822924,
    4215389547,
    528734635,
    327033209,
    1541459225
  ]);
  var BBUF = /* @__PURE__ */ new Uint32Array(32);
  function G1b(a, b, c, d, msg, x) {
    const Xl = msg[x], Xh = msg[x + 1];
    let Al = BBUF[2 * a], Ah = BBUF[2 * a + 1];
    let Bl = BBUF[2 * b], Bh = BBUF[2 * b + 1];
    let Cl = BBUF[2 * c], Ch = BBUF[2 * c + 1];
    let Dl = BBUF[2 * d], Dh = BBUF[2 * d + 1];
    let ll = u64_default.add3L(Al, Bl, Xl);
    Ah = u64_default.add3H(ll, Ah, Bh, Xh);
    Al = ll | 0;
    ({ Dh, Dl } = { Dh: Dh ^ Ah, Dl: Dl ^ Al });
    ({ Dh, Dl } = { Dh: u64_default.rotr32H(Dh, Dl), Dl: u64_default.rotr32L(Dh, Dl) });
    ({ h: Ch, l: Cl } = u64_default.add(Ch, Cl, Dh, Dl));
    ({ Bh, Bl } = { Bh: Bh ^ Ch, Bl: Bl ^ Cl });
    ({ Bh, Bl } = { Bh: u64_default.rotrSH(Bh, Bl, 24), Bl: u64_default.rotrSL(Bh, Bl, 24) });
    BBUF[2 * a] = Al, BBUF[2 * a + 1] = Ah;
    BBUF[2 * b] = Bl, BBUF[2 * b + 1] = Bh;
    BBUF[2 * c] = Cl, BBUF[2 * c + 1] = Ch;
    BBUF[2 * d] = Dl, BBUF[2 * d + 1] = Dh;
  }
  function G2b(a, b, c, d, msg, x) {
    const Xl = msg[x], Xh = msg[x + 1];
    let Al = BBUF[2 * a], Ah = BBUF[2 * a + 1];
    let Bl = BBUF[2 * b], Bh = BBUF[2 * b + 1];
    let Cl = BBUF[2 * c], Ch = BBUF[2 * c + 1];
    let Dl = BBUF[2 * d], Dh = BBUF[2 * d + 1];
    let ll = u64_default.add3L(Al, Bl, Xl);
    Ah = u64_default.add3H(ll, Ah, Bh, Xh);
    Al = ll | 0;
    ({ Dh, Dl } = { Dh: Dh ^ Ah, Dl: Dl ^ Al });
    ({ Dh, Dl } = { Dh: u64_default.rotrSH(Dh, Dl, 16), Dl: u64_default.rotrSL(Dh, Dl, 16) });
    ({ h: Ch, l: Cl } = u64_default.add(Ch, Cl, Dh, Dl));
    ({ Bh, Bl } = { Bh: Bh ^ Ch, Bl: Bl ^ Cl });
    ({ Bh, Bl } = { Bh: u64_default.rotrBH(Bh, Bl, 63), Bl: u64_default.rotrBL(Bh, Bl, 63) });
    BBUF[2 * a] = Al, BBUF[2 * a + 1] = Ah;
    BBUF[2 * b] = Bl, BBUF[2 * b + 1] = Bh;
    BBUF[2 * c] = Cl, BBUF[2 * c + 1] = Ch;
    BBUF[2 * d] = Dl, BBUF[2 * d + 1] = Dh;
  }
  var BLAKE2b = class extends BLAKE {
    constructor(opts = {}) {
      super(128, opts.dkLen === void 0 ? 64 : opts.dkLen, opts, 64, 16, 16);
      this.v0l = B2B_IV[0] | 0;
      this.v0h = B2B_IV[1] | 0;
      this.v1l = B2B_IV[2] | 0;
      this.v1h = B2B_IV[3] | 0;
      this.v2l = B2B_IV[4] | 0;
      this.v2h = B2B_IV[5] | 0;
      this.v3l = B2B_IV[6] | 0;
      this.v3h = B2B_IV[7] | 0;
      this.v4l = B2B_IV[8] | 0;
      this.v4h = B2B_IV[9] | 0;
      this.v5l = B2B_IV[10] | 0;
      this.v5h = B2B_IV[11] | 0;
      this.v6l = B2B_IV[12] | 0;
      this.v6h = B2B_IV[13] | 0;
      this.v7l = B2B_IV[14] | 0;
      this.v7h = B2B_IV[15] | 0;
      const keyLength = opts.key ? opts.key.length : 0;
      this.v0l ^= this.outputLen | keyLength << 8 | 1 << 16 | 1 << 24;
      if (opts.salt) {
        const salt = u32(toBytes(opts.salt));
        this.v4l ^= byteSwapIfBE(salt[0]);
        this.v4h ^= byteSwapIfBE(salt[1]);
        this.v5l ^= byteSwapIfBE(salt[2]);
        this.v5h ^= byteSwapIfBE(salt[3]);
      }
      if (opts.personalization) {
        const pers = u32(toBytes(opts.personalization));
        this.v6l ^= byteSwapIfBE(pers[0]);
        this.v6h ^= byteSwapIfBE(pers[1]);
        this.v7l ^= byteSwapIfBE(pers[2]);
        this.v7h ^= byteSwapIfBE(pers[3]);
      }
      if (opts.key) {
        const tmp = new Uint8Array(this.blockLen);
        tmp.set(toBytes(opts.key));
        this.update(tmp);
      }
    }
    // prettier-ignore
    get() {
      let { v0l, v0h, v1l, v1h, v2l, v2h, v3l, v3h, v4l, v4h, v5l, v5h, v6l, v6h, v7l, v7h } = this;
      return [v0l, v0h, v1l, v1h, v2l, v2h, v3l, v3h, v4l, v4h, v5l, v5h, v6l, v6h, v7l, v7h];
    }
    // prettier-ignore
    set(v0l, v0h, v1l, v1h, v2l, v2h, v3l, v3h, v4l, v4h, v5l, v5h, v6l, v6h, v7l, v7h) {
      this.v0l = v0l | 0;
      this.v0h = v0h | 0;
      this.v1l = v1l | 0;
      this.v1h = v1h | 0;
      this.v2l = v2l | 0;
      this.v2h = v2h | 0;
      this.v3l = v3l | 0;
      this.v3h = v3h | 0;
      this.v4l = v4l | 0;
      this.v4h = v4h | 0;
      this.v5l = v5l | 0;
      this.v5h = v5h | 0;
      this.v6l = v6l | 0;
      this.v6h = v6h | 0;
      this.v7l = v7l | 0;
      this.v7h = v7h | 0;
    }
    compress(msg, offset, isLast) {
      this.get().forEach((v, i) => BBUF[i] = v);
      BBUF.set(B2B_IV, 16);
      let { h, l } = u64_default.fromBig(BigInt(this.length));
      BBUF[24] = B2B_IV[8] ^ l;
      BBUF[25] = B2B_IV[9] ^ h;
      if (isLast) {
        BBUF[28] = ~BBUF[28];
        BBUF[29] = ~BBUF[29];
      }
      let j = 0;
      const s = SIGMA;
      for (let i = 0; i < 12; i++) {
        G1b(0, 4, 8, 12, msg, offset + 2 * s[j++]);
        G2b(0, 4, 8, 12, msg, offset + 2 * s[j++]);
        G1b(1, 5, 9, 13, msg, offset + 2 * s[j++]);
        G2b(1, 5, 9, 13, msg, offset + 2 * s[j++]);
        G1b(2, 6, 10, 14, msg, offset + 2 * s[j++]);
        G2b(2, 6, 10, 14, msg, offset + 2 * s[j++]);
        G1b(3, 7, 11, 15, msg, offset + 2 * s[j++]);
        G2b(3, 7, 11, 15, msg, offset + 2 * s[j++]);
        G1b(0, 5, 10, 15, msg, offset + 2 * s[j++]);
        G2b(0, 5, 10, 15, msg, offset + 2 * s[j++]);
        G1b(1, 6, 11, 12, msg, offset + 2 * s[j++]);
        G2b(1, 6, 11, 12, msg, offset + 2 * s[j++]);
        G1b(2, 7, 8, 13, msg, offset + 2 * s[j++]);
        G2b(2, 7, 8, 13, msg, offset + 2 * s[j++]);
        G1b(3, 4, 9, 14, msg, offset + 2 * s[j++]);
        G2b(3, 4, 9, 14, msg, offset + 2 * s[j++]);
      }
      this.v0l ^= BBUF[0] ^ BBUF[16];
      this.v0h ^= BBUF[1] ^ BBUF[17];
      this.v1l ^= BBUF[2] ^ BBUF[18];
      this.v1h ^= BBUF[3] ^ BBUF[19];
      this.v2l ^= BBUF[4] ^ BBUF[20];
      this.v2h ^= BBUF[5] ^ BBUF[21];
      this.v3l ^= BBUF[6] ^ BBUF[22];
      this.v3h ^= BBUF[7] ^ BBUF[23];
      this.v4l ^= BBUF[8] ^ BBUF[24];
      this.v4h ^= BBUF[9] ^ BBUF[25];
      this.v5l ^= BBUF[10] ^ BBUF[26];
      this.v5h ^= BBUF[11] ^ BBUF[27];
      this.v6l ^= BBUF[12] ^ BBUF[28];
      this.v6h ^= BBUF[13] ^ BBUF[29];
      this.v7l ^= BBUF[14] ^ BBUF[30];
      this.v7h ^= BBUF[15] ^ BBUF[31];
      BBUF.fill(0);
    }
    destroy() {
      this.destroyed = true;
      this.buffer32.fill(0);
      this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
  };
  var blake2b = /* @__PURE__ */ wrapConstructorWithOpts((opts) => new BLAKE2b(opts));

  // node_modules/@noble/hashes/esm/sha512.js
  var [SHA512_Kh, SHA512_Kl] = /* @__PURE__ */ (() => u64_default.split([
    "0x428a2f98d728ae22",
    "0x7137449123ef65cd",
    "0xb5c0fbcfec4d3b2f",
    "0xe9b5dba58189dbbc",
    "0x3956c25bf348b538",
    "0x59f111f1b605d019",
    "0x923f82a4af194f9b",
    "0xab1c5ed5da6d8118",
    "0xd807aa98a3030242",
    "0x12835b0145706fbe",
    "0x243185be4ee4b28c",
    "0x550c7dc3d5ffb4e2",
    "0x72be5d74f27b896f",
    "0x80deb1fe3b1696b1",
    "0x9bdc06a725c71235",
    "0xc19bf174cf692694",
    "0xe49b69c19ef14ad2",
    "0xefbe4786384f25e3",
    "0x0fc19dc68b8cd5b5",
    "0x240ca1cc77ac9c65",
    "0x2de92c6f592b0275",
    "0x4a7484aa6ea6e483",
    "0x5cb0a9dcbd41fbd4",
    "0x76f988da831153b5",
    "0x983e5152ee66dfab",
    "0xa831c66d2db43210",
    "0xb00327c898fb213f",
    "0xbf597fc7beef0ee4",
    "0xc6e00bf33da88fc2",
    "0xd5a79147930aa725",
    "0x06ca6351e003826f",
    "0x142929670a0e6e70",
    "0x27b70a8546d22ffc",
    "0x2e1b21385c26c926",
    "0x4d2c6dfc5ac42aed",
    "0x53380d139d95b3df",
    "0x650a73548baf63de",
    "0x766a0abb3c77b2a8",
    "0x81c2c92e47edaee6",
    "0x92722c851482353b",
    "0xa2bfe8a14cf10364",
    "0xa81a664bbc423001",
    "0xc24b8b70d0f89791",
    "0xc76c51a30654be30",
    "0xd192e819d6ef5218",
    "0xd69906245565a910",
    "0xf40e35855771202a",
    "0x106aa07032bbd1b8",
    "0x19a4c116b8d2d0c8",
    "0x1e376c085141ab53",
    "0x2748774cdf8eeb99",
    "0x34b0bcb5e19b48a8",
    "0x391c0cb3c5c95a63",
    "0x4ed8aa4ae3418acb",
    "0x5b9cca4f7763e373",
    "0x682e6ff3d6b2b8a3",
    "0x748f82ee5defb2fc",
    "0x78a5636f43172f60",
    "0x84c87814a1f0ab72",
    "0x8cc702081a6439ec",
    "0x90befffa23631e28",
    "0xa4506cebde82bde9",
    "0xbef9a3f7b2c67915",
    "0xc67178f2e372532b",
    "0xca273eceea26619c",
    "0xd186b8c721c0c207",
    "0xeada7dd6cde0eb1e",
    "0xf57d4f7fee6ed178",
    "0x06f067aa72176fba",
    "0x0a637dc5a2c898a6",
    "0x113f9804bef90dae",
    "0x1b710b35131c471b",
    "0x28db77f523047d84",
    "0x32caab7b40c72493",
    "0x3c9ebe0a15c9bebc",
    "0x431d67c49c100d4c",
    "0x4cc5d4becb3e42b6",
    "0x597f299cfc657e2a",
    "0x5fcb6fab3ad6faec",
    "0x6c44198c4a475817"
  ].map((n) => BigInt(n))))();
  var SHA512_W_H = /* @__PURE__ */ new Uint32Array(80);
  var SHA512_W_L = /* @__PURE__ */ new Uint32Array(80);
  var SHA512 = class extends HashMD {
    constructor() {
      super(128, 64, 16, false);
      this.Ah = 1779033703 | 0;
      this.Al = 4089235720 | 0;
      this.Bh = 3144134277 | 0;
      this.Bl = 2227873595 | 0;
      this.Ch = 1013904242 | 0;
      this.Cl = 4271175723 | 0;
      this.Dh = 2773480762 | 0;
      this.Dl = 1595750129 | 0;
      this.Eh = 1359893119 | 0;
      this.El = 2917565137 | 0;
      this.Fh = 2600822924 | 0;
      this.Fl = 725511199 | 0;
      this.Gh = 528734635 | 0;
      this.Gl = 4215389547 | 0;
      this.Hh = 1541459225 | 0;
      this.Hl = 327033209 | 0;
    }
    // prettier-ignore
    get() {
      const { Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl } = this;
      return [Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl];
    }
    // prettier-ignore
    set(Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl) {
      this.Ah = Ah | 0;
      this.Al = Al | 0;
      this.Bh = Bh | 0;
      this.Bl = Bl | 0;
      this.Ch = Ch | 0;
      this.Cl = Cl | 0;
      this.Dh = Dh | 0;
      this.Dl = Dl | 0;
      this.Eh = Eh | 0;
      this.El = El | 0;
      this.Fh = Fh | 0;
      this.Fl = Fl | 0;
      this.Gh = Gh | 0;
      this.Gl = Gl | 0;
      this.Hh = Hh | 0;
      this.Hl = Hl | 0;
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4) {
        SHA512_W_H[i] = view.getUint32(offset);
        SHA512_W_L[i] = view.getUint32(offset += 4);
      }
      for (let i = 16; i < 80; i++) {
        const W15h = SHA512_W_H[i - 15] | 0;
        const W15l = SHA512_W_L[i - 15] | 0;
        const s0h = u64_default.rotrSH(W15h, W15l, 1) ^ u64_default.rotrSH(W15h, W15l, 8) ^ u64_default.shrSH(W15h, W15l, 7);
        const s0l = u64_default.rotrSL(W15h, W15l, 1) ^ u64_default.rotrSL(W15h, W15l, 8) ^ u64_default.shrSL(W15h, W15l, 7);
        const W2h = SHA512_W_H[i - 2] | 0;
        const W2l = SHA512_W_L[i - 2] | 0;
        const s1h = u64_default.rotrSH(W2h, W2l, 19) ^ u64_default.rotrBH(W2h, W2l, 61) ^ u64_default.shrSH(W2h, W2l, 6);
        const s1l = u64_default.rotrSL(W2h, W2l, 19) ^ u64_default.rotrBL(W2h, W2l, 61) ^ u64_default.shrSL(W2h, W2l, 6);
        const SUMl = u64_default.add4L(s0l, s1l, SHA512_W_L[i - 7], SHA512_W_L[i - 16]);
        const SUMh = u64_default.add4H(SUMl, s0h, s1h, SHA512_W_H[i - 7], SHA512_W_H[i - 16]);
        SHA512_W_H[i] = SUMh | 0;
        SHA512_W_L[i] = SUMl | 0;
      }
      let { Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl } = this;
      for (let i = 0; i < 80; i++) {
        const sigma1h = u64_default.rotrSH(Eh, El, 14) ^ u64_default.rotrSH(Eh, El, 18) ^ u64_default.rotrBH(Eh, El, 41);
        const sigma1l = u64_default.rotrSL(Eh, El, 14) ^ u64_default.rotrSL(Eh, El, 18) ^ u64_default.rotrBL(Eh, El, 41);
        const CHIh = Eh & Fh ^ ~Eh & Gh;
        const CHIl = El & Fl ^ ~El & Gl;
        const T1ll = u64_default.add5L(Hl, sigma1l, CHIl, SHA512_Kl[i], SHA512_W_L[i]);
        const T1h = u64_default.add5H(T1ll, Hh, sigma1h, CHIh, SHA512_Kh[i], SHA512_W_H[i]);
        const T1l = T1ll | 0;
        const sigma0h = u64_default.rotrSH(Ah, Al, 28) ^ u64_default.rotrBH(Ah, Al, 34) ^ u64_default.rotrBH(Ah, Al, 39);
        const sigma0l = u64_default.rotrSL(Ah, Al, 28) ^ u64_default.rotrBL(Ah, Al, 34) ^ u64_default.rotrBL(Ah, Al, 39);
        const MAJh = Ah & Bh ^ Ah & Ch ^ Bh & Ch;
        const MAJl = Al & Bl ^ Al & Cl ^ Bl & Cl;
        Hh = Gh | 0;
        Hl = Gl | 0;
        Gh = Fh | 0;
        Gl = Fl | 0;
        Fh = Eh | 0;
        Fl = El | 0;
        ({ h: Eh, l: El } = u64_default.add(Dh | 0, Dl | 0, T1h | 0, T1l | 0));
        Dh = Ch | 0;
        Dl = Cl | 0;
        Ch = Bh | 0;
        Cl = Bl | 0;
        Bh = Ah | 0;
        Bl = Al | 0;
        const All = u64_default.add3L(T1l, sigma0l, MAJl);
        Ah = u64_default.add3H(All, T1h, sigma0h, MAJh);
        Al = All | 0;
      }
      ({ h: Ah, l: Al } = u64_default.add(this.Ah | 0, this.Al | 0, Ah | 0, Al | 0));
      ({ h: Bh, l: Bl } = u64_default.add(this.Bh | 0, this.Bl | 0, Bh | 0, Bl | 0));
      ({ h: Ch, l: Cl } = u64_default.add(this.Ch | 0, this.Cl | 0, Ch | 0, Cl | 0));
      ({ h: Dh, l: Dl } = u64_default.add(this.Dh | 0, this.Dl | 0, Dh | 0, Dl | 0));
      ({ h: Eh, l: El } = u64_default.add(this.Eh | 0, this.El | 0, Eh | 0, El | 0));
      ({ h: Fh, l: Fl } = u64_default.add(this.Fh | 0, this.Fl | 0, Fh | 0, Fl | 0));
      ({ h: Gh, l: Gl } = u64_default.add(this.Gh | 0, this.Gl | 0, Gh | 0, Gl | 0));
      ({ h: Hh, l: Hl } = u64_default.add(this.Hh | 0, this.Hl | 0, Hh | 0, Hl | 0));
      this.set(Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl);
    }
    roundClean() {
      SHA512_W_H.fill(0);
      SHA512_W_L.fill(0);
    }
    destroy() {
      this.buffer.fill(0);
      this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
  };
  var sha512 = /* @__PURE__ */ wrapConstructor(() => new SHA512());

  // node_modules/@noble/curves/esm/abstract/utils.js
  var utils_exports = {};
  __export(utils_exports, {
    aInRange: () => aInRange,
    abool: () => abool,
    abytes: () => abytes,
    bitGet: () => bitGet,
    bitLen: () => bitLen,
    bitMask: () => bitMask,
    bitSet: () => bitSet,
    bytesToHex: () => bytesToHex,
    bytesToNumberBE: () => bytesToNumberBE,
    bytesToNumberLE: () => bytesToNumberLE,
    concatBytes: () => concatBytes2,
    createHmacDrbg: () => createHmacDrbg,
    ensureBytes: () => ensureBytes,
    equalBytes: () => equalBytes,
    hexToBytes: () => hexToBytes,
    hexToNumber: () => hexToNumber,
    inRange: () => inRange,
    isBytes: () => isBytes3,
    memoized: () => memoized,
    notImplemented: () => notImplemented,
    numberToBytesBE: () => numberToBytesBE,
    numberToBytesLE: () => numberToBytesLE,
    numberToHexUnpadded: () => numberToHexUnpadded,
    numberToVarBytesBE: () => numberToVarBytesBE,
    utf8ToBytes: () => utf8ToBytes2,
    validateObject: () => validateObject
  });
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var _0n2 = /* @__PURE__ */ BigInt(0);
  var _1n2 = /* @__PURE__ */ BigInt(1);
  var _2n2 = /* @__PURE__ */ BigInt(2);
  function isBytes3(a) {
    return a instanceof Uint8Array || a != null && typeof a === "object" && a.constructor.name === "Uint8Array";
  }
  function abytes(item) {
    if (!isBytes3(item))
      throw new Error("Uint8Array expected");
  }
  function abool(title, value) {
    if (typeof value !== "boolean")
      throw new Error(`${title} must be valid boolean, got "${value}".`);
  }
  var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
  function bytesToHex(bytes2) {
    abytes(bytes2);
    let hex2 = "";
    for (let i = 0; i < bytes2.length; i++) {
      hex2 += hexes[bytes2[i]];
    }
    return hex2;
  }
  function numberToHexUnpadded(num2) {
    const hex2 = num2.toString(16);
    return hex2.length & 1 ? `0${hex2}` : hex2;
  }
  function hexToNumber(hex2) {
    if (typeof hex2 !== "string")
      throw new Error("hex string expected, got " + typeof hex2);
    return BigInt(hex2 === "" ? "0" : `0x${hex2}`);
  }
  var asciis = { _0: 48, _9: 57, _A: 65, _F: 70, _a: 97, _f: 102 };
  function asciiToBase16(char) {
    if (char >= asciis._0 && char <= asciis._9)
      return char - asciis._0;
    if (char >= asciis._A && char <= asciis._F)
      return char - (asciis._A - 10);
    if (char >= asciis._a && char <= asciis._f)
      return char - (asciis._a - 10);
    return;
  }
  function hexToBytes(hex2) {
    if (typeof hex2 !== "string")
      throw new Error("hex string expected, got " + typeof hex2);
    const hl = hex2.length;
    const al = hl / 2;
    if (hl % 2)
      throw new Error("padded hex string expected, got unpadded hex of length " + hl);
    const array = new Uint8Array(al);
    for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
      const n1 = asciiToBase16(hex2.charCodeAt(hi));
      const n2 = asciiToBase16(hex2.charCodeAt(hi + 1));
      if (n1 === void 0 || n2 === void 0) {
        const char = hex2[hi] + hex2[hi + 1];
        throw new Error('hex string expected, got non-hex character "' + char + '" at index ' + hi);
      }
      array[ai] = n1 * 16 + n2;
    }
    return array;
  }
  function bytesToNumberBE(bytes2) {
    return hexToNumber(bytesToHex(bytes2));
  }
  function bytesToNumberLE(bytes2) {
    abytes(bytes2);
    return hexToNumber(bytesToHex(Uint8Array.from(bytes2).reverse()));
  }
  function numberToBytesBE(n, len) {
    return hexToBytes(n.toString(16).padStart(len * 2, "0"));
  }
  function numberToBytesLE(n, len) {
    return numberToBytesBE(n, len).reverse();
  }
  function numberToVarBytesBE(n) {
    return hexToBytes(numberToHexUnpadded(n));
  }
  function ensureBytes(title, hex2, expectedLength) {
    let res;
    if (typeof hex2 === "string") {
      try {
        res = hexToBytes(hex2);
      } catch (e) {
        throw new Error(`${title} must be valid hex string, got "${hex2}". Cause: ${e}`);
      }
    } else if (isBytes3(hex2)) {
      res = Uint8Array.from(hex2);
    } else {
      throw new Error(`${title} must be hex string or Uint8Array`);
    }
    const len = res.length;
    if (typeof expectedLength === "number" && len !== expectedLength)
      throw new Error(`${title} expected ${expectedLength} bytes, got ${len}`);
    return res;
  }
  function concatBytes2(...arrays) {
    let sum = 0;
    for (let i = 0; i < arrays.length; i++) {
      const a = arrays[i];
      abytes(a);
      sum += a.length;
    }
    const res = new Uint8Array(sum);
    for (let i = 0, pad = 0; i < arrays.length; i++) {
      const a = arrays[i];
      res.set(a, pad);
      pad += a.length;
    }
    return res;
  }
  function equalBytes(a, b) {
    if (a.length !== b.length)
      return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++)
      diff |= a[i] ^ b[i];
    return diff === 0;
  }
  function utf8ToBytes2(str) {
    if (typeof str !== "string")
      throw new Error(`utf8ToBytes expected string, got ${typeof str}`);
    return new Uint8Array(new TextEncoder().encode(str));
  }
  var isPosBig = (n) => typeof n === "bigint" && _0n2 <= n;
  function inRange(n, min, max) {
    return isPosBig(n) && isPosBig(min) && isPosBig(max) && min <= n && n < max;
  }
  function aInRange(title, n, min, max) {
    if (!inRange(n, min, max))
      throw new Error(`expected valid ${title}: ${min} <= n < ${max}, got ${typeof n} ${n}`);
  }
  function bitLen(n) {
    let len;
    for (len = 0; n > _0n2; n >>= _1n2, len += 1)
      ;
    return len;
  }
  function bitGet(n, pos) {
    return n >> BigInt(pos) & _1n2;
  }
  function bitSet(n, pos, value) {
    return n | (value ? _1n2 : _0n2) << BigInt(pos);
  }
  var bitMask = (n) => (_2n2 << BigInt(n - 1)) - _1n2;
  var u8n = (data) => new Uint8Array(data);
  var u8fr = (arr) => Uint8Array.from(arr);
  function createHmacDrbg(hashLen, qByteLen, hmacFn) {
    if (typeof hashLen !== "number" || hashLen < 2)
      throw new Error("hashLen must be a number");
    if (typeof qByteLen !== "number" || qByteLen < 2)
      throw new Error("qByteLen must be a number");
    if (typeof hmacFn !== "function")
      throw new Error("hmacFn must be a function");
    let v = u8n(hashLen);
    let k = u8n(hashLen);
    let i = 0;
    const reset = () => {
      v.fill(1);
      k.fill(0);
      i = 0;
    };
    const h = (...b) => hmacFn(k, v, ...b);
    const reseed = (seed = u8n()) => {
      k = h(u8fr([0]), seed);
      v = h();
      if (seed.length === 0)
        return;
      k = h(u8fr([1]), seed);
      v = h();
    };
    const gen2 = () => {
      if (i++ >= 1e3)
        throw new Error("drbg: tried 1000 values");
      let len = 0;
      const out = [];
      while (len < qByteLen) {
        v = h();
        const sl = v.slice();
        out.push(sl);
        len += v.length;
      }
      return concatBytes2(...out);
    };
    const genUntil = (seed, pred) => {
      reset();
      reseed(seed);
      let res = void 0;
      while (!(res = pred(gen2())))
        reseed();
      reset();
      return res;
    };
    return genUntil;
  }
  var validatorFns = {
    bigint: (val) => typeof val === "bigint",
    function: (val) => typeof val === "function",
    boolean: (val) => typeof val === "boolean",
    string: (val) => typeof val === "string",
    stringOrUint8Array: (val) => typeof val === "string" || isBytes3(val),
    isSafeInteger: (val) => Number.isSafeInteger(val),
    array: (val) => Array.isArray(val),
    field: (val, object) => object.Fp.isValid(val),
    hash: (val) => typeof val === "function" && Number.isSafeInteger(val.outputLen)
  };
  function validateObject(object, validators, optValidators = {}) {
    const checkField = (fieldName, type, isOptional) => {
      const checkVal = validatorFns[type];
      if (typeof checkVal !== "function")
        throw new Error(`Invalid validator "${type}", expected function`);
      const val = object[fieldName];
      if (isOptional && val === void 0)
        return;
      if (!checkVal(val, object)) {
        throw new Error(`Invalid param ${String(fieldName)}=${val} (${typeof val}), expected ${type}`);
      }
    };
    for (const [fieldName, type] of Object.entries(validators))
      checkField(fieldName, type, false);
    for (const [fieldName, type] of Object.entries(optValidators))
      checkField(fieldName, type, true);
    return object;
  }
  var notImplemented = () => {
    throw new Error("not implemented");
  };
  function memoized(fn) {
    const map = /* @__PURE__ */ new WeakMap();
    return (arg, ...args) => {
      const val = map.get(arg);
      if (val !== void 0)
        return val;
      const computed = fn(arg, ...args);
      map.set(arg, computed);
      return computed;
    };
  }

  // node_modules/@noble/curves/esm/abstract/modular.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var _0n3 = BigInt(0);
  var _1n3 = BigInt(1);
  var _2n3 = BigInt(2);
  var _3n = BigInt(3);
  var _4n = BigInt(4);
  var _5n = BigInt(5);
  var _8n = BigInt(8);
  var _9n = BigInt(9);
  var _16n = BigInt(16);
  function mod(a, b) {
    const result = a % b;
    return result >= _0n3 ? result : b + result;
  }
  function pow(num2, power, modulo) {
    if (modulo <= _0n3 || power < _0n3)
      throw new Error("Expected power/modulo > 0");
    if (modulo === _1n3)
      return _0n3;
    let res = _1n3;
    while (power > _0n3) {
      if (power & _1n3)
        res = res * num2 % modulo;
      num2 = num2 * num2 % modulo;
      power >>= _1n3;
    }
    return res;
  }
  function pow2(x, power, modulo) {
    let res = x;
    while (power-- > _0n3) {
      res *= res;
      res %= modulo;
    }
    return res;
  }
  function invert(number2, modulo) {
    if (number2 === _0n3 || modulo <= _0n3) {
      throw new Error(`invert: expected positive integers, got n=${number2} mod=${modulo}`);
    }
    let a = mod(number2, modulo);
    let b = modulo;
    let x = _0n3, y = _1n3, u = _1n3, v = _0n3;
    while (a !== _0n3) {
      const q2 = b / a;
      const r = b % a;
      const m = x - u * q2;
      const n = y - v * q2;
      b = a, a = r, x = u, y = v, u = m, v = n;
    }
    const gcd2 = b;
    if (gcd2 !== _1n3)
      throw new Error("invert: does not exist");
    return mod(x, modulo);
  }
  function tonelliShanks(P) {
    const legendreC = (P - _1n3) / _2n3;
    let Q, S, Z;
    for (Q = P - _1n3, S = 0; Q % _2n3 === _0n3; Q /= _2n3, S++)
      ;
    for (Z = _2n3; Z < P && pow(Z, legendreC, P) !== P - _1n3; Z++)
      ;
    if (S === 1) {
      const p1div4 = (P + _1n3) / _4n;
      return function tonelliFast(Fp3, n) {
        const root = Fp3.pow(n, p1div4);
        if (!Fp3.eql(Fp3.sqr(root), n))
          throw new Error("Cannot find square root");
        return root;
      };
    }
    const Q1div2 = (Q + _1n3) / _2n3;
    return function tonelliSlow(Fp3, n) {
      if (Fp3.pow(n, legendreC) === Fp3.neg(Fp3.ONE))
        throw new Error("Cannot find square root");
      let r = S;
      let g = Fp3.pow(Fp3.mul(Fp3.ONE, Z), Q);
      let x = Fp3.pow(n, Q1div2);
      let b = Fp3.pow(n, Q);
      while (!Fp3.eql(b, Fp3.ONE)) {
        if (Fp3.eql(b, Fp3.ZERO))
          return Fp3.ZERO;
        let m = 1;
        for (let t2 = Fp3.sqr(b); m < r; m++) {
          if (Fp3.eql(t2, Fp3.ONE))
            break;
          t2 = Fp3.sqr(t2);
        }
        const ge = Fp3.pow(g, _1n3 << BigInt(r - m - 1));
        g = Fp3.sqr(ge);
        x = Fp3.mul(x, ge);
        b = Fp3.mul(b, g);
        r = m;
      }
      return x;
    };
  }
  function FpSqrt(P) {
    if (P % _4n === _3n) {
      const p1div4 = (P + _1n3) / _4n;
      return function sqrt3mod4(Fp3, n) {
        const root = Fp3.pow(n, p1div4);
        if (!Fp3.eql(Fp3.sqr(root), n))
          throw new Error("Cannot find square root");
        return root;
      };
    }
    if (P % _8n === _5n) {
      const c1 = (P - _5n) / _8n;
      return function sqrt5mod8(Fp3, n) {
        const n2 = Fp3.mul(n, _2n3);
        const v = Fp3.pow(n2, c1);
        const nv = Fp3.mul(n, v);
        const i = Fp3.mul(Fp3.mul(nv, _2n3), v);
        const root = Fp3.mul(nv, Fp3.sub(i, Fp3.ONE));
        if (!Fp3.eql(Fp3.sqr(root), n))
          throw new Error("Cannot find square root");
        return root;
      };
    }
    if (P % _16n === _9n) {
    }
    return tonelliShanks(P);
  }
  var isNegativeLE = (num2, modulo) => (mod(num2, modulo) & _1n3) === _1n3;
  var FIELD_FIELDS = [
    "create",
    "isValid",
    "is0",
    "neg",
    "inv",
    "sqrt",
    "sqr",
    "eql",
    "add",
    "sub",
    "mul",
    "pow",
    "div",
    "addN",
    "subN",
    "mulN",
    "sqrN"
  ];
  function validateField(field) {
    const initial = {
      ORDER: "bigint",
      MASK: "bigint",
      BYTES: "isSafeInteger",
      BITS: "isSafeInteger"
    };
    const opts = FIELD_FIELDS.reduce((map, val) => {
      map[val] = "function";
      return map;
    }, initial);
    return validateObject(field, opts);
  }
  function FpPow(f, num2, power) {
    if (power < _0n3)
      throw new Error("Expected power > 0");
    if (power === _0n3)
      return f.ONE;
    if (power === _1n3)
      return num2;
    let p = f.ONE;
    let d = num2;
    while (power > _0n3) {
      if (power & _1n3)
        p = f.mul(p, d);
      d = f.sqr(d);
      power >>= _1n3;
    }
    return p;
  }
  function FpInvertBatch(f, nums) {
    const tmp = new Array(nums.length);
    const lastMultiplied = nums.reduce((acc, num2, i) => {
      if (f.is0(num2))
        return acc;
      tmp[i] = acc;
      return f.mul(acc, num2);
    }, f.ONE);
    const inverted = f.inv(lastMultiplied);
    nums.reduceRight((acc, num2, i) => {
      if (f.is0(num2))
        return acc;
      tmp[i] = f.mul(acc, tmp[i]);
      return f.mul(acc, num2);
    }, inverted);
    return tmp;
  }
  function nLength(n, nBitLength) {
    const _nBitLength = nBitLength !== void 0 ? nBitLength : n.toString(2).length;
    const nByteLength = Math.ceil(_nBitLength / 8);
    return { nBitLength: _nBitLength, nByteLength };
  }
  function Field(ORDER, bitLen2, isLE2 = false, redef = {}) {
    if (ORDER <= _0n3)
      throw new Error(`Expected Field ORDER > 0, got ${ORDER}`);
    const { nBitLength: BITS, nByteLength: BYTES } = nLength(ORDER, bitLen2);
    if (BYTES > 2048)
      throw new Error("Field lengths over 2048 bytes are not supported");
    const sqrtP = FpSqrt(ORDER);
    const f = Object.freeze({
      ORDER,
      BITS,
      BYTES,
      MASK: bitMask(BITS),
      ZERO: _0n3,
      ONE: _1n3,
      create: (num2) => mod(num2, ORDER),
      isValid: (num2) => {
        if (typeof num2 !== "bigint")
          throw new Error(`Invalid field element: expected bigint, got ${typeof num2}`);
        return _0n3 <= num2 && num2 < ORDER;
      },
      is0: (num2) => num2 === _0n3,
      isOdd: (num2) => (num2 & _1n3) === _1n3,
      neg: (num2) => mod(-num2, ORDER),
      eql: (lhs, rhs) => lhs === rhs,
      sqr: (num2) => mod(num2 * num2, ORDER),
      add: (lhs, rhs) => mod(lhs + rhs, ORDER),
      sub: (lhs, rhs) => mod(lhs - rhs, ORDER),
      mul: (lhs, rhs) => mod(lhs * rhs, ORDER),
      pow: (num2, power) => FpPow(f, num2, power),
      div: (lhs, rhs) => mod(lhs * invert(rhs, ORDER), ORDER),
      // Same as above, but doesn't normalize
      sqrN: (num2) => num2 * num2,
      addN: (lhs, rhs) => lhs + rhs,
      subN: (lhs, rhs) => lhs - rhs,
      mulN: (lhs, rhs) => lhs * rhs,
      inv: (num2) => invert(num2, ORDER),
      sqrt: redef.sqrt || ((n) => sqrtP(f, n)),
      invertBatch: (lst) => FpInvertBatch(f, lst),
      // TODO: do we really need constant cmov?
      // We don't have const-time bigints anyway, so probably will be not very useful
      cmov: (a, b, c) => c ? b : a,
      toBytes: (num2) => isLE2 ? numberToBytesLE(num2, BYTES) : numberToBytesBE(num2, BYTES),
      fromBytes: (bytes2) => {
        if (bytes2.length !== BYTES)
          throw new Error(`Fp.fromBytes: expected ${BYTES}, got ${bytes2.length}`);
        return isLE2 ? bytesToNumberLE(bytes2) : bytesToNumberBE(bytes2);
      }
    });
    return Object.freeze(f);
  }
  function getFieldBytesLength(fieldOrder) {
    if (typeof fieldOrder !== "bigint")
      throw new Error("field order must be bigint");
    const bitLength = fieldOrder.toString(2).length;
    return Math.ceil(bitLength / 8);
  }
  function getMinHashLength(fieldOrder) {
    const length = getFieldBytesLength(fieldOrder);
    return length + Math.ceil(length / 2);
  }
  function mapHashToField(key, fieldOrder, isLE2 = false) {
    const len = key.length;
    const fieldLen = getFieldBytesLength(fieldOrder);
    const minLen = getMinHashLength(fieldOrder);
    if (len < 16 || len < minLen || len > 1024)
      throw new Error(`expected ${minLen}-1024 bytes of input, got ${len}`);
    const num2 = isLE2 ? bytesToNumberBE(key) : bytesToNumberLE(key);
    const reduced = mod(num2, fieldOrder - _1n3) + _1n3;
    return isLE2 ? numberToBytesLE(reduced, fieldLen) : numberToBytesBE(reduced, fieldLen);
  }

  // node_modules/@noble/curves/esm/abstract/curve.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var _0n4 = BigInt(0);
  var _1n4 = BigInt(1);
  var pointPrecomputes = /* @__PURE__ */ new WeakMap();
  var pointWindowSizes = /* @__PURE__ */ new WeakMap();
  function wNAF(c, bits) {
    const constTimeNegate = (condition, item) => {
      const neg = item.negate();
      return condition ? neg : item;
    };
    const validateW = (W) => {
      if (!Number.isSafeInteger(W) || W <= 0 || W > bits)
        throw new Error(`Wrong window size=${W}, should be [1..${bits}]`);
    };
    const opts = (W) => {
      validateW(W);
      const windows = Math.ceil(bits / W) + 1;
      const windowSize = 2 ** (W - 1);
      return { windows, windowSize };
    };
    return {
      constTimeNegate,
      // non-const time multiplication ladder
      unsafeLadder(elm, n) {
        let p = c.ZERO;
        let d = elm;
        while (n > _0n4) {
          if (n & _1n4)
            p = p.add(d);
          d = d.double();
          n >>= _1n4;
        }
        return p;
      },
      /**
       * Creates a wNAF precomputation window. Used for caching.
       * Default window size is set by `utils.precompute()` and is equal to 8.
       * Number of precomputed points depends on the curve size:
       * 2^(𝑊−1) * (Math.ceil(𝑛 / 𝑊) + 1), where:
       * - 𝑊 is the window size
       * - 𝑛 is the bitlength of the curve order.
       * For a 256-bit curve and window size 8, the number of precomputed points is 128 * 33 = 4224.
       * @returns precomputed point tables flattened to a single array
       */
      precomputeWindow(elm, W) {
        const { windows, windowSize } = opts(W);
        const points = [];
        let p = elm;
        let base = p;
        for (let window = 0; window < windows; window++) {
          base = p;
          points.push(base);
          for (let i = 1; i < windowSize; i++) {
            base = base.add(p);
            points.push(base);
          }
          p = base.double();
        }
        return points;
      },
      /**
       * Implements ec multiplication using precomputed tables and w-ary non-adjacent form.
       * @param W window size
       * @param precomputes precomputed tables
       * @param n scalar (we don't check here, but should be less than curve order)
       * @returns real and fake (for const-time) points
       */
      wNAF(W, precomputes, n) {
        const { windows, windowSize } = opts(W);
        let p = c.ZERO;
        let f = c.BASE;
        const mask = BigInt(2 ** W - 1);
        const maxNumber = 2 ** W;
        const shiftBy = BigInt(W);
        for (let window = 0; window < windows; window++) {
          const offset = window * windowSize;
          let wbits = Number(n & mask);
          n >>= shiftBy;
          if (wbits > windowSize) {
            wbits -= maxNumber;
            n += _1n4;
          }
          const offset1 = offset;
          const offset2 = offset + Math.abs(wbits) - 1;
          const cond1 = window % 2 !== 0;
          const cond2 = wbits < 0;
          if (wbits === 0) {
            f = f.add(constTimeNegate(cond1, precomputes[offset1]));
          } else {
            p = p.add(constTimeNegate(cond2, precomputes[offset2]));
          }
        }
        return { p, f };
      },
      wNAFCached(P, n, transform) {
        const W = pointWindowSizes.get(P) || 1;
        let comp = pointPrecomputes.get(P);
        if (!comp) {
          comp = this.precomputeWindow(P, W);
          if (W !== 1)
            pointPrecomputes.set(P, transform(comp));
        }
        return this.wNAF(W, comp, n);
      },
      // We calculate precomputes for elliptic curve point multiplication
      // using windowed method. This specifies window size and
      // stores precomputed values. Usually only base point would be precomputed.
      setWindowSize(P, W) {
        validateW(W);
        pointWindowSizes.set(P, W);
        pointPrecomputes.delete(P);
      }
    };
  }
  function validateBasic(curve) {
    validateField(curve.Fp);
    validateObject(curve, {
      n: "bigint",
      h: "bigint",
      Gx: "field",
      Gy: "field"
    }, {
      nBitLength: "isSafeInteger",
      nByteLength: "isSafeInteger"
    });
    return Object.freeze({
      ...nLength(curve.n, curve.nBitLength),
      ...curve,
      ...{ p: curve.Fp.ORDER }
    });
  }

  // node_modules/@noble/curves/esm/abstract/edwards.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var _0n5 = BigInt(0);
  var _1n5 = BigInt(1);
  var _2n4 = BigInt(2);
  var _8n2 = BigInt(8);
  var VERIFY_DEFAULT = { zip215: true };
  function validateOpts(curve) {
    const opts = validateBasic(curve);
    validateObject(curve, {
      hash: "function",
      a: "bigint",
      d: "bigint",
      randomBytes: "function"
    }, {
      adjustScalarBytes: "function",
      domain: "function",
      uvRatio: "function",
      mapToCurve: "function"
    });
    return Object.freeze({ ...opts });
  }
  function twistedEdwards(curveDef) {
    const CURVE = validateOpts(curveDef);
    const { Fp: Fp3, n: CURVE_ORDER, prehash, hash: cHash, randomBytes: randomBytes2, nByteLength, h: cofactor } = CURVE;
    const MASK = _2n4 << BigInt(nByteLength * 8) - _1n5;
    const modP = Fp3.create;
    const uvRatio2 = CURVE.uvRatio || ((u, v) => {
      try {
        return { isValid: true, value: Fp3.sqrt(u * Fp3.inv(v)) };
      } catch (e) {
        return { isValid: false, value: _0n5 };
      }
    });
    const adjustScalarBytes2 = CURVE.adjustScalarBytes || ((bytes2) => bytes2);
    const domain = CURVE.domain || ((data, ctx, phflag) => {
      abool("phflag", phflag);
      if (ctx.length || phflag)
        throw new Error("Contexts/pre-hash are not supported");
      return data;
    });
    function aCoordinate(title, n) {
      aInRange("coordinate " + title, n, _0n5, MASK);
    }
    function assertPoint(other) {
      if (!(other instanceof Point2))
        throw new Error("ExtendedPoint expected");
    }
    const toAffineMemo = memoized((p, iz) => {
      const { ex: x, ey: y, ez: z } = p;
      const is0 = p.is0();
      if (iz == null)
        iz = is0 ? _8n2 : Fp3.inv(z);
      const ax = modP(x * iz);
      const ay = modP(y * iz);
      const zz = modP(z * iz);
      if (is0)
        return { x: _0n5, y: _1n5 };
      if (zz !== _1n5)
        throw new Error("invZ was invalid");
      return { x: ax, y: ay };
    });
    const assertValidMemo = memoized((p) => {
      const { a, d } = CURVE;
      if (p.is0())
        throw new Error("bad point: ZERO");
      const { ex: X, ey: Y, ez: Z, et: T } = p;
      const X2 = modP(X * X);
      const Y2 = modP(Y * Y);
      const Z2 = modP(Z * Z);
      const Z4 = modP(Z2 * Z2);
      const aX2 = modP(X2 * a);
      const left = modP(Z2 * modP(aX2 + Y2));
      const right = modP(Z4 + modP(d * modP(X2 * Y2)));
      if (left !== right)
        throw new Error("bad point: equation left != right (1)");
      const XY = modP(X * Y);
      const ZT = modP(Z * T);
      if (XY !== ZT)
        throw new Error("bad point: equation left != right (2)");
      return true;
    });
    class Point2 {
      constructor(ex, ey, ez, et) {
        this.ex = ex;
        this.ey = ey;
        this.ez = ez;
        this.et = et;
        aCoordinate("x", ex);
        aCoordinate("y", ey);
        aCoordinate("z", ez);
        aCoordinate("t", et);
        Object.freeze(this);
      }
      get x() {
        return this.toAffine().x;
      }
      get y() {
        return this.toAffine().y;
      }
      static fromAffine(p) {
        if (p instanceof Point2)
          throw new Error("extended point not allowed");
        const { x, y } = p || {};
        aCoordinate("x", x);
        aCoordinate("y", y);
        return new Point2(x, y, _1n5, modP(x * y));
      }
      static normalizeZ(points) {
        const toInv = Fp3.invertBatch(points.map((p) => p.ez));
        return points.map((p, i) => p.toAffine(toInv[i])).map(Point2.fromAffine);
      }
      // "Private method", don't use it directly
      _setWindowSize(windowSize) {
        wnaf.setWindowSize(this, windowSize);
      }
      // Not required for fromHex(), which always creates valid points.
      // Could be useful for fromAffine().
      assertValidity() {
        assertValidMemo(this);
      }
      // Compare one point to another.
      equals(other) {
        assertPoint(other);
        const { ex: X1, ey: Y1, ez: Z1 } = this;
        const { ex: X2, ey: Y2, ez: Z2 } = other;
        const X1Z2 = modP(X1 * Z2);
        const X2Z1 = modP(X2 * Z1);
        const Y1Z2 = modP(Y1 * Z2);
        const Y2Z1 = modP(Y2 * Z1);
        return X1Z2 === X2Z1 && Y1Z2 === Y2Z1;
      }
      is0() {
        return this.equals(Point2.ZERO);
      }
      negate() {
        return new Point2(modP(-this.ex), this.ey, this.ez, modP(-this.et));
      }
      // Fast algo for doubling Extended Point.
      // https://hyperelliptic.org/EFD/g1p/auto-twisted-extended.html#doubling-dbl-2008-hwcd
      // Cost: 4M + 4S + 1*a + 6add + 1*2.
      double() {
        const { a } = CURVE;
        const { ex: X1, ey: Y1, ez: Z1 } = this;
        const A = modP(X1 * X1);
        const B = modP(Y1 * Y1);
        const C = modP(_2n4 * modP(Z1 * Z1));
        const D = modP(a * A);
        const x1y1 = X1 + Y1;
        const E = modP(modP(x1y1 * x1y1) - A - B);
        const G3 = D + B;
        const F = G3 - C;
        const H2 = D - B;
        const X3 = modP(E * F);
        const Y3 = modP(G3 * H2);
        const T3 = modP(E * H2);
        const Z3 = modP(F * G3);
        return new Point2(X3, Y3, Z3, T3);
      }
      // Fast algo for adding 2 Extended Points.
      // https://hyperelliptic.org/EFD/g1p/auto-twisted-extended.html#addition-add-2008-hwcd
      // Cost: 9M + 1*a + 1*d + 7add.
      add(other) {
        assertPoint(other);
        const { a, d } = CURVE;
        const { ex: X1, ey: Y1, ez: Z1, et: T1 } = this;
        const { ex: X2, ey: Y2, ez: Z2, et: T2 } = other;
        if (a === BigInt(-1)) {
          const A2 = modP((Y1 - X1) * (Y2 + X2));
          const B2 = modP((Y1 + X1) * (Y2 - X2));
          const F2 = modP(B2 - A2);
          if (F2 === _0n5)
            return this.double();
          const C2 = modP(Z1 * _2n4 * T2);
          const D2 = modP(T1 * _2n4 * Z2);
          const E2 = D2 + C2;
          const G4 = B2 + A2;
          const H3 = D2 - C2;
          const X32 = modP(E2 * F2);
          const Y32 = modP(G4 * H3);
          const T32 = modP(E2 * H3);
          const Z32 = modP(F2 * G4);
          return new Point2(X32, Y32, Z32, T32);
        }
        const A = modP(X1 * X2);
        const B = modP(Y1 * Y2);
        const C = modP(T1 * d * T2);
        const D = modP(Z1 * Z2);
        const E = modP((X1 + Y1) * (X2 + Y2) - A - B);
        const F = D - C;
        const G3 = D + C;
        const H2 = modP(B - a * A);
        const X3 = modP(E * F);
        const Y3 = modP(G3 * H2);
        const T3 = modP(E * H2);
        const Z3 = modP(F * G3);
        return new Point2(X3, Y3, Z3, T3);
      }
      subtract(other) {
        return this.add(other.negate());
      }
      wNAF(n) {
        return wnaf.wNAFCached(this, n, Point2.normalizeZ);
      }
      // Constant-time multiplication.
      multiply(scalar) {
        const n = scalar;
        aInRange("scalar", n, _1n5, CURVE_ORDER);
        const { p, f } = this.wNAF(n);
        return Point2.normalizeZ([p, f])[0];
      }
      // Non-constant-time multiplication. Uses double-and-add algorithm.
      // It's faster, but should only be used when you don't care about
      // an exposed private key e.g. sig verification.
      // Does NOT allow scalars higher than CURVE.n.
      multiplyUnsafe(scalar) {
        const n = scalar;
        aInRange("scalar", n, _0n5, CURVE_ORDER);
        if (n === _0n5)
          return I;
        if (this.equals(I) || n === _1n5)
          return this;
        if (this.equals(G2))
          return this.wNAF(n).p;
        return wnaf.unsafeLadder(this, n);
      }
      // Checks if point is of small order.
      // If you add something to small order point, you will have "dirty"
      // point with torsion component.
      // Multiplies point by cofactor and checks if the result is 0.
      isSmallOrder() {
        return this.multiplyUnsafe(cofactor).is0();
      }
      // Multiplies point by curve order and checks if the result is 0.
      // Returns `false` is the point is dirty.
      isTorsionFree() {
        return wnaf.unsafeLadder(this, CURVE_ORDER).is0();
      }
      // Converts Extended point to default (x, y) coordinates.
      // Can accept precomputed Z^-1 - for example, from invertBatch.
      toAffine(iz) {
        return toAffineMemo(this, iz);
      }
      clearCofactor() {
        const { h: cofactor2 } = CURVE;
        if (cofactor2 === _1n5)
          return this;
        return this.multiplyUnsafe(cofactor2);
      }
      // Converts hash string or Uint8Array to Point.
      // Uses algo from RFC8032 5.1.3.
      static fromHex(hex2, zip215 = false) {
        const { d, a } = CURVE;
        const len = Fp3.BYTES;
        hex2 = ensureBytes("pointHex", hex2, len);
        abool("zip215", zip215);
        const normed = hex2.slice();
        const lastByte = hex2[len - 1];
        normed[len - 1] = lastByte & ~128;
        const y = bytesToNumberLE(normed);
        const max = zip215 ? MASK : Fp3.ORDER;
        aInRange("pointHex.y", y, _0n5, max);
        const y2 = modP(y * y);
        const u = modP(y2 - _1n5);
        const v = modP(d * y2 - a);
        let { isValid, value: x } = uvRatio2(u, v);
        if (!isValid)
          throw new Error("Point.fromHex: invalid y coordinate");
        const isXOdd = (x & _1n5) === _1n5;
        const isLastByteOdd = (lastByte & 128) !== 0;
        if (!zip215 && x === _0n5 && isLastByteOdd)
          throw new Error("Point.fromHex: x=0 and x_0=1");
        if (isLastByteOdd !== isXOdd)
          x = modP(-x);
        return Point2.fromAffine({ x, y });
      }
      static fromPrivateKey(privKey) {
        return getExtendedPublicKey(privKey).point;
      }
      toRawBytes() {
        const { x, y } = this.toAffine();
        const bytes2 = numberToBytesLE(y, Fp3.BYTES);
        bytes2[bytes2.length - 1] |= x & _1n5 ? 128 : 0;
        return bytes2;
      }
      toHex() {
        return bytesToHex(this.toRawBytes());
      }
    }
    Point2.BASE = new Point2(CURVE.Gx, CURVE.Gy, _1n5, modP(CURVE.Gx * CURVE.Gy));
    Point2.ZERO = new Point2(_0n5, _1n5, _1n5, _0n5);
    const { BASE: G2, ZERO: I } = Point2;
    const wnaf = wNAF(Point2, nByteLength * 8);
    function modN(a) {
      return mod(a, CURVE_ORDER);
    }
    function modN_LE(hash2) {
      return modN(bytesToNumberLE(hash2));
    }
    function getExtendedPublicKey(key) {
      const len = nByteLength;
      key = ensureBytes("private key", key, len);
      const hashed = ensureBytes("hashed private key", cHash(key), 2 * len);
      const head = adjustScalarBytes2(hashed.slice(0, len));
      const prefix = hashed.slice(len, 2 * len);
      const scalar = modN_LE(head);
      const point = G2.multiply(scalar);
      const pointBytes = point.toRawBytes();
      return { head, prefix, scalar, point, pointBytes };
    }
    function getPublicKey(privKey) {
      return getExtendedPublicKey(privKey).pointBytes;
    }
    function hashDomainToScalar(context = new Uint8Array(), ...msgs) {
      const msg = concatBytes2(...msgs);
      return modN_LE(cHash(domain(msg, ensureBytes("context", context), !!prehash)));
    }
    function sign(msg, privKey, options = {}) {
      msg = ensureBytes("message", msg);
      if (prehash)
        msg = prehash(msg);
      const { prefix, scalar, pointBytes } = getExtendedPublicKey(privKey);
      const r = hashDomainToScalar(options.context, prefix, msg);
      const R = G2.multiply(r).toRawBytes();
      const k = hashDomainToScalar(options.context, R, pointBytes, msg);
      const s = modN(r + k * scalar);
      aInRange("signature.s", s, _0n5, CURVE_ORDER);
      const res = concatBytes2(R, numberToBytesLE(s, Fp3.BYTES));
      return ensureBytes("result", res, nByteLength * 2);
    }
    const verifyOpts = VERIFY_DEFAULT;
    function verify(sig, msg, publicKey, options = verifyOpts) {
      const { context, zip215 } = options;
      const len = Fp3.BYTES;
      sig = ensureBytes("signature", sig, 2 * len);
      msg = ensureBytes("message", msg);
      if (zip215 !== void 0)
        abool("zip215", zip215);
      if (prehash)
        msg = prehash(msg);
      const s = bytesToNumberLE(sig.slice(len, 2 * len));
      let A, R, SB;
      try {
        A = Point2.fromHex(publicKey, zip215);
        R = Point2.fromHex(sig.slice(0, len), zip215);
        SB = G2.multiplyUnsafe(s);
      } catch (error) {
        return false;
      }
      if (!zip215 && A.isSmallOrder())
        return false;
      const k = hashDomainToScalar(context, R.toRawBytes(), A.toRawBytes(), msg);
      const RkA = R.add(A.multiplyUnsafe(k));
      return RkA.subtract(SB).clearCofactor().equals(Point2.ZERO);
    }
    G2._setWindowSize(8);
    const utils = {
      getExtendedPublicKey,
      // ed25519 private keys are uniform 32b. No need to check for modulo bias, like in secp256k1.
      randomPrivateKey: () => randomBytes2(Fp3.BYTES),
      /**
       * We're doing scalar multiplication (used in getPublicKey etc) with precomputed BASE_POINT
       * values. This slows down first getPublicKey() by milliseconds (see Speed section),
       * but allows to speed-up subsequent getPublicKey() calls up to 20x.
       * @param windowSize 2, 4, 8, 16
       */
      precompute(windowSize = 8, point = Point2.BASE) {
        point._setWindowSize(windowSize);
        point.multiply(BigInt(3));
        return point;
      }
    };
    return {
      CURVE,
      getPublicKey,
      sign,
      verify,
      ExtendedPoint: Point2,
      utils
    };
  }

  // node_modules/@noble/curves/esm/ed25519.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var ED25519_P = BigInt("57896044618658097711785492504343953926634992332820282019728792003956564819949");
  var ED25519_SQRT_M1 = /* @__PURE__ */ BigInt("19681161376707505956807079304988542015446066515923890162744021073123829784752");
  var _0n6 = BigInt(0);
  var _1n6 = BigInt(1);
  var _2n5 = BigInt(2);
  var _3n2 = BigInt(3);
  var _5n2 = BigInt(5);
  var _8n3 = BigInt(8);
  function ed25519_pow_2_252_3(x) {
    const _10n = BigInt(10), _20n = BigInt(20), _40n = BigInt(40), _80n = BigInt(80);
    const P = ED25519_P;
    const x2 = x * x % P;
    const b2 = x2 * x % P;
    const b4 = pow2(b2, _2n5, P) * b2 % P;
    const b5 = pow2(b4, _1n6, P) * x % P;
    const b10 = pow2(b5, _5n2, P) * b5 % P;
    const b20 = pow2(b10, _10n, P) * b10 % P;
    const b40 = pow2(b20, _20n, P) * b20 % P;
    const b80 = pow2(b40, _40n, P) * b40 % P;
    const b160 = pow2(b80, _80n, P) * b80 % P;
    const b240 = pow2(b160, _80n, P) * b80 % P;
    const b250 = pow2(b240, _10n, P) * b10 % P;
    const pow_p_5_8 = pow2(b250, _2n5, P) * x % P;
    return { pow_p_5_8, b2 };
  }
  function adjustScalarBytes(bytes2) {
    bytes2[0] &= 248;
    bytes2[31] &= 127;
    bytes2[31] |= 64;
    return bytes2;
  }
  function uvRatio(u, v) {
    const P = ED25519_P;
    const v3 = mod(v * v * v, P);
    const v7 = mod(v3 * v3 * v, P);
    const pow3 = ed25519_pow_2_252_3(u * v7).pow_p_5_8;
    let x = mod(u * v3 * pow3, P);
    const vx2 = mod(v * x * x, P);
    const root1 = x;
    const root2 = mod(x * ED25519_SQRT_M1, P);
    const useRoot1 = vx2 === u;
    const useRoot2 = vx2 === mod(-u, P);
    const noRoot = vx2 === mod(-u * ED25519_SQRT_M1, P);
    if (useRoot1)
      x = root1;
    if (useRoot2 || noRoot)
      x = root2;
    if (isNegativeLE(x, P))
      x = mod(-x, P);
    return { isValid: useRoot1 || useRoot2, value: x };
  }
  var Fp = /* @__PURE__ */ (() => Field(ED25519_P, void 0, true))();
  var ed25519Defaults = /* @__PURE__ */ (() => ({
    // Param: a
    a: BigInt(-1),
    // Fp.create(-1) is proper; our way still works and is faster
    // d is equal to -121665/121666 over finite field.
    // Negative number is P - number, and division is invert(number, P)
    d: BigInt("37095705934669439343138083508754565189542113879843219016388785533085940283555"),
    // Finite field 𝔽p over which we'll do calculations; 2n**255n - 19n
    Fp,
    // Subgroup order: how many points curve has
    // 2n**252n + 27742317777372353535851937790883648493n;
    n: BigInt("7237005577332262213973186563042994240857116359379907606001950938285454250989"),
    // Cofactor
    h: _8n3,
    // Base point (x, y) aka generator point
    Gx: BigInt("15112221349535400772501151409588531511454012693041857206046113283949847762202"),
    Gy: BigInt("46316835694926478169428394003475163141307993866256225615783033603165251855960"),
    hash: sha512,
    randomBytes,
    adjustScalarBytes,
    // dom2
    // Ratio of u to v. Allows us to combine inversion and square root. Uses algo from RFC8032 5.1.3.
    // Constant-time, u/√v
    uvRatio
  }))();
  var ed25519 = /* @__PURE__ */ (() => twistedEdwards(ed25519Defaults))();

  // node_modules/@noble/hashes/esm/hmac.js
  var HMAC = class extends Hash {
    constructor(hash2, _key) {
      super();
      this.finished = false;
      this.destroyed = false;
      hash(hash2);
      const key = toBytes(_key);
      this.iHash = hash2.create();
      if (typeof this.iHash.update !== "function")
        throw new Error("Expected instance of class which extends utils.Hash");
      this.blockLen = this.iHash.blockLen;
      this.outputLen = this.iHash.outputLen;
      const blockLen = this.blockLen;
      const pad = new Uint8Array(blockLen);
      pad.set(key.length > blockLen ? hash2.create().update(key).digest() : key);
      for (let i = 0; i < pad.length; i++)
        pad[i] ^= 54;
      this.iHash.update(pad);
      this.oHash = hash2.create();
      for (let i = 0; i < pad.length; i++)
        pad[i] ^= 54 ^ 92;
      this.oHash.update(pad);
      pad.fill(0);
    }
    update(buf) {
      exists(this);
      this.iHash.update(buf);
      return this;
    }
    digestInto(out) {
      exists(this);
      bytes(out, this.outputLen);
      this.finished = true;
      this.iHash.digestInto(out);
      this.oHash.update(out);
      this.oHash.digestInto(out);
      this.destroy();
    }
    digest() {
      const out = new Uint8Array(this.oHash.outputLen);
      this.digestInto(out);
      return out;
    }
    _cloneInto(to) {
      to || (to = Object.create(Object.getPrototypeOf(this), {}));
      const { oHash, iHash, finished, destroyed, blockLen, outputLen } = this;
      to = to;
      to.finished = finished;
      to.destroyed = destroyed;
      to.blockLen = blockLen;
      to.outputLen = outputLen;
      to.oHash = oHash._cloneInto(to.oHash);
      to.iHash = iHash._cloneInto(to.iHash);
      return to;
    }
    destroy() {
      this.destroyed = true;
      this.oHash.destroy();
      this.iHash.destroy();
    }
  };
  var hmac = (hash2, key, message) => new HMAC(hash2, key).update(message).digest();
  hmac.create = (hash2, key) => new HMAC(hash2, key);

  // node_modules/@noble/curves/esm/abstract/weierstrass.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  function validateSigVerOpts(opts) {
    if (opts.lowS !== void 0)
      abool("lowS", opts.lowS);
    if (opts.prehash !== void 0)
      abool("prehash", opts.prehash);
  }
  function validatePointOpts(curve) {
    const opts = validateBasic(curve);
    validateObject(opts, {
      a: "field",
      b: "field"
    }, {
      allowedPrivateKeyLengths: "array",
      wrapPrivateKey: "boolean",
      isTorsionFree: "function",
      clearCofactor: "function",
      allowInfinityPoint: "boolean",
      fromBytes: "function",
      toBytes: "function"
    });
    const { endo, Fp: Fp3, a } = opts;
    if (endo) {
      if (!Fp3.eql(a, Fp3.ZERO)) {
        throw new Error("Endomorphism can only be defined for Koblitz curves that have a=0");
      }
      if (typeof endo !== "object" || typeof endo.beta !== "bigint" || typeof endo.splitScalar !== "function") {
        throw new Error("Expected endomorphism with beta: bigint and splitScalar: function");
      }
    }
    return Object.freeze({ ...opts });
  }
  var { bytesToNumberBE: b2n, hexToBytes: h2b } = utils_exports;
  var DER = {
    // asn.1 DER encoding utils
    Err: class DERErr extends Error {
      constructor(m = "") {
        super(m);
      }
    },
    _parseInt(data) {
      const { Err: E } = DER;
      if (data.length < 2 || data[0] !== 2)
        throw new E("Invalid signature integer tag");
      const len = data[1];
      const res = data.subarray(2, len + 2);
      if (!len || res.length !== len)
        throw new E("Invalid signature integer: wrong length");
      if (res[0] & 128)
        throw new E("Invalid signature integer: negative");
      if (res[0] === 0 && !(res[1] & 128))
        throw new E("Invalid signature integer: unnecessary leading zero");
      return { d: b2n(res), l: data.subarray(len + 2) };
    },
    toSig(hex2) {
      const { Err: E } = DER;
      const data = typeof hex2 === "string" ? h2b(hex2) : hex2;
      abytes(data);
      let l = data.length;
      if (l < 2 || data[0] != 48)
        throw new E("Invalid signature tag");
      if (data[1] !== l - 2)
        throw new E("Invalid signature: incorrect length");
      const { d: r, l: sBytes } = DER._parseInt(data.subarray(2));
      const { d: s, l: rBytesLeft } = DER._parseInt(sBytes);
      if (rBytesLeft.length)
        throw new E("Invalid signature: left bytes after parsing");
      return { r, s };
    },
    hexFromSig(sig) {
      const slice = (s2) => Number.parseInt(s2[0], 16) & 8 ? "00" + s2 : s2;
      const h = (num2) => {
        const hex2 = num2.toString(16);
        return hex2.length & 1 ? `0${hex2}` : hex2;
      };
      const s = slice(h(sig.s));
      const r = slice(h(sig.r));
      const shl = s.length / 2;
      const rhl = r.length / 2;
      const sl = h(shl);
      const rl = h(rhl);
      return `30${h(rhl + shl + 4)}02${rl}${r}02${sl}${s}`;
    }
  };
  var _0n7 = BigInt(0);
  var _1n7 = BigInt(1);
  var _2n6 = BigInt(2);
  var _3n3 = BigInt(3);
  var _4n2 = BigInt(4);
  function weierstrassPoints(opts) {
    const CURVE = validatePointOpts(opts);
    const { Fp: Fp3 } = CURVE;
    const toBytes2 = CURVE.toBytes || ((_c, point, _isCompressed) => {
      const a = point.toAffine();
      return concatBytes2(Uint8Array.from([4]), Fp3.toBytes(a.x), Fp3.toBytes(a.y));
    });
    const fromBytes = CURVE.fromBytes || ((bytes2) => {
      const tail = bytes2.subarray(1);
      const x = Fp3.fromBytes(tail.subarray(0, Fp3.BYTES));
      const y = Fp3.fromBytes(tail.subarray(Fp3.BYTES, 2 * Fp3.BYTES));
      return { x, y };
    });
    function weierstrassEquation(x) {
      const { a, b } = CURVE;
      const x2 = Fp3.sqr(x);
      const x3 = Fp3.mul(x2, x);
      return Fp3.add(Fp3.add(x3, Fp3.mul(x, a)), b);
    }
    if (!Fp3.eql(Fp3.sqr(CURVE.Gy), weierstrassEquation(CURVE.Gx)))
      throw new Error("bad generator point: equation left != right");
    function isWithinCurveOrder(num2) {
      return inRange(num2, _1n7, CURVE.n);
    }
    function normPrivateKeyToScalar(key) {
      const { allowedPrivateKeyLengths: lengths, nByteLength, wrapPrivateKey, n: N } = CURVE;
      if (lengths && typeof key !== "bigint") {
        if (isBytes3(key))
          key = bytesToHex(key);
        if (typeof key !== "string" || !lengths.includes(key.length))
          throw new Error("Invalid key");
        key = key.padStart(nByteLength * 2, "0");
      }
      let num2;
      try {
        num2 = typeof key === "bigint" ? key : bytesToNumberBE(ensureBytes("private key", key, nByteLength));
      } catch (error) {
        throw new Error(`private key must be ${nByteLength} bytes, hex or bigint, not ${typeof key}`);
      }
      if (wrapPrivateKey)
        num2 = mod(num2, N);
      aInRange("private key", num2, _1n7, N);
      return num2;
    }
    function assertPrjPoint(other) {
      if (!(other instanceof Point2))
        throw new Error("ProjectivePoint expected");
    }
    const toAffineMemo = memoized((p, iz) => {
      const { px: x, py: y, pz: z } = p;
      if (Fp3.eql(z, Fp3.ONE))
        return { x, y };
      const is0 = p.is0();
      if (iz == null)
        iz = is0 ? Fp3.ONE : Fp3.inv(z);
      const ax = Fp3.mul(x, iz);
      const ay = Fp3.mul(y, iz);
      const zz = Fp3.mul(z, iz);
      if (is0)
        return { x: Fp3.ZERO, y: Fp3.ZERO };
      if (!Fp3.eql(zz, Fp3.ONE))
        throw new Error("invZ was invalid");
      return { x: ax, y: ay };
    });
    const assertValidMemo = memoized((p) => {
      if (p.is0()) {
        if (CURVE.allowInfinityPoint && !Fp3.is0(p.py))
          return;
        throw new Error("bad point: ZERO");
      }
      const { x, y } = p.toAffine();
      if (!Fp3.isValid(x) || !Fp3.isValid(y))
        throw new Error("bad point: x or y not FE");
      const left = Fp3.sqr(y);
      const right = weierstrassEquation(x);
      if (!Fp3.eql(left, right))
        throw new Error("bad point: equation left != right");
      if (!p.isTorsionFree())
        throw new Error("bad point: not in prime-order subgroup");
      return true;
    });
    class Point2 {
      constructor(px, py, pz) {
        this.px = px;
        this.py = py;
        this.pz = pz;
        if (px == null || !Fp3.isValid(px))
          throw new Error("x required");
        if (py == null || !Fp3.isValid(py))
          throw new Error("y required");
        if (pz == null || !Fp3.isValid(pz))
          throw new Error("z required");
        Object.freeze(this);
      }
      // Does not validate if the point is on-curve.
      // Use fromHex instead, or call assertValidity() later.
      static fromAffine(p) {
        const { x, y } = p || {};
        if (!p || !Fp3.isValid(x) || !Fp3.isValid(y))
          throw new Error("invalid affine point");
        if (p instanceof Point2)
          throw new Error("projective point not allowed");
        const is0 = (i) => Fp3.eql(i, Fp3.ZERO);
        if (is0(x) && is0(y))
          return Point2.ZERO;
        return new Point2(x, y, Fp3.ONE);
      }
      get x() {
        return this.toAffine().x;
      }
      get y() {
        return this.toAffine().y;
      }
      /**
       * Takes a bunch of Projective Points but executes only one
       * inversion on all of them. Inversion is very slow operation,
       * so this improves performance massively.
       * Optimization: converts a list of projective points to a list of identical points with Z=1.
       */
      static normalizeZ(points) {
        const toInv = Fp3.invertBatch(points.map((p) => p.pz));
        return points.map((p, i) => p.toAffine(toInv[i])).map(Point2.fromAffine);
      }
      /**
       * Converts hash string or Uint8Array to Point.
       * @param hex short/long ECDSA hex
       */
      static fromHex(hex2) {
        const P = Point2.fromAffine(fromBytes(ensureBytes("pointHex", hex2)));
        P.assertValidity();
        return P;
      }
      // Multiplies generator point by privateKey.
      static fromPrivateKey(privateKey) {
        return Point2.BASE.multiply(normPrivateKeyToScalar(privateKey));
      }
      // "Private method", don't use it directly
      _setWindowSize(windowSize) {
        wnaf.setWindowSize(this, windowSize);
      }
      // A point on curve is valid if it conforms to equation.
      assertValidity() {
        assertValidMemo(this);
      }
      hasEvenY() {
        const { y } = this.toAffine();
        if (Fp3.isOdd)
          return !Fp3.isOdd(y);
        throw new Error("Field doesn't support isOdd");
      }
      /**
       * Compare one point to another.
       */
      equals(other) {
        assertPrjPoint(other);
        const { px: X1, py: Y1, pz: Z1 } = this;
        const { px: X2, py: Y2, pz: Z2 } = other;
        const U1 = Fp3.eql(Fp3.mul(X1, Z2), Fp3.mul(X2, Z1));
        const U2 = Fp3.eql(Fp3.mul(Y1, Z2), Fp3.mul(Y2, Z1));
        return U1 && U2;
      }
      /**
       * Flips point to one corresponding to (x, -y) in Affine coordinates.
       */
      negate() {
        return new Point2(this.px, Fp3.neg(this.py), this.pz);
      }
      // Renes-Costello-Batina exception-free doubling formula.
      // There is 30% faster Jacobian formula, but it is not complete.
      // https://eprint.iacr.org/2015/1060, algorithm 3
      // Cost: 8M + 3S + 3*a + 2*b3 + 15add.
      double() {
        const { a, b } = CURVE;
        const b3 = Fp3.mul(b, _3n3);
        const { px: X1, py: Y1, pz: Z1 } = this;
        let X3 = Fp3.ZERO, Y3 = Fp3.ZERO, Z3 = Fp3.ZERO;
        let t0 = Fp3.mul(X1, X1);
        let t1 = Fp3.mul(Y1, Y1);
        let t2 = Fp3.mul(Z1, Z1);
        let t3 = Fp3.mul(X1, Y1);
        t3 = Fp3.add(t3, t3);
        Z3 = Fp3.mul(X1, Z1);
        Z3 = Fp3.add(Z3, Z3);
        X3 = Fp3.mul(a, Z3);
        Y3 = Fp3.mul(b3, t2);
        Y3 = Fp3.add(X3, Y3);
        X3 = Fp3.sub(t1, Y3);
        Y3 = Fp3.add(t1, Y3);
        Y3 = Fp3.mul(X3, Y3);
        X3 = Fp3.mul(t3, X3);
        Z3 = Fp3.mul(b3, Z3);
        t2 = Fp3.mul(a, t2);
        t3 = Fp3.sub(t0, t2);
        t3 = Fp3.mul(a, t3);
        t3 = Fp3.add(t3, Z3);
        Z3 = Fp3.add(t0, t0);
        t0 = Fp3.add(Z3, t0);
        t0 = Fp3.add(t0, t2);
        t0 = Fp3.mul(t0, t3);
        Y3 = Fp3.add(Y3, t0);
        t2 = Fp3.mul(Y1, Z1);
        t2 = Fp3.add(t2, t2);
        t0 = Fp3.mul(t2, t3);
        X3 = Fp3.sub(X3, t0);
        Z3 = Fp3.mul(t2, t1);
        Z3 = Fp3.add(Z3, Z3);
        Z3 = Fp3.add(Z3, Z3);
        return new Point2(X3, Y3, Z3);
      }
      // Renes-Costello-Batina exception-free addition formula.
      // There is 30% faster Jacobian formula, but it is not complete.
      // https://eprint.iacr.org/2015/1060, algorithm 1
      // Cost: 12M + 0S + 3*a + 3*b3 + 23add.
      add(other) {
        assertPrjPoint(other);
        const { px: X1, py: Y1, pz: Z1 } = this;
        const { px: X2, py: Y2, pz: Z2 } = other;
        let X3 = Fp3.ZERO, Y3 = Fp3.ZERO, Z3 = Fp3.ZERO;
        const a = CURVE.a;
        const b3 = Fp3.mul(CURVE.b, _3n3);
        let t0 = Fp3.mul(X1, X2);
        let t1 = Fp3.mul(Y1, Y2);
        let t2 = Fp3.mul(Z1, Z2);
        let t3 = Fp3.add(X1, Y1);
        let t4 = Fp3.add(X2, Y2);
        t3 = Fp3.mul(t3, t4);
        t4 = Fp3.add(t0, t1);
        t3 = Fp3.sub(t3, t4);
        t4 = Fp3.add(X1, Z1);
        let t5 = Fp3.add(X2, Z2);
        t4 = Fp3.mul(t4, t5);
        t5 = Fp3.add(t0, t2);
        t4 = Fp3.sub(t4, t5);
        t5 = Fp3.add(Y1, Z1);
        X3 = Fp3.add(Y2, Z2);
        t5 = Fp3.mul(t5, X3);
        X3 = Fp3.add(t1, t2);
        t5 = Fp3.sub(t5, X3);
        Z3 = Fp3.mul(a, t4);
        X3 = Fp3.mul(b3, t2);
        Z3 = Fp3.add(X3, Z3);
        X3 = Fp3.sub(t1, Z3);
        Z3 = Fp3.add(t1, Z3);
        Y3 = Fp3.mul(X3, Z3);
        t1 = Fp3.add(t0, t0);
        t1 = Fp3.add(t1, t0);
        t2 = Fp3.mul(a, t2);
        t4 = Fp3.mul(b3, t4);
        t1 = Fp3.add(t1, t2);
        t2 = Fp3.sub(t0, t2);
        t2 = Fp3.mul(a, t2);
        t4 = Fp3.add(t4, t2);
        t0 = Fp3.mul(t1, t4);
        Y3 = Fp3.add(Y3, t0);
        t0 = Fp3.mul(t5, t4);
        X3 = Fp3.mul(t3, X3);
        X3 = Fp3.sub(X3, t0);
        t0 = Fp3.mul(t3, t1);
        Z3 = Fp3.mul(t5, Z3);
        Z3 = Fp3.add(Z3, t0);
        return new Point2(X3, Y3, Z3);
      }
      subtract(other) {
        return this.add(other.negate());
      }
      is0() {
        return this.equals(Point2.ZERO);
      }
      wNAF(n) {
        return wnaf.wNAFCached(this, n, Point2.normalizeZ);
      }
      /**
       * Non-constant-time multiplication. Uses double-and-add algorithm.
       * It's faster, but should only be used when you don't care about
       * an exposed private key e.g. sig verification, which works over *public* keys.
       */
      multiplyUnsafe(sc) {
        aInRange("scalar", sc, _0n7, CURVE.n);
        const I = Point2.ZERO;
        if (sc === _0n7)
          return I;
        if (sc === _1n7)
          return this;
        const { endo } = CURVE;
        if (!endo)
          return wnaf.unsafeLadder(this, sc);
        let { k1neg, k1, k2neg, k2 } = endo.splitScalar(sc);
        let k1p = I;
        let k2p = I;
        let d = this;
        while (k1 > _0n7 || k2 > _0n7) {
          if (k1 & _1n7)
            k1p = k1p.add(d);
          if (k2 & _1n7)
            k2p = k2p.add(d);
          d = d.double();
          k1 >>= _1n7;
          k2 >>= _1n7;
        }
        if (k1neg)
          k1p = k1p.negate();
        if (k2neg)
          k2p = k2p.negate();
        k2p = new Point2(Fp3.mul(k2p.px, endo.beta), k2p.py, k2p.pz);
        return k1p.add(k2p);
      }
      /**
       * Constant time multiplication.
       * Uses wNAF method. Windowed method may be 10% faster,
       * but takes 2x longer to generate and consumes 2x memory.
       * Uses precomputes when available.
       * Uses endomorphism for Koblitz curves.
       * @param scalar by which the point would be multiplied
       * @returns New point
       */
      multiply(scalar) {
        const { endo, n: N } = CURVE;
        aInRange("scalar", scalar, _1n7, N);
        let point, fake;
        if (endo) {
          const { k1neg, k1, k2neg, k2 } = endo.splitScalar(scalar);
          let { p: k1p, f: f1p } = this.wNAF(k1);
          let { p: k2p, f: f2p } = this.wNAF(k2);
          k1p = wnaf.constTimeNegate(k1neg, k1p);
          k2p = wnaf.constTimeNegate(k2neg, k2p);
          k2p = new Point2(Fp3.mul(k2p.px, endo.beta), k2p.py, k2p.pz);
          point = k1p.add(k2p);
          fake = f1p.add(f2p);
        } else {
          const { p, f } = this.wNAF(scalar);
          point = p;
          fake = f;
        }
        return Point2.normalizeZ([point, fake])[0];
      }
      /**
       * Efficiently calculate `aP + bQ`. Unsafe, can expose private key, if used incorrectly.
       * Not using Strauss-Shamir trick: precomputation tables are faster.
       * The trick could be useful if both P and Q are not G (not in our case).
       * @returns non-zero affine point
       */
      multiplyAndAddUnsafe(Q, a, b) {
        const G2 = Point2.BASE;
        const mul = (P, a2) => a2 === _0n7 || a2 === _1n7 || !P.equals(G2) ? P.multiplyUnsafe(a2) : P.multiply(a2);
        const sum = mul(this, a).add(mul(Q, b));
        return sum.is0() ? void 0 : sum;
      }
      // Converts Projective point to affine (x, y) coordinates.
      // Can accept precomputed Z^-1 - for example, from invertBatch.
      // (x, y, z) ∋ (x=x/z, y=y/z)
      toAffine(iz) {
        return toAffineMemo(this, iz);
      }
      isTorsionFree() {
        const { h: cofactor, isTorsionFree } = CURVE;
        if (cofactor === _1n7)
          return true;
        if (isTorsionFree)
          return isTorsionFree(Point2, this);
        throw new Error("isTorsionFree() has not been declared for the elliptic curve");
      }
      clearCofactor() {
        const { h: cofactor, clearCofactor } = CURVE;
        if (cofactor === _1n7)
          return this;
        if (clearCofactor)
          return clearCofactor(Point2, this);
        return this.multiplyUnsafe(CURVE.h);
      }
      toRawBytes(isCompressed = true) {
        abool("isCompressed", isCompressed);
        this.assertValidity();
        return toBytes2(Point2, this, isCompressed);
      }
      toHex(isCompressed = true) {
        abool("isCompressed", isCompressed);
        return bytesToHex(this.toRawBytes(isCompressed));
      }
    }
    Point2.BASE = new Point2(CURVE.Gx, CURVE.Gy, Fp3.ONE);
    Point2.ZERO = new Point2(Fp3.ZERO, Fp3.ONE, Fp3.ZERO);
    const _bits = CURVE.nBitLength;
    const wnaf = wNAF(Point2, CURVE.endo ? Math.ceil(_bits / 2) : _bits);
    return {
      CURVE,
      ProjectivePoint: Point2,
      normPrivateKeyToScalar,
      weierstrassEquation,
      isWithinCurveOrder
    };
  }
  function validateOpts2(curve) {
    const opts = validateBasic(curve);
    validateObject(opts, {
      hash: "hash",
      hmac: "function",
      randomBytes: "function"
    }, {
      bits2int: "function",
      bits2int_modN: "function",
      lowS: "boolean"
    });
    return Object.freeze({ lowS: true, ...opts });
  }
  function weierstrass(curveDef) {
    const CURVE = validateOpts2(curveDef);
    const { Fp: Fp3, n: CURVE_ORDER } = CURVE;
    const compressedLen = Fp3.BYTES + 1;
    const uncompressedLen = 2 * Fp3.BYTES + 1;
    function modN(a) {
      return mod(a, CURVE_ORDER);
    }
    function invN(a) {
      return invert(a, CURVE_ORDER);
    }
    const { ProjectivePoint: Point2, normPrivateKeyToScalar, weierstrassEquation, isWithinCurveOrder } = weierstrassPoints({
      ...CURVE,
      toBytes(_c, point, isCompressed) {
        const a = point.toAffine();
        const x = Fp3.toBytes(a.x);
        const cat = concatBytes2;
        abool("isCompressed", isCompressed);
        if (isCompressed) {
          return cat(Uint8Array.from([point.hasEvenY() ? 2 : 3]), x);
        } else {
          return cat(Uint8Array.from([4]), x, Fp3.toBytes(a.y));
        }
      },
      fromBytes(bytes2) {
        const len = bytes2.length;
        const head = bytes2[0];
        const tail = bytes2.subarray(1);
        if (len === compressedLen && (head === 2 || head === 3)) {
          const x = bytesToNumberBE(tail);
          if (!inRange(x, _1n7, Fp3.ORDER))
            throw new Error("Point is not on curve");
          const y2 = weierstrassEquation(x);
          let y;
          try {
            y = Fp3.sqrt(y2);
          } catch (sqrtError) {
            const suffix = sqrtError instanceof Error ? ": " + sqrtError.message : "";
            throw new Error("Point is not on curve" + suffix);
          }
          const isYOdd = (y & _1n7) === _1n7;
          const isHeadOdd = (head & 1) === 1;
          if (isHeadOdd !== isYOdd)
            y = Fp3.neg(y);
          return { x, y };
        } else if (len === uncompressedLen && head === 4) {
          const x = Fp3.fromBytes(tail.subarray(0, Fp3.BYTES));
          const y = Fp3.fromBytes(tail.subarray(Fp3.BYTES, 2 * Fp3.BYTES));
          return { x, y };
        } else {
          throw new Error(`Point of length ${len} was invalid. Expected ${compressedLen} compressed bytes or ${uncompressedLen} uncompressed bytes`);
        }
      }
    });
    const numToNByteStr = (num2) => bytesToHex(numberToBytesBE(num2, CURVE.nByteLength));
    function isBiggerThanHalfOrder(number2) {
      const HALF = CURVE_ORDER >> _1n7;
      return number2 > HALF;
    }
    function normalizeS(s) {
      return isBiggerThanHalfOrder(s) ? modN(-s) : s;
    }
    const slcNum = (b, from, to) => bytesToNumberBE(b.slice(from, to));
    class Signature {
      constructor(r, s, recovery) {
        this.r = r;
        this.s = s;
        this.recovery = recovery;
        this.assertValidity();
      }
      // pair (bytes of r, bytes of s)
      static fromCompact(hex2) {
        const l = CURVE.nByteLength;
        hex2 = ensureBytes("compactSignature", hex2, l * 2);
        return new Signature(slcNum(hex2, 0, l), slcNum(hex2, l, 2 * l));
      }
      // DER encoded ECDSA signature
      // https://bitcoin.stackexchange.com/questions/57644/what-are-the-parts-of-a-bitcoin-transaction-input-script
      static fromDER(hex2) {
        const { r, s } = DER.toSig(ensureBytes("DER", hex2));
        return new Signature(r, s);
      }
      assertValidity() {
        aInRange("r", this.r, _1n7, CURVE_ORDER);
        aInRange("s", this.s, _1n7, CURVE_ORDER);
      }
      addRecoveryBit(recovery) {
        return new Signature(this.r, this.s, recovery);
      }
      recoverPublicKey(msgHash) {
        const { r, s, recovery: rec } = this;
        const h = bits2int_modN(ensureBytes("msgHash", msgHash));
        if (rec == null || ![0, 1, 2, 3].includes(rec))
          throw new Error("recovery id invalid");
        const radj = rec === 2 || rec === 3 ? r + CURVE.n : r;
        if (radj >= Fp3.ORDER)
          throw new Error("recovery id 2 or 3 invalid");
        const prefix = (rec & 1) === 0 ? "02" : "03";
        const R = Point2.fromHex(prefix + numToNByteStr(radj));
        const ir = invN(radj);
        const u1 = modN(-h * ir);
        const u2 = modN(s * ir);
        const Q = Point2.BASE.multiplyAndAddUnsafe(R, u1, u2);
        if (!Q)
          throw new Error("point at infinify");
        Q.assertValidity();
        return Q;
      }
      // Signatures should be low-s, to prevent malleability.
      hasHighS() {
        return isBiggerThanHalfOrder(this.s);
      }
      normalizeS() {
        return this.hasHighS() ? new Signature(this.r, modN(-this.s), this.recovery) : this;
      }
      // DER-encoded
      toDERRawBytes() {
        return hexToBytes(this.toDERHex());
      }
      toDERHex() {
        return DER.hexFromSig({ r: this.r, s: this.s });
      }
      // padded bytes of r, then padded bytes of s
      toCompactRawBytes() {
        return hexToBytes(this.toCompactHex());
      }
      toCompactHex() {
        return numToNByteStr(this.r) + numToNByteStr(this.s);
      }
    }
    const utils = {
      isValidPrivateKey(privateKey) {
        try {
          normPrivateKeyToScalar(privateKey);
          return true;
        } catch (error) {
          return false;
        }
      },
      normPrivateKeyToScalar,
      /**
       * Produces cryptographically secure private key from random of size
       * (groupLen + ceil(groupLen / 2)) with modulo bias being negligible.
       */
      randomPrivateKey: () => {
        const length = getMinHashLength(CURVE.n);
        return mapHashToField(CURVE.randomBytes(length), CURVE.n);
      },
      /**
       * Creates precompute table for an arbitrary EC point. Makes point "cached".
       * Allows to massively speed-up `point.multiply(scalar)`.
       * @returns cached point
       * @example
       * const fast = utils.precompute(8, ProjectivePoint.fromHex(someonesPubKey));
       * fast.multiply(privKey); // much faster ECDH now
       */
      precompute(windowSize = 8, point = Point2.BASE) {
        point._setWindowSize(windowSize);
        point.multiply(BigInt(3));
        return point;
      }
    };
    function getPublicKey(privateKey, isCompressed = true) {
      return Point2.fromPrivateKey(privateKey).toRawBytes(isCompressed);
    }
    function isProbPub(item) {
      const arr = isBytes3(item);
      const str = typeof item === "string";
      const len = (arr || str) && item.length;
      if (arr)
        return len === compressedLen || len === uncompressedLen;
      if (str)
        return len === 2 * compressedLen || len === 2 * uncompressedLen;
      if (item instanceof Point2)
        return true;
      return false;
    }
    function getSharedSecret(privateA, publicB, isCompressed = true) {
      if (isProbPub(privateA))
        throw new Error("first arg must be private key");
      if (!isProbPub(publicB))
        throw new Error("second arg must be public key");
      const b = Point2.fromHex(publicB);
      return b.multiply(normPrivateKeyToScalar(privateA)).toRawBytes(isCompressed);
    }
    const bits2int = CURVE.bits2int || function(bytes2) {
      const num2 = bytesToNumberBE(bytes2);
      const delta = bytes2.length * 8 - CURVE.nBitLength;
      return delta > 0 ? num2 >> BigInt(delta) : num2;
    };
    const bits2int_modN = CURVE.bits2int_modN || function(bytes2) {
      return modN(bits2int(bytes2));
    };
    const ORDER_MASK = bitMask(CURVE.nBitLength);
    function int2octets(num2) {
      aInRange(`num < 2^${CURVE.nBitLength}`, num2, _0n7, ORDER_MASK);
      return numberToBytesBE(num2, CURVE.nByteLength);
    }
    function prepSig(msgHash, privateKey, opts = defaultSigOpts) {
      if (["recovered", "canonical"].some((k) => k in opts))
        throw new Error("sign() legacy options not supported");
      const { hash: hash2, randomBytes: randomBytes2 } = CURVE;
      let { lowS, prehash, extraEntropy: ent } = opts;
      if (lowS == null)
        lowS = true;
      msgHash = ensureBytes("msgHash", msgHash);
      validateSigVerOpts(opts);
      if (prehash)
        msgHash = ensureBytes("prehashed msgHash", hash2(msgHash));
      const h1int = bits2int_modN(msgHash);
      const d = normPrivateKeyToScalar(privateKey);
      const seedArgs = [int2octets(d), int2octets(h1int)];
      if (ent != null && ent !== false) {
        const e = ent === true ? randomBytes2(Fp3.BYTES) : ent;
        seedArgs.push(ensureBytes("extraEntropy", e));
      }
      const seed = concatBytes2(...seedArgs);
      const m = h1int;
      function k2sig(kBytes) {
        const k = bits2int(kBytes);
        if (!isWithinCurveOrder(k))
          return;
        const ik = invN(k);
        const q2 = Point2.BASE.multiply(k).toAffine();
        const r = modN(q2.x);
        if (r === _0n7)
          return;
        const s = modN(ik * modN(m + r * d));
        if (s === _0n7)
          return;
        let recovery = (q2.x === r ? 0 : 2) | Number(q2.y & _1n7);
        let normS = s;
        if (lowS && isBiggerThanHalfOrder(s)) {
          normS = normalizeS(s);
          recovery ^= 1;
        }
        return new Signature(r, normS, recovery);
      }
      return { seed, k2sig };
    }
    const defaultSigOpts = { lowS: CURVE.lowS, prehash: false };
    const defaultVerOpts = { lowS: CURVE.lowS, prehash: false };
    function sign(msgHash, privKey, opts = defaultSigOpts) {
      const { seed, k2sig } = prepSig(msgHash, privKey, opts);
      const C = CURVE;
      const drbg = createHmacDrbg(C.hash.outputLen, C.nByteLength, C.hmac);
      return drbg(seed, k2sig);
    }
    Point2.BASE._setWindowSize(8);
    function verify(signature, msgHash, publicKey, opts = defaultVerOpts) {
      const sg = signature;
      msgHash = ensureBytes("msgHash", msgHash);
      publicKey = ensureBytes("publicKey", publicKey);
      if ("strict" in opts)
        throw new Error("options.strict was renamed to lowS");
      validateSigVerOpts(opts);
      const { lowS, prehash } = opts;
      let _sig = void 0;
      let P;
      try {
        if (typeof sg === "string" || isBytes3(sg)) {
          try {
            _sig = Signature.fromDER(sg);
          } catch (derError) {
            if (!(derError instanceof DER.Err))
              throw derError;
            _sig = Signature.fromCompact(sg);
          }
        } else if (typeof sg === "object" && typeof sg.r === "bigint" && typeof sg.s === "bigint") {
          const { r: r2, s: s2 } = sg;
          _sig = new Signature(r2, s2);
        } else {
          throw new Error("PARSE");
        }
        P = Point2.fromHex(publicKey);
      } catch (error) {
        if (error.message === "PARSE")
          throw new Error(`signature must be Signature instance, Uint8Array or hex string`);
        return false;
      }
      if (lowS && _sig.hasHighS())
        return false;
      if (prehash)
        msgHash = CURVE.hash(msgHash);
      const { r, s } = _sig;
      const h = bits2int_modN(msgHash);
      const is = invN(s);
      const u1 = modN(h * is);
      const u2 = modN(r * is);
      const R = Point2.BASE.multiplyAndAddUnsafe(P, u1, u2)?.toAffine();
      if (!R)
        return false;
      const v = modN(R.x);
      return v === r;
    }
    return {
      CURVE,
      getPublicKey,
      getSharedSecret,
      sign,
      verify,
      ProjectivePoint: Point2,
      Signature,
      utils
    };
  }

  // node_modules/@noble/curves/esm/_shortw_utils.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  function getHash(hash2) {
    return {
      hash: hash2,
      hmac: (key, ...msgs) => hmac(hash2, key, concatBytes(...msgs)),
      randomBytes
    };
  }
  function createCurve(curveDef, defHash) {
    const create = (hash2) => weierstrass({ ...curveDef, ...getHash(hash2) });
    return Object.freeze({ ...create(defHash), create });
  }

  // node_modules/@noble/curves/esm/secp256k1.js
  /*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
  var secp256k1P = BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f");
  var secp256k1N = BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141");
  var _1n8 = BigInt(1);
  var _2n7 = BigInt(2);
  var divNearest = (a, b) => (a + b / _2n7) / b;
  function sqrtMod(y) {
    const P = secp256k1P;
    const _3n4 = BigInt(3), _6n = BigInt(6), _11n = BigInt(11), _22n = BigInt(22);
    const _23n = BigInt(23), _44n = BigInt(44), _88n = BigInt(88);
    const b2 = y * y * y % P;
    const b3 = b2 * b2 * y % P;
    const b6 = pow2(b3, _3n4, P) * b3 % P;
    const b9 = pow2(b6, _3n4, P) * b3 % P;
    const b11 = pow2(b9, _2n7, P) * b2 % P;
    const b22 = pow2(b11, _11n, P) * b11 % P;
    const b44 = pow2(b22, _22n, P) * b22 % P;
    const b88 = pow2(b44, _44n, P) * b44 % P;
    const b176 = pow2(b88, _88n, P) * b88 % P;
    const b220 = pow2(b176, _44n, P) * b44 % P;
    const b223 = pow2(b220, _3n4, P) * b3 % P;
    const t1 = pow2(b223, _23n, P) * b22 % P;
    const t2 = pow2(t1, _6n, P) * b2 % P;
    const root = pow2(t2, _2n7, P);
    if (!Fp2.eql(Fp2.sqr(root), y))
      throw new Error("Cannot find square root");
    return root;
  }
  var Fp2 = Field(secp256k1P, void 0, void 0, { sqrt: sqrtMod });
  var secp256k1 = createCurve({
    a: BigInt(0),
    // equation params: a, b
    b: BigInt(7),
    // Seem to be rigid: bitcointalk.org/index.php?topic=289795.msg3183975#msg3183975
    Fp: Fp2,
    // Field's prime: 2n**256n - 2n**32n - 2n**9n - 2n**8n - 2n**7n - 2n**6n - 2n**4n - 1n
    n: secp256k1N,
    // Curve order, total count of valid points in the field
    // Base point (x, y) aka generator point
    Gx: BigInt("55066263022277343669578718895168534326250603453777594175500187360389116729240"),
    Gy: BigInt("32670510020758816978083085130507043184471273380659243275938904335757337482424"),
    h: BigInt(1),
    // Cofactor
    lowS: true,
    // Allow only low-S signatures by default in sign() and verify()
    /**
     * secp256k1 belongs to Koblitz curves: it has efficiently computable endomorphism.
     * Endomorphism uses 2x less RAM, speeds up precomputation by 2x and ECDH / key recovery by 20%.
     * For precomputed wNAF it trades off 1/2 init time & 1/3 ram for 20% perf hit.
     * Explanation: https://gist.github.com/paulmillr/eb670806793e84df628a7c434a873066
     */
    endo: {
      beta: BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"),
      splitScalar: (k) => {
        const n = secp256k1N;
        const a1 = BigInt("0x3086d221a7d46bcde86c90e49284eb15");
        const b1 = -_1n8 * BigInt("0xe4437ed6010e88286f547fa90abfe4c3");
        const a2 = BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8");
        const b2 = a1;
        const POW_2_128 = BigInt("0x100000000000000000000000000000000");
        const c1 = divNearest(b2 * k, n);
        const c2 = divNearest(-b1 * k, n);
        let k1 = mod(k - c1 * a1 - c2 * a2, n);
        let k2 = mod(-c1 * b1 - c2 * b2, n);
        const k1neg = k1 > POW_2_128;
        const k2neg = k2 > POW_2_128;
        if (k1neg)
          k1 = n - k1;
        if (k2neg)
          k2 = n - k2;
        if (k1 > POW_2_128 || k2 > POW_2_128) {
          throw new Error("splitScalar: Endomorphism failed, k=" + k);
        }
        return { k1neg, k1, k2neg, k2 };
      }
    }
  }, sha256);
  var _0n8 = BigInt(0);
  var Point = secp256k1.ProjectivePoint;

  // src/validate.mjs
  var b58check = createBase58check(sha256);
  var enc = new TextEncoder();
  var hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  var tryOr = (f, d = null) => {
    try {
      return f();
    } catch {
      return d;
    }
  };
  var FAMILY = {
    btc: { b58: { 0: "P2PKH", 5: "P2SH" }, hrp: "bc" },
    ltc: { b58: { 48: "P2PKH", 50: "P2SH", 5: "P2SH (legacy)" }, hrp: "ltc" },
    doge: { b58: { 30: "P2PKH", 22: "P2SH" }, hrp: null }
  };
  function segwit(addr, hrp) {
    const lower = addr.toLowerCase();
    if (addr !== lower && addr !== addr.toUpperCase()) return null;
    if (!lower.startsWith(hrp + "1")) return null;
    const v0 = tryOr(() => bech32.decode(lower)), v1 = v0 ? null : tryOr(() => bech32m.decode(lower));
    const d = v0 || v1;
    if (!d || d.prefix !== hrp || !d.words.length) return null;
    const ver = d.words[0], prog = tryOr(() => bech32.fromWords(d.words.slice(1)));
    if (!prog || ver > 16 || prog.length < 2 || prog.length > 40) return null;
    if (ver === 0 && !v0) return null;
    if (ver !== 0 && !v1) return null;
    if (ver === 0 && prog.length !== 20 && prog.length !== 32) return null;
    if (ver === 1 && prog.length !== 32) return null;
    return { value: lower, type: ver === 0 ? prog.length === 20 ? "P2WPKH" : "P2WSH" : ver === 1 ? "Taproot" : "SegWit v" + ver };
  }
  function bitcoinish(kind, s) {
    const f = FAMILY[kind];
    if (f.hrp) {
      const w = segwit(s, f.hrp);
      if (w) return w;
    }
    if (!/^[1-9A-HJ-NP-Za-km-z]{25,35}$/.test(s)) return null;
    const raw = tryOr(() => b58check.decode(s));
    if (!raw || raw.length !== 21 || !(raw[0] in f.b58)) return null;
    return { value: s, type: f.b58[raw[0]] };
  }
  var CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
  function cashPolymod(values) {
    let c = 1n;
    const G2 = [0x98f2bc8e61n, 0x79b76d99e2n, 0xf33e5fb3c4n, 0xae2eabe2a8n, 0x1e4f43e470n];
    for (const d of values) {
      const c0 = c >> 35n;
      c = (c & 0x07ffffffffn) << 5n ^ BigInt(d);
      for (let i = 0; i < 5; i++) if (c0 >> BigInt(i) & 1n) c ^= G2[i];
    }
    return c ^ 1n;
  }
  function bch(s) {
    let t = s.toLowerCase();
    if (s !== t && s !== s.toUpperCase()) return null;
    if (!t.startsWith("bitcoincash:")) t = "bitcoincash:" + t;
    const body = t.slice(12);
    if (!/^[qp][qpzry9x8gf2tvdw0s3jn54khce6mua7l]{41}$/.test(body)) return null;
    const words = Array.from(body, (ch) => CHARSET.indexOf(ch));
    const prefix = Array.from("bitcoincash", (ch) => ch.charCodeAt(0) & 31);
    if (cashPolymod([...prefix, 0, ...words]) !== 0n) return null;
    const payload = tryOr(() => bech32.fromWords(words.slice(0, -8)));
    if (!payload || payload.length !== 21 || (payload[0] & 7) !== 0 || payload[0] >> 3 > 1) return null;
    return { value: t, type: payload[0] >> 3 ? "P2SH" : "P2PKH" };
  }
  function eip55(addr) {
    const lower = addr.slice(2).toLowerCase(), h = hex(keccak_256(enc.encode(lower)));
    let out = "0x";
    for (let i = 0; i < 40; i++) out += parseInt(h[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
    return out;
  }
  function evm(s) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(s)) return null;
    const body = s.slice(2), sum = eip55(s);
    if (body !== body.toLowerCase() && body !== body.toUpperCase() && s !== sum) return null;
    if (/^0x0{40}$/i.test(s)) return null;
    return { value: sum, type: "Account" };
  }
  var SOL_NOT_WALLET = /* @__PURE__ */ new Set([
    "11111111111111111111111111111111",
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
    "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
    "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
    "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo",
    "ComputeBudget111111111111111111111111111111",
    "Stake11111111111111111111111111111111111111",
    "Vote111111111111111111111111111111111111111",
    "Config1111111111111111111111111111111111111",
    "BPFLoader2111111111111111111111111111111111",
    "BPFLoaderUpgradeab1e11111111111111111111111",
    "SysvarRent111111111111111111111111111111111",
    "SysvarC1ock11111111111111111111111111111111",
    "Sysvar1nstructions1111111111111111111111111",
    "SysvarRecentB1ockHashes11111111111111111111",
    "SysvarStakeHistory1111111111111111111111111",
    "SysvarEpochSchedu1e111111111111111111111111",
    "SysvarS1otHashes111111111111111111111111111",
    "SysvarFees111111111111111111111111111111111",
    ...ASSETS.filter((a) => a.chain === "sol" && a.mint).map((a) => a.mint)
  ]);
  function solanaKey(s) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return null;
    const raw = tryOr(() => base58.decode(s));
    if (!raw || raw.length !== 32) return null;
    return raw;
  }
  function sol(s) {
    const raw = solanaKey(s);
    if (!raw) return null;
    if (SOL_NOT_WALLET.has(s)) return { error: "notwallet" };
    const pt = tryOr(() => ed25519.ExtendedPoint.fromHex(raw), null);
    if (!pt) return { error: "offcurve" };
    if (pt.isSmallOrder()) return { error: "notwallet" };
    return { value: s, type: "Solana" };
  }
  function ada(s) {
    const t = s.toLowerCase();
    if (s !== t || !t.startsWith("addr1") || t.length > 120) return null;
    const d = tryOr(() => bech32.decode(t, 120));
    if (!d || d.prefix !== "addr") return null;
    const raw = tryOr(() => bech32.fromWords(d.words));
    if (!raw) return null;
    const type = raw[0] >> 4, net = raw[0] & 15;
    if (net !== 1 || type > 7) return null;
    const want = type < 4 ? 57 : type < 6 ? null : 29;
    if (want && raw.length !== want) return null;
    if (!want && (raw.length < 30 || raw.length > 40)) return null;
    return { value: t, type: type < 4 ? "Base" : type < 6 ? "Pointer" : "Enterprise" };
  }
  function xrp(s) {
    if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(s)) return null;
    const raw = tryOr(() => base58xrp.decode(s));
    if (!raw || raw.length !== 25 || raw[0] !== 0) return null;
    const sum = sha256(sha256(raw.slice(0, 21)));
    for (let i = 0; i < 4; i++) if (sum[i] !== raw[21 + i]) return null;
    return { value: s, type: "Account" };
  }
  function xrpTag(t) {
    if (t === "" || t == null) return "";
    const s = String(t).trim();
    if (!/^\d{1,10}$/.test(s) || Number(s) > 4294967295) return null;
    return String(Number(s));
  }
  var XMR = { 18: ["Standard", 69], 42: ["Subaddress", 69], 19: ["Integrated", 77] };
  function xmr(s) {
    if (!/^[48][1-9A-HJ-NP-Za-km-z]{94}$/.test(s) && !/^4[1-9A-HJ-NP-Za-km-z]{105}$/.test(s)) return null;
    const raw = tryOr(() => base58xmr.decode(s));
    if (!raw) return null;
    const k = XMR[raw[0]];
    if (!k || raw.length !== k[1]) return null;
    const sum = keccak_256(raw.slice(0, -4));
    for (let i = 0; i < 4; i++) if (sum[i] !== raw[raw.length - 4 + i]) return null;
    return { value: s, type: k[0] };
  }
  function zecT(s) {
    if (!/^t[13][1-9A-HJ-NP-Za-km-z]{33}$/.test(s)) return null;
    const raw = tryOr(() => b58check.decode(s));
    if (!raw || raw.length !== 22 || raw[0] !== 28 || raw[1] !== 184 && raw[1] !== 189) return null;
    return { value: s, type: raw[1] === 184 ? "Transparent P2PKH" : "Transparent P2SH" };
  }
  function personal(tag, i, j) {
    const p = new Uint8Array(16);
    p.set(enc.encode(tag));
    p[13] = i;
    p[14] = j & 255;
    p[15] = j >> 8;
    return p;
  }
  function H(i, u, len) {
    return blake2b(u, { dkLen: len, personalization: personal("UA_F4Jumble_H", i, 0) });
  }
  function G(i, u, len) {
    const out = new Uint8Array(len);
    for (let j = 0; j * 64 < len; j++) out.set(blake2b(u, { dkLen: 64, personalization: personal("UA_F4Jumble_G", i, j) }).slice(0, Math.min(64, len - j * 64)), j * 64);
    return out;
  }
  var xor = (a, b) => a.map((x, i) => x ^ b[i]);
  function f4jumble(m, inverse = false) {
    const lL = Math.min(64, Math.floor(m.length / 2)), lR = m.length - lL;
    if (!inverse) {
      const a2 = m.slice(0, lL), b2 = m.slice(lL);
      const x2 = xor(b2, G(0, a2, lR)), y2 = xor(a2, H(0, x2, lL)), d2 = xor(x2, G(1, y2, lR)), c2 = xor(y2, H(1, d2, lL));
      return Uint8Array.from([...c2, ...d2]);
    }
    const c = m.slice(0, lL), d = m.slice(lL);
    const y = xor(c, H(1, d, lL)), x = xor(d, G(1, y, lR)), a = xor(y, H(0, x, lL)), b = xor(x, G(0, a, lR));
    return Uint8Array.from([...a, ...b]);
  }
  function compact(raw, at) {
    const f = raw[at];
    if (f < 253) return [f, at + 1];
    if (f === 253 && at + 2 < raw.length) {
      const v = raw[at + 1] | raw[at + 2] << 8;
      return v >= 253 ? [v, at + 3] : null;
    }
    return null;
  }
  function zecShielded(s) {
    const t = s.toLowerCase();
    if (s !== t) return null;
    if (t.startsWith("zs1")) {
      const d2 = tryOr(() => bech32.decode(t, 90));
      if (!d2 || d2.prefix !== "zs") return null;
      const raw2 = tryOr(() => bech32.fromWords(d2.words));
      return raw2 && raw2.length === 43 ? { value: t, type: "Sapling" } : null;
    }
    if (!t.startsWith("u1") || t.length > 1e3) return null;
    const d = tryOr(() => bech32m.decode(t, 1e3));
    if (!d || d.prefix !== "u") return null;
    const jumbled = tryOr(() => bech32m.fromWords(d.words));
    if (!jumbled || jumbled.length < 48) return null;
    const raw = f4jumble(jumbled, true), pad = raw.slice(-16);
    if (pad[0] !== 117 || pad.slice(1).some((x) => x)) return null;
    const SIZE = { 0: 20, 1: 20, 2: 43, 3: 43 }, seen = [];
    for (let at = 0, end = raw.length - 16; at < end; ) {
      const tc = compact(raw, at);
      if (!tc) return null;
      const ln = compact(raw, tc[1]);
      if (!ln) return null;
      if (SIZE[tc[0]] !== void 0 && SIZE[tc[0]] !== ln[0]) return null;
      if (tc[0] >= 224 && tc[0] <= 252) return null;
      if (tc[0] > 252) return null;
      if (seen.length && tc[0] <= seen[seen.length - 1]) return null;
      seen.push(tc[0]);
      at = ln[1] + ln[0];
      if (at > end) return null;
    }
    if (seen.includes(0) && seen.includes(1)) return null;
    if (!seen.includes(2) && !seen.includes(3)) return null;
    const transparent = seen.includes(0) || seen.includes(1);
    return { value: t, type: seen.includes(3) ? "Unified (Orchard)" : "Unified (Sapling)", transparent };
  }
  var DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
  function lightningAddress(s) {
    const t = s.trim().toLowerCase().replace(/^lightning:/, "");
    const m = /^([a-z0-9._-]{1,64})@([^@]{4,253})$/.exec(t);
    return m && DOMAIN.test(m[2]) && !/\.onion$/.test(m[2]) ? { value: t, type: "Lightning address" } : null;
  }
  function wordsToBytesPadded(words) {
    let acc = 0, bits = 0;
    const out = [];
    for (const w of words) {
      acc = acc << 5 | w;
      bits += 5;
      while (bits >= 8) {
        bits -= 8;
        out.push(acc >> bits & 255);
      }
      acc &= (1 << bits) - 1;
    }
    if (bits) out.push(acc << 8 - bits & 255);
    return Uint8Array.from(out);
  }
  var MULT = { m: 100000000n, u: 100000n, n: 100n, p: null };
  function decodeBolt11(s, now = Date.now()) {
    const t = String(s || "").trim().toLowerCase().replace(/^lightning:/, "");
    if (t.length > 2e3 || !t.startsWith("ln")) return null;
    const d = tryOr(() => bech32.decode(t, 2e3));
    if (!d) return null;
    const m = /^ln(bc|tb|tbs|bcrt)(\d+[munp]?)?$/.exec(d.prefix);
    if (!m) return null;
    if (m[1] !== "bc") return { error: "network" };
    let msat = null;
    if (m[2]) {
      const n = /^(\d+)([munp]?)$/.exec(m[2]), v = BigInt(n[1]);
      if (n[1].length > 1 && n[1][0] === "0") return null;
      if (!n[2]) msat = v * 100000000000n;
      else if (n[2] === "p") {
        if (v % 10n) return null;
        msat = v / 10n;
      } else msat = v * MULT[n[2]];
    }
    const w = d.words;
    if (w.length < 7 + 104) return null;
    const data = w.slice(0, -104), sigBytes = tryOr(() => bech32.fromWords(w.slice(-104)));
    if (!sigBytes || sigBytes.length !== 65 || sigBytes[64] > 3) return null;
    let ts = 0;
    for (let i = 0; i < 7; i++) ts = ts * 32 + data[i];
    const out = { type: "BOLT11 invoice", msat, timestamp: ts, expiry: 3600, description: "", paymentHash: null, payee: null };
    for (let i = 7; i < data.length; ) {
      if (i + 3 > data.length) return null;
      const tag = data[i], len = data[i + 1] * 32 + data[i + 2], v = data.slice(i + 3, i + 3 + len);
      if (v.length !== len) return null;
      i += 3 + len;
      if (tag === 1 && len === 52 && !out.paymentHash) out.paymentHash = hex(bech32.fromWords(v));
      else if (tag === 13 && !out.description) out.description = tryOr(() => new TextDecoder("utf-8", { fatal: true }).decode(bech32.fromWords(v)), "").slice(0, 640);
      else if (tag === 6) {
        let x = 0;
        for (const q2 of v) x = x * 32 + q2;
        if (x <= 1e10) out.expiry = x;
      } else if (tag === 19 && len === 53) out.payee = hex(bech32.fromWords(v));
    }
    if (!out.paymentHash) return null;
    const hash2 = sha256(Uint8Array.from([...enc.encode(d.prefix), ...wordsToBytesPadded(data)]));
    const pub = tryOr(() => secp256k1.Signature.fromCompact(sigBytes.slice(0, 64)).addRecoveryBit(sigBytes[64]).recoverPublicKey(hash2).toRawBytes(true));
    if (!pub) return null;
    if (out.payee && out.payee !== hex(pub)) return null;
    out.payee = hex(pub);
    out.expiresAt = (ts + out.expiry) * 1e3;
    out.expired = now >= out.expiresAt;
    out.value = t;
    return out;
  }
  function lightning(s) {
    const a = lightningAddress(s);
    if (a) return a;
    return decodeBolt11(s);
  }
  var CHECK = {
    btc: (s) => bitcoinish("btc", s),
    ltc: (s) => bitcoinish("ltc", s),
    doge: (s) => bitcoinish("doge", s),
    bch,
    evm,
    sol,
    ada,
    xrp,
    xmr,
    "zec-shielded": zecShielded,
    "zec-transparent": zecT,
    lightning
  };
  function checkAddress(kind, input) {
    if (typeof input !== "string") return null;
    const s = input.trim().replace(/[​-‍﻿]/g, "");
    if (!s || s.length > 2e3 || /\s/.test(s)) return null;
    const f = CHECK[kind];
    if (!f) return null;
    return tryOr(() => f(s));
  }
  function guessKinds(input) {
    return Object.keys(CHECK).filter((k) => {
      const r = checkAddress(k, input);
      return r && !r.error;
    });
  }

  // src/amount.mjs
  var DEC = /^(0|[1-9]\d{0,29})(?:\.(\d{1,30}))?$/;
  function toAtomic(text2, decimals) {
    const s = String(text2 == null ? "" : text2).trim();
    const m = DEC.exec(s);
    if (!m || !Number.isInteger(decimals) || decimals < 0 || decimals > 30) return null;
    const frac = m[2] || "";
    if (frac.length > decimals) return null;
    return BigInt(m[1]) * 10n ** BigInt(decimals) + BigInt((frac + "0".repeat(decimals)).slice(0, decimals) || "0");
  }
  function fromAtomic(atomic, decimals) {
    let v = BigInt(atomic);
    if (v < 0n) throw RangeError("negative");
    const base = 10n ** BigInt(decimals), whole = v / base, frac = (v % base).toString().padStart(decimals, "0").replace(/0+$/, "");
    return whole.toString() + (frac ? "." + frac : "");
  }
  function priceFraction(price) {
    const m = typeof price === "string" ? /^(0|[1-9]\d{0,15})(?:\.(\d{1,30}))?$/.exec(price) : null;
    if (!m) return null;
    const frac = m[2] || "", num2 = BigInt(m[1] + frac), den = 10n ** BigInt(frac.length);
    return num2 > 0n ? { num: num2, den } : null;
  }
  function fiatToAtomic(fiatText, price, decimals) {
    const fiatCents = toAtomic(fiatText, 2), p = priceFraction(price);
    if (fiatCents === null || !p || fiatCents <= 0n) return null;
    const n = fiatCents * 10n ** BigInt(decimals) * p.den, d = 100n * p.num;
    return (2n * n + d) / (2n * d);
  }
  function atomicToFiat(atomic, price, decimals) {
    const p = priceFraction(price);
    if (!p) return null;
    const n = BigInt(atomic) * p.num * 100n, d = 10n ** BigInt(decimals) * p.den;
    return fromAtomic((2n * n + d) / (2n * d), 2);
  }
  function shortDecimal(text2, sig = 6) {
    const m = DEC.exec(text2);
    if (!m) return text2;
    if (!m[2]) return m[1];
    if (m[1] !== "0") {
      const f = m[2].slice(0, Math.max(2, sig - m[1].length)).replace(/0+$/, "");
      return f ? m[1] + "." + f : m[1];
    }
    const lead = /^0*/.exec(m[2])[0].length;
    const cut = m[2].slice(0, lead + sig).replace(/0+$/, "");
    return cut ? "0." + cut : "0";
  }
  var SUB = "₀₁₂₃₄₅₆₇₈₉";
  function roundDigits(digits, n) {
    if (!n || digits.length <= n) return { d: digits.replace(/0+$/, ""), carry: false };
    const v = (BigInt(digits.slice(0, n + 1)) + 5n) / 10n, s = v.toString();
    return s.length > n ? { d: s.slice(0, n).replace(/0+$/, ""), carry: true } : { d: s.padStart(n, "0").replace(/0+$/, ""), carry: false };
  }
  function separators(lang) {
    try {
      const parts = new Intl.NumberFormat(lang).formatToParts(1234.5);
      return { group: (parts.find((p) => p.type === "group") || {}).value || ",", dec: (parts.find((p) => p.type === "decimal") || {}).value || "." };
    } catch {
      return { group: ",", dec: "." };
    }
  }
  function formatDecimal(text2, { sig = null, lang = "en", minZeros = 4 } = {}) {
    const m = DEC.exec(String(text2));
    if (!m) return String(text2);
    const { group, dec } = separators(lang);
    let int = m[1], frac = m[2] || "";
    if (int === "0" && frac) {
      const z = frac.length - frac.replace(/^0+/, "").length;
      if (z >= minZeros && z < frac.length) {
        let { d, carry } = roundDigits(frac.slice(z), sig);
        let zeros = z;
        if (carry) {
          zeros -= 1;
          d = "1";
        }
        if (zeros >= minZeros) return "0" + dec + "0" + String(zeros).split("").map((c) => SUB[c]).join("") + (d || "0");
        frac = "0".repeat(zeros) + d;
      } else if (sig) {
        const lead = "0".repeat(z), r = roundDigits(frac.slice(z), sig);
        frac = r.carry ? z ? "0".repeat(z - 1) + "1" : "" : lead + r.d;
        if (r.carry && !z) int = "1";
      }
    } else if (sig && frac) {
      const room = Math.max(2, sig - int.length);
      const r = roundDigits(frac, room);
      if (r.carry && frac.length > room) {
        int = (BigInt(int) + 1n).toString();
        frac = "";
      } else frac = r.d;
    }
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
    frac = frac.replace(/0+$/, "");
    return grouped + (frac ? dec + frac : "");
  }
  function divideDecimal(a, b, places = 30) {
    const fa = priceFraction(a), fb = priceFraction(b);
    if (!fa || !fb) return null;
    const num2 = fa.num * fb.den * 10n ** BigInt(places), den = fa.den * fb.num;
    return fromAtomic((2n * num2 + den) / (2n * den), places);
  }

  // src/uri.mjs
  var BIP21 = { btc: "bitcoin", ltc: "litecoin", doge: "dogecoin", bch: null };
  var q = (v) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  function query(pairs) {
    const p = pairs.filter((x) => x[1] !== void 0 && x[1] !== null && x[1] !== "");
    return p.length ? "?" + p.map((x) => x[0] + "=" + q(x[1])).join("&") : "";
  }
  function paymentURI(entry, { amount = "", label = "", message = "" } = {}) {
    const A = asset(entry.a);
    if (!A || !A.scheme) return { uri: null, reason: "copy-only" };
    if (amount && A.custom) return { uri: null, reason: "unverified" };
    if (amount && toAtomic(amount, A.id === "lightning" ? 8 : A.decimals) === null) return { uri: null, reason: "amount" };
    const lab = label ? String(label).slice(0, 60) : "", msg = message ? String(message).slice(0, 120) : "";
    switch (A.scheme) {
      case "bip21": {
        const v = entry.v;
        const head = A.id === "bch" ? v : BIP21[A.id] + ":" + v;
        return { uri: head + query([["amount", amount], ["label", lab], ["message", msg]]) };
      }
      case "monero":
        return { uri: "monero:" + entry.v + query([["tx_amount", amount], ["recipient_name", lab], ["tx_description", msg]]) };
      case "zcash":
        return { uri: "zcash:" + entry.v + query([["amount", amount], ["label", lab], ["message", A.id === "zec" ? msg : ""]]) };
      case "cardano":
        return { uri: "web+cardano:" + entry.v + query([["amount", amount]]) };
      case "lightning":
        return { uri: "lightning:" + entry.v };
      case "eip681": {
        if (!A.mint) return { uri: "ethereum:" + entry.v + "@" + A.chainId + (amount ? "?value=" + toAtomic(amount, A.decimals).toString() : "") };
        return { uri: "ethereum:" + A.mint + "@" + A.chainId + "/transfer?address=" + entry.v + (amount ? "&uint256=" + toAtomic(amount, A.decimals).toString() : "") };
      }
      case "solana": {
        const mint = A.custom ? entry.m : A.mint;
        if (A.id !== "sol") {
          if (!mint) return { uri: null, reason: "mint" };
          if (!A.verified && amount) return { uri: null, reason: "unverified" };
        }
        return { uri: "solana:" + entry.v + query([["amount", amount], ["spl-token", A.id === "sol" ? "" : mint], ["label", lab], ["message", msg]]) };
      }
    }
    return { uri: null, reason: "copy-only" };
  }
  function parseSolanaPay(uri) {
    const m = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/.exec(uri);
    if (!m) return null;
    const out = { recipient: m[1], amount: null, splToken: null, label: null, message: null, memo: null, reference: [] };
    for (const part of (m[2] || "").split("&").filter(Boolean)) {
      const [k, v = ""] = part.split("="), val = decodeURIComponent(v);
      if (k === "reference") {
        out.reference.push(val);
        continue;
      }
      const key = k === "spl-token" ? "splToken" : k;
      if (!(key in out) || out[key] !== null) return null;
      out[key] = val;
    }
    if (out.amount !== null && !/^(0|[1-9]\d*)(\.\d+)?$/.test(out.amount)) return null;
    return out;
  }

  // src/x402.mjs
  var X402_LIMITS = { input: 16384, json: 12288, accepts: 8, extra: 8, text: 280 };
  var CAIP2 = /^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}$/;
  var TOKEN = /^[A-Za-z0-9:._-]{1,128}$/;
  var FORBIDDEN = /signature|authorization|payload|private|secret|mnemonic|seed/i;
  function text(v, max) {
    if (v == null) return "";
    if (typeof v !== "string") throw Error("text");
    return v.replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁩﻿]/g, "").trim().slice(0, max);
  }
  function httpsURL(v) {
    if (typeof v !== "string" || v.length > 500) throw Error("url");
    const u = new URL(v);
    if (u.protocol !== "https:" || u.username || u.password) throw Error("url");
    return u.href;
  }
  function scanForbidden(o, depth = 0) {
    if (depth > 6) throw Error("deep");
    if (Array.isArray(o)) return o.forEach((x) => scanForbidden(x, depth + 1));
    if (o && typeof o === "object") for (const k of Object.keys(o)) {
      if (FORBIDDEN.test(k)) throw Error("signed");
      scanForbidden(o[k], depth + 1);
    }
  }
  function decodeInput(input) {
    if (typeof input !== "string") throw Error("input");
    const s = input.trim().replace(/^payment-required:\s*/i, "");
    if (!s || s.length > X402_LIMITS.input) throw Error("size");
    if (s[0] === "{") return s;
    if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(s)) throw Error("format");
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - b64.length % 4) % 4));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  function parsePaymentRequired(input) {
    let json, data;
    try {
      json = decodeInput(input);
    } catch (e) {
      return { ok: false, reason: e.message === "size" ? "size" : "format" };
    }
    if (new TextEncoder().encode(json).length > X402_LIMITS.json) return { ok: false, reason: "size" };
    try {
      data = JSON.parse(json);
    } catch {
      return { ok: false, reason: "format" };
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, reason: "format" };
    try {
      scanForbidden(data);
    } catch (e) {
      return { ok: false, reason: e.message === "signed" ? "signed" : "invalid" };
    }
    if ("accepted" in data) return { ok: false, reason: "signed" };
    if (data.x402Version !== 2) return { ok: false, reason: "version" };
    try {
      return { ok: true, value: normalizePaymentRequired(data) };
    } catch {
      return { ok: false, reason: "invalid" };
    }
  }
  function normalizePaymentRequired(data) {
    const r = data.resource;
    if (!r || typeof r !== "object") throw Error("resource");
    const out = { x402Version: 2, resource: { url: httpsURL(r.url) }, accepts: [] };
    const desc = text(r.description, X402_LIMITS.text), mime = text(r.mimeType, 100);
    if (desc) out.resource.description = desc;
    if (mime) {
      if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(mime)) throw Error("mime");
      out.resource.mimeType = mime;
    }
    if (data.error != null) {
      const e = text(data.error, 200);
      if (e) out.error = e;
    }
    if (!Array.isArray(data.accepts) || !data.accepts.length || data.accepts.length > X402_LIMITS.accepts) throw Error("accepts");
    for (const a of data.accepts) {
      if (!a || typeof a !== "object") throw Error("accept");
      if (typeof a.scheme !== "string" || !/^[a-z0-9-]{1,32}$/.test(a.scheme)) throw Error("scheme");
      if (typeof a.network !== "string" || !CAIP2.test(a.network)) throw Error("network");
      if (typeof a.amount !== "string" || !/^(0|[1-9]\d{0,77})$/.test(a.amount)) throw Error("amount");
      if (typeof a.asset !== "string" || !TOKEN.test(a.asset)) throw Error("asset");
      if (typeof a.payTo !== "string" || !TOKEN.test(a.payTo)) throw Error("payTo");
      if (!Number.isInteger(a.maxTimeoutSeconds) || a.maxTimeoutSeconds < 1 || a.maxTimeoutSeconds > 86400) throw Error("timeout");
      const o = { scheme: a.scheme, network: a.network, amount: a.amount, asset: a.asset, payTo: a.payTo, maxTimeoutSeconds: a.maxTimeoutSeconds };
      if (a.extra && typeof a.extra === "object" && !Array.isArray(a.extra)) {
        const extra = {};
        for (const k of Object.keys(a.extra).slice(0, X402_LIMITS.extra)) {
          const v = a.extra[k];
          if (!/^[A-Za-z0-9_]{1,32}$/.test(k)) continue;
          if (typeof v === "string") extra[k] = text(v, 100);
          else if (typeof v === "number" && Number.isFinite(v)) extra[k] = v;
        }
        if (Object.keys(extra).length) o.extra = extra;
      }
      out.accepts.push(o);
    }
    return out;
  }
  function describeAccept(a) {
    const k = X402_ASSETS[a.network + "|" + a.asset];
    return k ? { amount: fromAtomic(BigInt(a.amount), k.decimals), symbol: k.symbol, network: k.network, known: true } : { amount: a.amount, symbol: "atomic units", network: a.network, known: false };
  }
  function exportJSON(pr) {
    return JSON.stringify(normalizePaymentRequired(pr), null, 2);
  }
  function exportBase64(pr) {
    const bytes2 = new TextEncoder().encode(JSON.stringify(normalizePaymentRequired(pr)));
    let bin = "";
    for (const b of bytes2) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  // src/prices.mjs
  var FIATS = ["usd", "eur", "gbp", "aud", "cad"];
  var SOURCES = ["CoinGecko", "PriceDB"];
  var MAX_BYTES = 65536;
  var STALE_SECONDS = 120;
  var REFUSE_SECONDS = 300;
  var FUTURE_SECONDS = 60;
  var LIMITS = Object.freeze({ CoinGecko: { stale: STALE_SECONDS, refuse: REFUSE_SECONDS }, PriceDB: { stale: STALE_SECONDS, refuse: 720 } });
  var IDS = new Set(ASSETS.map((a) => a.id));
  var DECIMAL = /^(0|[1-9]\d{0,15})(\.\d{1,30})?$/;
  var num = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
  var time = (v) => num(v, 16e8, 4e9);
  var bool = (v) => typeof v === "boolean" ? v : null;
  function readPrices(input) {
    let d = input;
    if (typeof input === "string") {
      if (input.length > MAX_BYTES) return null;
      try {
        d = JSON.parse(input);
      } catch {
        return null;
      }
    }
    if (!d || typeof d !== "object" || d.v !== 1 || !SOURCES.includes(d.source)) return null;
    const generated = time(d.generated);
    if (!generated) return null;
    const fiats = Array.isArray(d.fiats) ? FIATS.filter((f) => d.fiats.includes(f)) : [];
    const out = { v: 1, source: d.source, generated, interval: num(d.interval, 10, 86400) || null, fiats, assets: {} };
    const batch = num(d.batch, 10, 86400);
    if (batch) out.batch = batch;
    if (!d.assets || typeof d.assets !== "object") return null;
    for (const id of Object.keys(d.assets)) {
      if (!IDS.has(id)) continue;
      const a = d.assets[id];
      if (!a || typeof a !== "object" || !a.p || typeof a.p !== "object") continue;
      const p = {};
      for (const f of fiats) if (typeof a.p[f] === "string" && DECIMAL.test(a.p[f]) && !/^0(\.0*)?$/.test(a.p[f])) p[f] = a.p[f];
      const t = time(a.t);
      if (!t || t > generated + 5 || !Object.keys(p).length) continue;
      const o = { p, t };
      if (a.tk === "r") o.tk = "r";
      for (const k of ["c1", "c6", "c24"]) {
        const v = num(a[k], -100, 1e7);
        if (v !== null) o[k] = v;
      }
      if (o.c6 !== void 0) {
        if (a.c6s === "pool" || a.c6s === "local") o.c6s = a.c6s;
        else delete o.c6;
      }
      if (o.c1 !== void 0 && a.c1s === "pool") o.c1s = "pool";
      for (const k of ["mc", "liq"]) {
        const v = num(a[k], 0, 1e16);
        if (v !== null) o[k] = v;
      }
      const lt = time(a.lt);
      if (lt) o.lt = lt;
      if (a.info && typeof a.info === "object") {
        const info = {}, m = bool(a.info.mintAuth), f = bool(a.info.freezeAuth), h = num(a.info.top10, 0, 100);
        if (m !== null) info.mintAuth = m;
        if (f !== null) info.freezeAuth = f;
        if (h !== null) info.top10 = h;
        if (Object.keys(info).length) o.info = info;
      }
      out.assets[id] = o;
    }
    return out;
  }
  function priceOf(prices, id, fiat, now = Date.now() / 1e3) {
    const a = prices && prices.assets[id];
    if (!a || !a.p[fiat]) return { error: "none" };
    if (a.tk === "r") return { error: "retrieval", t: a.t };
    if (a.t > now + FUTURE_SECONDS) return { error: "future", t: a.t };
    const age = Math.max(0, now - a.t), lim = LIMITS[prices.source] || LIMITS.CoinGecko;
    if (age > lim.refuse) return { error: "old", t: a.t };
    return { price: a.p[fiat], t: a.t, age, stale: age > lim.stale };
  }

  // src/entry.mjs
  var PAY_LIMITS = { entries: 12, label: 40, other: 200, name: 40, note: 200 };
  var INVISIBLE = /[\u0000-\u001F\u007F-\u009F­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯ㅤ﻿ﾠ￰-￸]|\uDB40[\uDC00-\uDDEF]/g;
  function clean(v, max) {
    const s = String(v == null ? "" : v).normalize("NFC").replace(/[\t\n\r]+/g, " ").replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
    return Array.from(s).slice(0, max).join("");
  }
  function checkEntry(raw) {
    const r = checkCore(raw);
    if (!r.entry) return r;
    const e = r.entry, A = asset(e.a);
    const note = clean(raw.o, PAY_LIMITS.note);
    if (note) e.o = note;
    const q2 = typeof raw.q === "string" ? raw.q.trim() : typeof raw.q === "number" ? String(raw.q) : "";
    if (!q2) return r;
    if (A.kind === "x402") return { error: "request" };
    const u = typeof raw.u === "string" && raw.u ? raw.u.toLowerCase() : "";
    if (u) {
      if (!FIATS.includes(u) || !/^\d{1,12}(\.\d{1,2})?$/.test(q2) || !/[1-9]/.test(q2)) return { error: "request" };
      e.q = q2;
      e.u = u;
      return r;
    }
    const d = describe(e);
    if (!d.amountOK) return { error: "request" };
    const atomic = toAtomic(q2, d.decimals);
    if (!atomic) return { error: "request" };
    e.q = q2;
    return r;
  }
  function checkCore(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "invalid" };
    const A = typeof raw.a === "string" ? asset(raw.a) : null;
    if (!A) return { error: "asset" };
    const out = { a: A.id };
    const label = clean(raw.l, PAY_LIMITS.label);
    if (label) out.l = label;
    if (A.kind === "other") {
      const n = clean(raw.n, PAY_LIMITS.name), v = clean(raw.v, PAY_LIMITS.other);
      if (!n) return { error: "name" };
      if (!v) return { error: "empty" };
      out.n = n;
      out.v = v;
      return { entry: out };
    }
    if (A.kind === "x402") {
      try {
        out.r = normalizePaymentRequired(raw.r);
      } catch {
        return { error: "x402" };
      }
      out.v = out.r.resource.url;
      return { entry: out };
    }
    if (typeof raw.v !== "string" || !raw.v.trim()) return { error: "empty" };
    const r = checkAddress(A.kind, raw.v);
    if (!r) return { error: "invalid" };
    if (r.error) return { error: r.error };
    out.v = r.value;
    if (A.id === "xrp") {
      const t = xrpTag(raw.t);
      if (t === null) return { error: "tag" };
      if (t) out.t = t;
    }
    if (A.custom) {
      const m = typeof raw.m === "string" ? raw.m.trim() : "";
      if (!solanaKey(m) || m === out.v) return { error: "mint" };
      const known = ASSETS.find((x) => x.chain === "sol" && x.mint === m);
      if (known) {
        const e = { a: known.id, v: out.v };
        if (out.l) e.l = out.l;
        return checkCore(e);
      }
      const y = typeof raw.y === "string" ? raw.y.trim().toUpperCase() : "";
      if (!/^[A-Z0-9]{1,10}$/.test(y)) return { error: "symbol" };
      out.m = m;
      out.y = y;
    }
    return { entry: out };
  }
  function normalizeEntry(raw) {
    const r = checkEntry(raw);
    return r.entry || null;
  }
  function normalizeList(list) {
    const out = [], seen = /* @__PURE__ */ new Set();
    for (const raw of Array.isArray(list) ? list.slice(0, PAY_LIMITS.entries * 2) : []) {
      const e = normalizeEntry(raw);
      if (!e) continue;
      const key = e.a + "\n" + e.v + "\n" + (e.t || "") + "\n" + (e.m || "");
      if (seen.has(key) || out.length >= PAY_LIMITS.entries) continue;
      seen.add(key);
      out.push(e);
    }
    return out;
  }
  function describe(entry) {
    const A = asset(entry.a);
    return {
      asset: A,
      symbol: A.custom ? entry.y : A.symbol,
      decimals: A.custom ? null : A.decimals,
      title: A.kind === "other" ? entry.n : A.custom ? entry.y + " (Solana token)" : A.name,
      amountOK: !!A.scheme && A.scheme !== "lightning" && !A.custom && (A.id === "sol" || !A.chain || A.chain === "eth" || A.verified === true)
    };
  }

  // src/icons.mjs
  var ICONS = {
    "btc": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Bitcoin"><circle cx="16" cy="16" r="16" fill="#F7931A"/><path fill="#fff" d="M13.39 24.5H14.48V22.8H15.93V24.5H17.03V22.78C19.78 22.63 21.21 21.09 21.21 19.05C21.21 17.03 19.77 15.83 18.23 15.75V15.62C19.63 15.31 20.68 14.31 20.68 12.69C20.68 10.86 19.46 9.49 17.03 9.24V7.5H15.93V9.2H14.48V7.5H13.39V9.2H10.79V22.8H13.39ZM13.58 20.51V16.82H16.06C17.46 16.82 18.34 17.64 18.34 18.78C18.34 19.82 17.62 20.51 15.99 20.51ZM13.58 14.91V11.47H15.83C17.14 11.47 17.86 12.15 17.86 13.14C17.86 14.24 16.97 14.91 15.78 14.91Z"/></svg>',
    "lightning": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Lightning"><circle cx="16" cy="16" r="16" fill="#792EE5"/><path fill="#FFD43B" d="M17.6 5.5 9.6 17.4h5.6l-1.6 9.1 8.8-12.6h-5.8z"/></svg>',
    "bch": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Bitcoin Cash"><circle cx="16" cy="16" r="16" fill="#0AC18E"/><path fill="#fff" d="M13.39 24.5H14.48V22.8H15.93V24.5H17.03V22.78C19.78 22.63 21.21 21.09 21.21 19.05C21.21 17.03 19.77 15.83 18.23 15.75V15.62C19.63 15.31 20.68 14.31 20.68 12.69C20.68 10.86 19.46 9.49 17.03 9.24V7.5H15.93V9.2H14.48V7.5H13.39V9.2H10.79V22.8H13.39ZM13.58 20.51V16.82H16.06C17.46 16.82 18.34 17.64 18.34 18.78C18.34 19.82 17.62 20.51 15.99 20.51ZM13.58 14.91V11.47H15.83C17.14 11.47 17.86 12.15 17.86 13.14C17.86 14.24 16.97 14.91 15.78 14.91Z"/></svg>',
    "xmr": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Monero"><circle cx="16" cy="16" r="16" fill="#FF6600"/><path fill="#fff" d="M19.85 22.75C21.89 22.75 22.93 21.82 22.93 20.02V12.53C22.93 10.44 21.63 9.25 19.87 9.25C18.54 9.25 17.32 9.93 16.78 11.41C16.33 9.95 15.53 9.25 14.3 9.25C13.15 9.25 12.07 9.86 11.56 11.26L11.46 9.4H9.07V19.01H11.64V13.2C11.64 12.04 12.34 11.41 13.25 11.41C14.13 11.41 14.75 12.01 14.75 12.95V19.01H17.24V13.09C17.24 12.09 17.84 11.41 18.82 11.41C19.69 11.41 20.35 11.93 20.35 13.02V20.02C20.35 20.58 20.06 20.8 19.26 20.8C19.01 20.8 18.76 20.77 18.49 20.74V22.6C18.84 22.69 19.33 22.75 19.85 22.75Z"/></svg>',
    "zec": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Zcash shielded"><circle cx="16" cy="16" r="16" fill="#F4B728"/><path fill="#231F20" d="M10.31 23.5H21.72V20.95H16.99C15.97 20.95 14.96 20.95 13.95 21C14.58 20.27 15.18 19.52 15.72 18.79L21.69 10.35V8.5H10.28V11.05H15.18C16.14 11.05 17.1 11.05 18.05 11.01C17.46 11.69 16.89 12.39 16.39 13.07L10.31 21.66Z"/></svg>',
    "zec-t": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Zcash transparent"><circle cx="16" cy="16" r="14.75" fill="#fff" stroke="#F4B728" stroke-width="2.5"/><path fill="#231F20" d="M10.69 23H21.34V20.62H16.92C15.97 20.62 15.03 20.62 14.08 20.67C14.68 19.98 15.24 19.29 15.74 18.6L21.31 10.73V9H10.66V11.38H15.24C16.13 11.38 17.02 11.38 17.92 11.34C17.36 11.98 16.83 12.63 16.37 13.27L10.69 21.28Z"/></svg>',
    "ltc": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Litecoin"><circle cx="16" cy="16" r="16" fill="#345D9D"/><path fill="#fff" d="M12.2 23.5H21.74V20.95H15.28V16.4L18.79 14.38V11.72L15.28 13.76V8.5H12.2V15.53L10.26 16.64V19.3L12.2 18.17Z"/></svg>',
    "doge": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Dogecoin"><circle cx="16" cy="16" r="16" fill="#C2A633"/><path fill="#fff" d="M15.95 23.5C20.51 23.5 23.26 20.68 23.26 15.99C23.26 11.32 20.51 8.5 16 8.5H10.67V14.97H8.74V17.03H10.67V23.5ZM13.74 20.85V17.03H17.51V14.97H13.74V11.15H15.82C18.69 11.15 20.21 12.64 20.21 15.99C20.21 19.36 18.69 20.85 15.81 20.85Z"/></svg>',
    "eth": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Ethereum"><circle cx="16" cy="16" r="16" fill="#627EEA"/><path fill="#fff" d="M10.45 23H21.55V20.62H10.45ZM10.56 11.38H21.43V9H10.56ZM11.28 17.09H20.72V14.76H11.28Z"/></svg>',
    "sol": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Solana"><linearGradient id="g" x1="0" y1="32" x2="32" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient><circle cx="16" cy="16" r="16" fill="url(#g)"/><circle cx="16" cy="16" r="6.2" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="16" cy="16" r="2.6" fill="#fff"/></svg>',
    "ada": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Cardano"><circle cx="16" cy="16" r="16" fill="#0033AD"/><path fill="#fff" d="M8.49 16.82H10.78L10.16 18.6H8.49V20.17H9.63L8.32 24H11.94L13.16 20.17H18.77L20.04 24H23.68L22.34 20.17H23.46V18.6H21.79L21.17 16.82H23.46V15.26H20.62L18.08 8H13.78L11.3 15.26H8.49ZM13.66 18.6 14.23 16.82H17.66L18.25 18.6ZM17.17 15.26H14.71C15.09 13.87 15.48 12.32 15.9 10.57C16.34 12.31 16.76 13.86 17.17 15.26Z"/></svg>',
    "xrp": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="XRP"><circle cx="16" cy="16" r="16" fill="#23292F"/><path fill="#fff" d="M9.85 22.5H12.93L14.8 19.78C15.42 18.86 15.66 18.36 16 17.74C16.34 18.37 16.58 18.86 17.19 19.78L18.99 22.5H22.15L17.55 15.77L21.77 9.5H18.75L17.3 11.68C16.69 12.61 16.38 13.3 16.03 14C15.69 13.3 15.38 12.61 14.78 11.68L13.36 9.5H10.27L14.52 15.85Z"/></svg>',
    "usdc-eth": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="USDC on Ethereum"><circle cx="16" cy="16" r="16" fill="#2775CA"/><path fill="#fff" d="M15.55 24.5H16.62V22.87C19.55 22.71 21.26 21.18 21.26 18.88C21.26 16.64 19.52 15.49 17.26 14.97L16.62 14.81V11.46C17.68 11.61 18.34 12.19 18.43 13.12H21.08C21.04 10.91 19.31 9.32 16.62 9.14V7.5H15.55V9.14C12.94 9.35 11.1 10.91 11.1 13.16C11.1 15.11 12.46 16.25 14.72 16.8L15.55 17.01V20.55C14.34 20.4 13.49 19.74 13.41 18.54H10.74C10.81 21.22 12.64 22.71 15.55 22.87ZM16.62 20.54V17.28C17.82 17.62 18.5 18.04 18.5 18.87C18.5 19.75 17.77 20.38 16.62 20.54ZM15.55 14.54C14.63 14.26 13.91 13.83 13.91 12.98C13.91 12.22 14.49 11.62 15.55 11.47Z"/><circle cx="26" cy="26" r="6.5" fill="#627EEA" stroke="#fff" stroke-width="1.5"/><path fill="#fff" d="M23.62 29H28.38V27.98H23.62ZM23.67 24.02H28.33V23H23.67ZM23.98 26.47H28.02V25.47H23.98Z"/></svg>',
    "usdc-sol": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="USDC on Solana"><circle cx="16" cy="16" r="16" fill="#2775CA"/><path fill="#fff" d="M15.55 24.5H16.62V22.87C19.55 22.71 21.26 21.18 21.26 18.88C21.26 16.64 19.52 15.49 17.26 14.97L16.62 14.81V11.46C17.68 11.61 18.34 12.19 18.43 13.12H21.08C21.04 10.91 19.31 9.32 16.62 9.14V7.5H15.55V9.14C12.94 9.35 11.1 10.91 11.1 13.16C11.1 15.11 12.46 16.25 14.72 16.8L15.55 17.01V20.55C14.34 20.4 13.49 19.74 13.41 18.54H10.74C10.81 21.22 12.64 22.71 15.55 22.87ZM16.62 20.54V17.28C17.82 17.62 18.5 18.04 18.5 18.87C18.5 19.75 17.77 20.38 16.62 20.54ZM15.55 14.54C14.63 14.26 13.91 13.83 13.91 12.98C13.91 12.22 14.49 11.62 15.55 11.47Z"/><linearGradient id="gb" x1="20" y1="32" x2="32" y2="20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient><circle cx="26" cy="26" r="6.5" fill="url(#gb)" stroke="#fff" stroke-width="1.5"/><circle cx="26" cy="26" r="2.6" fill="none" stroke="#fff" stroke-width="1.09"/><circle cx="26" cy="26" r="1.09" fill="#fff"/></svg>',
    "usdt-eth": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="USDT on Ethereum"><circle cx="16" cy="16" r="16" fill="#26A17B"/><path fill="#fff" d="M19.56 12.89 17.55 13.7V11.05H22.13V8.5H9.87V11.05H14.46V14.94L12.42 15.76V17.25L14.46 16.45V18.01L12.42 18.84V20.33L14.46 19.52V23.5H17.55V18.31L19.56 17.51V15.96L17.55 16.78V15.24L19.56 14.45Z"/><circle cx="26" cy="26" r="6.5" fill="#627EEA" stroke="#fff" stroke-width="1.5"/><path fill="#fff" d="M23.62 29H28.38V27.98H23.62ZM23.67 24.02H28.33V23H23.67ZM23.98 26.47H28.02V25.47H23.98Z"/></svg>',
    "usdt-sol": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="USDT on Solana"><circle cx="16" cy="16" r="16" fill="#26A17B"/><path fill="#fff" d="M19.56 12.89 17.55 13.7V11.05H22.13V8.5H9.87V11.05H14.46V14.94L12.42 15.76V17.25L14.46 16.45V18.01L12.42 18.84V20.33L14.46 19.52V23.5H17.55V18.31L19.56 17.51V15.96L17.55 16.78V15.24L19.56 14.45Z"/><linearGradient id="gb" x1="20" y1="32" x2="32" y2="20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient><circle cx="26" cy="26" r="6.5" fill="url(#gb)" stroke="#fff" stroke-width="1.5"/><circle cx="26" cy="26" r="2.6" fill="none" stroke="#fff" stroke-width="1.09"/><circle cx="26" cy="26" r="1.09" fill="#fff"/></svg>',
    "audd-sol": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="AUDD on Solana"><circle cx="16" cy="16" r="16" fill="#00843D"/><path fill="#fff" d="M7.06 20.73H9.2L9.91 18.53H13.26L13.99 20.73H16.14L12.83 11.27H10.29ZM10.39 17.01 10.66 16.16C10.95 15.21 11.22 14.09 11.54 12.79C11.87 14.08 12.17 15.19 12.47 16.16L12.76 17.01ZM20.9 22H21.66V20.85C23.73 20.74 24.94 19.66 24.94 18.04C24.94 16.45 23.71 15.64 22.11 15.27L21.66 15.16V12.8C22.41 12.9 22.88 13.31 22.94 13.97H24.81C24.78 12.4 23.56 11.28 21.66 11.16V10H20.9V11.16C19.06 11.31 17.76 12.4 17.76 14C17.76 15.37 18.72 16.18 20.32 16.56L20.9 16.71V19.21C20.05 19.11 19.45 18.64 19.39 17.79H17.51C17.56 19.68 18.85 20.74 20.9 20.85ZM21.66 19.2V16.91C22.51 17.14 22.99 17.44 22.99 18.02C22.99 18.64 22.48 19.1 21.66 19.2ZM20.9 14.97C20.26 14.77 19.75 14.47 19.75 13.87C19.75 13.33 20.16 12.91 20.9 12.8Z"/><linearGradient id="gb" x1="20" y1="32" x2="32" y2="20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient><circle cx="26" cy="26" r="6.5" fill="url(#gb)" stroke="#fff" stroke-width="1.5"/><circle cx="26" cy="26" r="2.6" fill="none" stroke="#fff" stroke-width="1.09"/><circle cx="26" cy="26" r="1.09" fill="#fff"/></svg>',
    "cia-sol": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="CIA on Solana"><circle cx="16" cy="16" r="16" fill="#1B2A41"/><path fill="#fff" d="M9.8 20.2C11.87 20.2 13.14 18.81 13.33 17.29H11.63C11.47 18.18 10.76 18.71 9.83 18.71C8.57 18.71 7.7 17.78 7.7 16.01C7.7 14.27 8.56 13.29 9.84 13.29C10.77 13.29 11.47 13.81 11.63 14.7H13.32C13.08 12.86 11.67 11.8 9.8 11.8C7.64 11.8 6 13.33 6 16.01C6 18.66 7.62 20.2 9.8 20.2ZM16.68 11.91H15V20.09H16.68ZM18.14 20.09H19.99L20.6 18.19H23.51L24.14 20.09H26L23.13 11.91H20.93ZM21.02 16.88 21.25 16.14C21.5 15.32 21.74 14.35 22.02 13.22C22.3 14.34 22.56 15.3 22.82 16.14L23.07 16.88Z"/><linearGradient id="gb" x1="20" y1="32" x2="32" y2="20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient><circle cx="26" cy="26" r="6.5" fill="url(#gb)" stroke="#fff" stroke-width="1.5"/><circle cx="26" cy="26" r="2.6" fill="none" stroke="#fff" stroke-width="1.09"/><circle cx="26" cy="26" r="1.09" fill="#fff"/></svg>',
    "spl": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Other Solana token"><linearGradient id="g" x1="0" y1="32" x2="32" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient><circle cx="16" cy="16" r="14.75" fill="#fff" stroke="url(#g)" stroke-width="2.5"/><path fill="#1F2937" d="M10.15 19.4C11.75 19.4 12.7 18.62 12.7 17.42C12.7 16.31 11.84 15.74 10.72 15.49L10.12 15.34C9.56 15.21 9.07 15 9.07 14.5C9.07 14.06 9.46 13.74 10.15 13.74C10.83 13.74 11.25 14.05 11.3 14.58H12.61C12.59 13.41 11.63 12.6 10.16 12.6C8.73 12.6 7.68 13.4 7.68 14.59C7.68 15.56 8.35 16.12 9.47 16.39L10.19 16.57C10.91 16.75 11.34 16.96 11.34 17.41C11.34 17.91 10.86 18.25 10.13 18.25C9.4 18.25 8.86 17.92 8.82 17.25H7.5C7.54 18.66 8.56 19.4 10.15 19.4ZM14.04 19.3H15.39V17.14H16.59C18.11 17.14 18.98 16.23 18.98 14.92C18.98 13.62 18.12 12.69 16.62 12.69H14.04ZM15.39 16.05V13.81H16.36C17.19 13.81 17.58 14.26 17.58 14.92C17.58 15.59 17.19 16.05 16.37 16.05ZM20.29 19.3H24.5V18.18H21.65V12.69H20.29Z"/></svg>',
    "x402": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="x402 payment request"><circle cx="16" cy="16" r="16" fill="#111827"/><path fill="#fff" d="M6.5 18.28H9.88V19.53H11.27V18.28H12.15V17.11H11.27V12.47H9.45L6.5 17.13ZM9.91 17.11H7.96V17.05L9.85 14.06H9.91ZM16.25 19.63C18.04 19.63 19.08 18.3 19.08 16C19.08 13.72 18.03 12.37 16.25 12.37C14.47 12.37 13.42 13.72 13.42 16C13.42 18.3 14.47 19.63 16.25 19.63ZM16.25 18.43C15.38 18.43 14.9 17.56 14.9 16C14.9 14.45 15.38 13.57 16.25 13.57C17.12 13.57 17.61 14.45 17.61 16C17.61 17.56 17.12 18.43 16.25 18.43ZM20.5 19.53H25.5V18.34H22.51V18.29L23.58 17.24C25.03 15.91 25.41 15.25 25.41 14.46C25.41 13.24 24.41 12.37 22.92 12.37C21.45 12.37 20.44 13.26 20.44 14.63H21.82C21.82 13.95 22.25 13.53 22.91 13.53C23.54 13.53 24 13.92 24 14.55C24 15.12 23.65 15.52 23.01 16.14L20.5 18.49Z"/></svg>',
    "other": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="Other payment method"><circle cx="16" cy="16" r="16" fill="#6B7280"/><circle cx="9.5" cy="16" r="2.3" fill="#fff"/><circle cx="16" cy="16" r="2.3" fill="#fff"/><circle cx="22.5" cy="16" r="2.3" fill="#fff"/></svg>'
  };
  return __toCommonJS(index_exports);
})();
if(typeof module!=="undefined"&&module.exports)module.exports=lockerPayments;else if(typeof self!=="undefined")self.lockerPayments=lockerPayments;
