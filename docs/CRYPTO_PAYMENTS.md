<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Crypto & Payments on contact cards

A contact card can carry the ways someone can pay you: crypto addresses, a Lightning address, an x402 payment request, or any other method you describe. Like everything else on the card, they travel only inside the encrypted Locker. Locker is an encrypted sharing app, not a wallet or a blockchain analysis tool: it never holds funds, signs transactions, checks balances, looks up addresses or contacts a blockchain.

> **Important:** Cryptocurrency payments are generally irreversible. Before sending, verify the asset, network, receiving address, amount, invoice, and any required memo or destination tag. Sending unsupported tokens, using the wrong network, or providing incorrect or outdated payment information may result in permanent loss of funds.
>
> PrivacySafe Locker does not process, authorize, monitor, or reverse cryptocurrency payments. Always verify payment details independently and review the transaction in your wallet before approving it.

This warning appears in full beside every way to pay.

## For the person making the card

Open **Share contact**, then **Crypto & Payments**, then **Add payment method**. The section is optional and collapsed until you use it. You can add up to 12 methods, each with an optional label such as "Tips".

| Method | What you enter | What Locker checks on your device |
|---|---|---|
| Bitcoin | `bc1q…`, `bc1p…` (Taproot), `1…` or `3…` | bech32/bech32m or base58 checksum; main network only |
| Lightning | A Lightning address (`name@domain`) or a BOLT11 invoice | Address format; for an invoice, its signature, network, amount and expiry. Lightning addresses aren't resolved (no LNURL requests) |
| Bitcoin Cash | `bitcoincash:q…` | CashAddr checksum |
| Monero | Standard (`4…`), subaddress (`8…`) or integrated | Keccak checksum and network prefix |
| Zcash (shielded) | Unified (`u1…`) or Sapling (`zs1…`) | bech32m and the Unified Address structure (ZIP 316): at least one Sapling (typecode 2) or Orchard (3) receiver; must-understand metadata (0xE0 to 0xFC) is refused because Locker can't interpret it. An address that also has a transparent receiver is flagged, because a payment sent to that part is public |
| Zcash (transparent) | `t1…` or `t3…` | base58 checksum and prefix; a note says these payments are public |
| Litecoin, Dogecoin | Their usual formats | Checksum and network version |
| Ethereum, USDC and USDT on Ethereum | `0x…` | EIP-55 checksum when mixed case; the zero address is refused |
| Solana, USDC, USDT, AUDD and CIA on Solana, other Solana tokens | The recipient's Solana address | A 32-byte key on the ed25519 curve. Refused: program-derived addresses (including associated token accounts; a token account made from an ordinary key can't be detected without a blockchain lookup), small-order keys, well-known program and system addresses, and every token mint in the registry |
| Cardano | `addr1…` | bech32 checksum, main network, address type |
| XRP | `r…` and an optional destination tag | XRP base58 checksum; tag 0 to 4294967295 |
| x402 | The `PAYMENT-REQUIRED` header or a 402 response's JSON | x402 version 2 structure, limits, `https:` resource only. Signed payment payloads are refused |
| Other | A name and details (for example a bank transfer reference) | Length and invisible characters only |

A passing check says **"Address format checked; ownership not verified."** That is all a local check can show: a valid checksum catches typos and paste mistakes, but it can't prove an address is yours, that it is a wallet, or that it can receive a given token. If you paste an address into the wrong kind, Locker says what it looks like ("This looks like an Ethereum address").

**Other Solana tokens.** Enter the mint and a symbol. If the mint belongs to a token Locker already knows (USDC, USDT, AUDD or CIA on Solana), the entry becomes that token, with its name, decimals, icon, restrictions and disclaimer; your symbol is ignored. For an unknown token, no decimals are kept from the sender, so its payment links never carry an amount.

**Ask for an amount or add a note (optional).** Each method can carry a requested amount, in the coin's own unit (where Locker knows its decimals) or in USD, EUR, GBP, AUD or CAD, and a private note of up to 200 characters. Both travel only inside the encrypted card. The payer sees them as yours and still confirms any amount in their own wallet; a currency amount is converted only when they pay.

No address is ever filled in for you. Locker ships with no receiving addresses for anyone, including Ivy Cyber or PrivacySafe Foundation.

### Saving or sharing the contact

**Save contact**, **Copy all** and **Export** leave payment information out by default. To include it, check **Include payment information** (unchecked each time the card is shown). Anyone who gets that file or text can then see the addresses, and they may later be out of date. The scan-to-save QR code, the PNG and the PDF never include payment information.

## For the person who opens the card

Each method shows its icon, name, your label and a shortened address. **Pay** opens:

