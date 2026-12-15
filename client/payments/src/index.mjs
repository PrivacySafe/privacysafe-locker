// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Crypto & Payments core, shared by the website, the extension and the Android app.
// No network access: market prices arrive as a same-origin JSON file the page loads
// only when someone asks for a conversion (see prices.mjs).
export {ASSETS, asset, CIA_DISCLAIMER, CIA_PROFILE} from './registry.mjs';
export {checkAddress, guessKinds, decodeBolt11, eip55, xrpTag} from './validate.mjs';
export {toAtomic, fromAtomic, fiatToAtomic, atomicToFiat, shortDecimal, formatDecimal, divideDecimal} from './amount.mjs';
export {paymentURI, parseSolanaPay} from './uri.mjs';
export {parsePaymentRequired, describeAccept, exportJSON, exportBase64, X402_LIMITS} from './x402.mjs';
export {checkEntry, normalizeEntry, normalizeList, describe, PAY_LIMITS} from './entry.mjs';
export {readPrices, priceOf, FIATS, SOURCES, LIMITS} from './prices.mjs';
export {ICONS} from './icons.mjs';
