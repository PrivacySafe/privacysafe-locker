// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Amounts are strings and BigInts, never floating point. A decimal string in whole
// units ("0.25") converts exactly to atomic units (satoshis, lamports, wei...).

const DEC = /^(0|[1-9]\d{0,29})(?:\.(\d{1,30}))?$/;

// "1.5", 9 -> 1500000000n. Refuses signs, exponents, separators, and more decimal
// places than the asset has. Returns null when invalid.
export function toAtomic(text, decimals) {
  const s = String(text == null ? '' : text).trim();
  const m = DEC.exec(s);
  if (!m || !Number.isInteger(decimals) || decimals < 0 || decimals > 30) return null;
  const frac = m[2] || '';
  if (frac.length > decimals) return null;
  return BigInt(m[1]) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0');
}

// 1500000000n, 9 -> "1.5". Never scientific notation, never a trailing dot.
export function fromAtomic(atomic, decimals) {
  let v = BigInt(atomic);
  if (v < 0n) throw RangeError('negative');
  const base = 10n ** BigInt(decimals), whole = v / base, frac = (v % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return whole.toString() + (frac ? '.' + frac : '');
}

// A price from the market file as an exact fraction. Prices arrive as decimal
// strings ("0.00001171"), kept exactly as the source sent them.
export function priceFraction(price) {
  const m = typeof price === 'string' ? /^(0|[1-9]\d{0,15})(?:\.(\d{1,30}))?$/.exec(price) : null;
  if (!m) return null;
  const frac = m[2] || '', num = BigInt(m[1] + frac), den = 10n ** BigInt(frac.length);
  return num > 0n ? {num, den} : null;
}

// How much of an asset is a fiat amount at a given price? Rounded half up to the
// asset's smallest unit. Returns atomic units, or null.
export function fiatToAtomic(fiatText, price, decimals) {
  const fiatCents = toAtomic(fiatText, 2), p = priceFraction(price);
  if (fiatCents === null || !p || fiatCents <= 0n) return null;
  // atomic = fiat * 10^decimals / price = cents * 10^decimals * den / (100 * num)
  const n = fiatCents * 10n ** BigInt(decimals) * p.den, d = 100n * p.num;
  return (2n * n + d) / (2n * d);
}

// The fiat value of an atomic amount, as a display string with 2 decimals.
export function atomicToFiat(atomic, price, decimals) {
  const p = priceFraction(price); if (!p) return null;
  const n = BigInt(atomic) * p.num * 100n, d = 10n ** BigInt(decimals) * p.den;
  return fromAtomic((2n * n + d) / (2n * d), 2);
}

// For display: at most `sig` significant decimals after the leading zeros, so
// 0.000012345678 CIA reads as 0.00001234 rather than a wall of digits.
export function shortDecimal(text, sig = 6) {
  const m = DEC.exec(text); if (!m) return text;
  if (!m[2]) return m[1];
  if (m[1] !== '0') { const f = m[2].slice(0, Math.max(2, sig - m[1].length)).replace(/0+$/, ''); return f ? m[1] + '.' + f : m[1]; }
  const lead = /^0*/.exec(m[2])[0].length;
  const cut = m[2].slice(0, lead + sig).replace(/0+$/, '');
  return cut ? '0.' + cut : '0';
}

// Display form of an exact decimal string, in the style of on-chain price sites:
//   "0.000008467" -> "0.0₅8467"   (subscript = zeros after the decimal point)
//   "98765.4321"  -> "98,765.4321" (grouped for the reader's language)
// sig: significant digits to keep (rounded half up), or null for all of them.
// minZeros: how many leading zeros switch to the subscript form (default 4).
// Display only: payment links always carry the exact plain amount.
const SUB = '₀₁₂₃₄₅₆₇₈₉';
function roundDigits(digits, n) {
  if (!n || digits.length <= n) return {d: digits.replace(/0+$/, ''), carry: false};
  const v = (BigInt(digits.slice(0, n + 1)) + 5n) / 10n, s = v.toString();
  return s.length > n ? {d: s.slice(0, n).replace(/0+$/, ''), carry: true} : {d: s.padStart(n, '0').replace(/0+$/, ''), carry: false};
}
function separators(lang) {
  try { const parts = new Intl.NumberFormat(lang).formatToParts(1234.5); return {group: (parts.find(p => p.type === 'group') || {}).value || ',', dec: (parts.find(p => p.type === 'decimal') || {}).value || '.'}; }
  catch { return {group: ',', dec: '.'}; }
}
export function formatDecimal(text, {sig = null, lang = 'en', minZeros = 4} = {}) {
  const m = DEC.exec(String(text)); if (!m) return String(text);
  const {group, dec} = separators(lang);
  let int = m[1], frac = m[2] || '';
  if (int === '0' && frac) {
    const z = frac.length - frac.replace(/^0+/, '').length;
    if (z >= minZeros && z < frac.length) {
      let {d, carry} = roundDigits(frac.slice(z), sig);
      let zeros = z;
      if (carry) { zeros -= 1; d = '1'; }
      if (zeros >= minZeros) return '0' + dec + '0' + String(zeros).split('').map(c => SUB[c]).join('') + (d || '0');
      frac = '0'.repeat(zeros) + d;
    } else if (sig) {
      const lead = '0'.repeat(z), r = roundDigits(frac.slice(z), sig);
      frac = r.carry ? (z ? '0'.repeat(z - 1) + '1' : '') : lead + r.d;
      if (r.carry && !z) int = '1';
    }
  } else if (sig && frac) {
    const room = Math.max(2, sig - int.length);
    const r = roundDigits(frac, room);
    if (r.carry && frac.length > room) { int = (BigInt(int) + 1n).toString(); frac = ''; } else frac = r.d;
  }
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  frac = frac.replace(/0+$/, '');
  return grouped + (frac ? dec + frac : '');
}

// a / b for two exact decimal strings, as a decimal string with up to `places`
// decimals (rounded half up). Used for a token's price in SOL from two USD prices.
export function divideDecimal(a, b, places = 30) {
  const fa = priceFraction(a), fb = priceFraction(b); if (!fa || !fb) return null;
  const num = fa.num * fb.den * 10n ** BigInt(places), den = fa.den * fb.num;
  return fromAtomic((2n * num + den) / (2n * den), places);
}