- **The owner's note and requested amount**, if any, shown as theirs.
- **Amount (optional).** Type it in the coin's own unit, or in USD, EUR, GBP, AUD or CAD. A currency amount is converted on your device at the shared price, shown with that price and its age, and goes into the payment link only after you press **Use**. Pressing **Use** checks the price again: if it changed or is no longer current, the amount is worked out again for you to review. Once used, it's fixed.
- **QR code**, drawn on your device. The coin's icon sits in the middle only where it covers none of the code's finder, timing, format, version or alignment patterns (well within what error correction level H restores); otherwise, and for long codes, the code is plain. Where the browser can read QR codes itself, a code with an icon is read back first and replaced by the plain code if it doesn't match exactly.
- **The full address**, in groups of four, and the payment warning.
- **Open in wallet** and **Copy address**. In your wallet, compare the whole address, the network and the amount before you approve: checking only the first and last characters isn't enough.
- **Market information**: price, 1-hour, 6-hour and 24-hour changes, market cap, liquidity and the time, from the shared price file. A change measured on a token's main trading pool says "top pool"; one Locker calculated from its own recorded prices says so. Missing values say "Unavailable".

The full address and QR code close when you switch away from the page, along with Locker's usual privacy screen.

### Price freshness

- Up to 2 minutes old: current.
- 2 to 5 minutes old: used, with a warning.
- More than 5 minutes old: no currency amount is worked out; enter the amount in the coin's unit.
- A source time later than the file's retrieval time, or more than a minute ahead of your device's clock, is refused.
- Some Solana token prices come with no source time, only the time they were retrieved. Those are labeled "Retrieved (no source time)" and are never used to work out a payment amount.

### Payment links

| Network | Link |
|---|---|
| Bitcoin, Litecoin, Dogecoin, Bitcoin Cash | BIP 21: `bitcoin:<address>?amount=<coins>` |
| Monero | `monero:<address>?tx_amount=` |
| Zcash | ZIP 321: `zcash:<address>?amount=` |
| Ethereum | EIP-681: `ethereum:<address>@1?value=<wei>`; tokens use `/transfer?address=&uint256=` |
| Solana and Solana tokens | Solana Pay transfer request: `solana:<wallet>?amount=&spl-token=<mint>` |
| Cardano | CIP-13: `web+cardano:<address>?amount=` |
| Lightning | `lightning:<invoice or address>` |
| XRP, x402, Other | No link: copy only. XRP shows its destination tag prominently |

Amounts are exact decimal strings and integers, never floating point and never scientific notation, and never more decimal places than the asset has. A token link carries an amount only when its decimals come from Locker's reviewed registry and are confirmed there.

### Tokens that still need the owner's confirmation

- **CIA**: the mint is confirmed. Until the registry marks the entry verified, CIA payment links carry the token but no amount, and the amount field is off.
- **AUDD**: the Solana mint (`AUDDttiEpCydTm7joUMbYddm72jAWXZnCpPZtDoxqBSw`) is confirmed from PrivacySafe Payments, and links name it. Like CIA, amounts stay off until the owner marks it verified.

`tools/market-data/verify-live.mjs` compares the registry with CoinGecko's listing and exits with an error on any mismatch. A match means the metadata agrees; it is not a safety guarantee, and marking a token verified stays the owner's decision.

### CIA

> ⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.

The disclaimer appears, exactly as above, whenever someone adds or views CIA, including when its mint is entered as an "other Solana token". His name links to his PrivacySafe.Social profile; nothing is loaded from it unless it's clicked.

### x402

An x402 entry describes a paid web resource: its address, description and accepted payments (for example "0.25 USDC on Base"). Locker stores and shows it. It never pays, signs, sends a `PAYMENT-SIGNATURE` or contacts the resource, and it includes no payment software. **Copy JSON** and **Copy header value** export it for an x402 client. That client must fetch the merchant's current requirements itself before paying. Anything that looks like a signed payment or authorization is refused.

## Market data and privacy

CoinGecko is the default market data provider; an operator can choose one alternative source instead (`tools/market-data/README.md`, "Another configured provider"). Only one source is used at a time; CoinGecko can also keep the alternative as a backup for its outages. Prices come from one small public file on your Locker server, `/public-data/market-prices.json`, written once a minute by a separate service. Pages never contact the price source, and there is no fallback that would make them.

**Data by CoinGecko API · Retrieved privately in batches.** Public market prices are retrieved in shared scheduled batches, independently of your activity. Locker does not contact CoinGecko from your device. Your wallet addresses, contact details, payment amounts and cryptocurrency selections are not sent to CoinGecko. All payment calculations take place on your device.

CoinGecko sees the market-data service's public asset requests, not your individual use of Locker. Opening an external link or wallet is a separate action and may disclose information to that service. Cryptocurrency transactions may be publicly observable.

With the alternative source, pages show "Prices are retrieved in shared batches, independently of your activity." without the CoinGecko credit, and "How prices stay private" says the same about that source and how often it publishes new prices (about every 10 minutes, from the file's `batch`). No note is added under converted amounts.

What this rests on, and the tests that check it:

- **Upstream:** the service sends a fixed catalog of requests, built only from Locker's reviewed asset list, on a fixed schedule. There is no general request function: no other coin, mint, address, wallet or parameter can be asked for, and no wallet or address endpoints exist in it. Only the service contacts CoinGecko; nothing a visitor does can trigger a request. `tools/market-data/updater.test.mjs` runs the service for a simulated half hour twice, once idle and once while the price route is hit with varied client requests, and checks that every URL, parameter and header sent upstream is identical.
- **First party:** every page asks your Locker server for the same price file on the same once-a-minute schedule (paused while the page is hidden), whether or not payments are used; the payments screens only read what the page already has. The request sends no cookies and no referrer, and everyone gets the same file with a content-derived ETag. `tests/browser/market_refresh_trace.py` compares the request timeline of a session that never opens payments with one that uses them.
- **No automatic third-party requests:** `tests/browser/payments_card.py` records every request from making a card to paying, checks that none leaves your Locker server, and checks that the card's addresses, note, name and other canary values never appear in any request's address, headers or body (the card travels only encrypted).
- **Isolation:** the service runs as its own user with no access to Locker storage or logs, imports only its own files and the shared asset list and price reader, and the price route reads nothing about the visitor. The example nginx configuration passes no client address or cookie for the price file and logs nothing.

The server checks the price file against the public schema before serving it and serves only that validated snapshot. It opens only a file named `market-prices.json` and never follows a symbolic link.

Everything except conversion and Market information works without the price file.

### Licensing

Ivy Cyber has CoinGecko's written confirmation (December 2026) that publishing this normalized price feed is allowed under its subscription. Anyone else running Locker needs the same confirmation for their own subscription before publishing. The software keeps the check for every operator: the service ships disabled, and its subscription transport refuses to start unless `MD_PUBLISH_CONFIRMED=yes` is set, which an operator does only with that confirmation. Without the file, pages show no prices; they never fall back to asking CoinGecko themselves. The one-command local demo (`tools/demo-local.sh`) serves only to the person running it on 127.0.0.1 and uses `MD_PUBLISH_CONFIRMED=private-demo`.

## Limits and what's not included

- No wallets, balances, transaction tracking, address lookups, token-security scoring, trading or charts.
- XRP X-addresses, Cardano Byron addresses, LNURL and test networks aren't accepted.
- A Lightning invoice without a payee field can't be tied to a node by Locker. The node shown is the one its signature recovers, which is the node the wallet will pay.
- The browser extension doesn't make or show contact cards in this release: a contact card opened there is saved as its `.json` data file, with no payment checks, conversions or warnings shown. Contact cards and payments are website only. The payments core (`client/js/payments.js`) can be shared with the extension later.

## For reviewers

| Part | Where | Tests |
|---|---|---|
| Asset registry, address checks, amounts, links, x402, price schema and freshness, requested amounts | `client/payments/src/*.mjs`, built into `client/js/payments.js` | `client/payments/payments.test.mjs` (published and self-built vectors, one group per review finding) |
| QR codes: function patterns protected, decode to the exact link | `client/js/qr-local.js` (`opts.mark`, `lockerQRVerify`) | `client/payments/payments.test.mjs` (independent pattern check, versions 1 to 40), `client/payments/qr-verify.mjs` (real Chrome rendering, jsQR) |
| Card format (`pay`), exports | `client/js/contact-card.js`, `client/js/contact-files.js`, `client/js/contact-export.js` | `client/js/contact-card.test.js` |
| Editor and recipient view | `client/js/payments-ui.js` | `tests/browser/payments_card.py` (end to end, canaries, network capture, layout, WCAG 2.2 AA rules) |
| Shared price refresh | `client/js/main.js` (`lockerApp.market`) | `tests/browser/market_refresh_trace.py` |
| Price file route | `server/market-data-route.js` | `server/market-data-route.test.js` |
| Market-data service, request catalog, budget, lock | `tools/market-data/` | `tools/market-data/updater.test.mjs` |
| Packaging never includes a key | `tools/package.py` | `tools/test-package-secrets.py` |
| Icons | `client/img/pay/`, `client/payments/make-icons.py` | `client/img/pay/INVENTORY.md` |
