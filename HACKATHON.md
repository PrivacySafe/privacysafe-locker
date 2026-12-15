<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# PrivacySafe Locker: Private Contacts & Payments

**Long Tail hackathon, Consumer Apps with CoinGecko Data track.**

Share your crypto payment details, payment requests and paid-resource information inside an end-to-end encrypted contact card. Recipients see CoinGecko prices, convert a dollar amount on their own device, and pay with a Solana Pay QR code in their own wallet. The card is encrypted on the device, so the sharing service stores only ciphertext: not the addresses, amounts or which coin anyone picks.

## Who it's for

Anyone who gets asked "how do I pay you?": a freelancer, a creator taking tips, a community organizer, a friend splitting a bill. Today they paste a raw address into a chat and hope. With Locker they send one encrypted link. The other person opens it, types "$20", checks the conversion, scans, and pays. No account, no wallet connection to a website, nothing about the payment stored on a server.

## Development during Long Tail (from Dec. 1, 2026)

PrivacySafe Locker predates the hackathon: encrypted file, memo and contact-card sharing, expiring Lockers, access control, the Tor onion site, the installer and the browser extension existed before Dec. 1. **The entry is the new Crypto & Payments feature and its market-data service**, built on top of that product from Dec. 1:

- **Crypto & Payments on contact cards**: up to 12 methods per card across 21 kinds, including Solana, USDC, USDT, AUDD and CIA on Solana, Bitcoin, Lightning, Ethereum, Monero and Zcash. Each address's format is checked on the device with its network's own checksum, and the result says exactly that: "Address format checked; ownership not verified." For Solana, program-derived addresses (associated token accounts among them) and known token mints are refused as recipients. A token account made from an ordinary key can't be told apart without a blockchain lookup, which Locker doesn't make.
- **Solana Pay transfer requests** built locally (`solana:<wallet>?amount=&spl-token=<mint>`), with exact decimal amounts and the token's own decimals.
- **CoinGecko market data**: a separate, locked-down service fetches prices on a fixed schedule and publishes one shared file. Cards show live prices, 1-hour, 6-hour and 24-hour changes, market cap and liquidity, and convert USD, EUR, GBP, AUD or CAD into the coin.
- **QR codes** drawn on the device, with the coin's icon in the center only where it covers none of the code's function patterns (otherwise plain), checked in tests to decode to the exact payment link.
- **Safety by default:** the full payment warning beside every way to pay; requested amounts and private notes from the card's owner, which the payer still confirms; price freshness limits (2 minutes current, 5 minutes maximum, re-checked when the amount is confirmed); payment details left out of saved or exported contacts unless the person opts in.
- **x402 resource sharing**: store a paid web resource's payment requirements in the encrypted card, with a local dollar estimate and export for an x402 client. Locker never pays or signs.
- **Original icons** in each project's colors, a community market-update formatter for CIA, and translations into 17 languages.

**How it builds on the existing product.** Payment details live inside Locker's existing encrypted contact cards, so they inherit its zero-knowledge sharing (AES-256-GCM on the device, the key only after `#` in the link), expiry, open limits, short links and screen security. The market-data service is a separate, unprivileged process next to the existing server; the server gained one read-only route that serves the validated price file.

**Evidence.** Dated release packages and change inventories record the work: the first package with Crypto & Payments is dated Dec. 6, 2026, followed by packages and file-by-file change inventories on Dec. 6, 7, 9 and 14 (releases 14 through 14i). Dated test records cover the payment core, QR decoding, the market-data service and the browser end-to-end tests (Dec. 6 and 9), and a live CoinGecko check against the real API (Dec. 14). Test records from November 2026 contain no payment, CoinGecko or Solana code. The CHANGELOG lists the feature in the first public release.

Source: `client/payments/` (core), `client/js/payments-ui.js` (interface), `tools/market-data/` (CoinGecko service), `server/market-data-route.js`. Full details: [docs/CRYPTO_PAYMENTS.md](docs/CRYPTO_PAYMENTS.md).

## CoinGecko integration

The service in `tools/market-data/` calls the CoinGecko Pro API with the `x-cg-pro-api-key` header:

| Endpoint | How often | What it drives |
|---|---|---|
| `/simple/price` (13 coins; USD, EUR, GBP, AUD, CAD; market cap, 24-hour change) | every minute | Conversion, price, 24-hour change |
| `/onchain/simple/networks/solana/token_price/{CIA}` (`mcap_fdv_fallback=false`) | every minute | CIA price, market cap (never FDV), liquidity |
| `/coins/markets` (`price_change_percentage=1h`) | every 5 minutes | 1-hour change |
| `/onchain/networks/solana/tokens/multi/{CIA}?include=top_pools` | every 5 minutes | Pool 1-hour and 6-hour change, labeled "top pool" |
| `/onchain/networks/solana/tokens/{CIA}/info` | daily | Mint and freeze authority, top-10 holder share |
| `/key` | hourly | Credit monitoring and a hard monthly budget |

That's about 108,000 requests a month, within the plan's budget, which the service enforces itself (`node tools/market-data/updater.mjs --plan`). Prices stay exact decimal strings end to end, so `0.00001171` is never rounded through floating point. They're shown as `0.0₄1171`, the subscript-zero style traders know.

`/coins/{id}` is used only by `verify-live.mjs`, the operator's one-time check that the registry's tokens match CoinGecko's metadata.

**Scheduled retrieval and local caching.** One service on the Locker server asks for the same fixed catalog on the same schedule, whatever anyone does in Locker, and writes one small shared file, `/public-data/market-prices.json`, replaced atomically. Every Locker page asks its own server for that file on the same once-a-minute schedule (paused while the page is hidden), whether or not payments are used, so a request says nothing about anyone's activity. If a request fails, the previous values stay, with their own timestamps.

**Local calculations.** Conversions between the coin and USD, EUR, GBP, AUD or CAD happen on the device, in exact decimal arithmetic. Prices up to 2 minutes old count as current; from 2 to 5 minutes the page warns; older prices are not used for amounts, and the freshness is checked again when the amount is confirmed.

**Market-informed payment requests.** The card's owner can request an amount in the coin or in USD, EUR, GBP, AUD or CAD, and the payer can type an amount in a currency. Either way the page converts it into the coin with the current price, shows "Estimated value" with the price's age, and fixes the coin amount only after the payer confirms it; the Solana Pay request then carries that exact amount. The estimate is an indicative market price, not an exchange quote.

**Attribution.** "Data by CoinGecko API · Retrieved privately in batches", with CoinGecko linked, appears wherever prices do, and nowhere else.

## Solana integration

- **Addresses:** the recipient address must be a 32-byte key on the ed25519 curve, as Solana Pay requires, checked on the device. Program-derived addresses (including associated token accounts), known program IDs and known token mints are refused before the card is shared. Other token accounts can't be detected without a blockchain lookup, which Locker doesn't make. A passing check means the format is right, not that anyone owns the address.
- **Tokens:** SOL, USDC, USDT, AUDD and CIA on Solana mainnet, and any other SPL token the sender adds by mint. A known token's mint entered as a custom token becomes that token, with its own decimals, restrictions and disclaimer.
- **Payment QR codes:** Solana Pay transfer requests (`solana:<wallet>?amount=&spl-token=<mint>`), built and drawn on the device, with amounts in whole units with at most the mint's decimals and never scientific notation. Each code is checked in tests to decode to the exact payment link.
- **Wallet handoff:** "Open in wallet" passes the `solana:` link to whichever wallet the recipient's device opens for it, or the recipient scans the QR code with their wallet. Support for Solana Pay links varies between wallets, and Locker hasn't been tested with every wallet. Locker never connects to a wallet, signs, sends, confirms or settles anything.
- **SOL conversions:** CoinGecko prices convert currency amounts into SOL and tokens on the device, as above. For CIA, CoinGecko's on-chain endpoints add liquidity, top-pool changes, and mint and freeze authority.
- **Encrypted payment information:** the addresses, amounts and notes travel inside the encrypted card; the server stores ciphertext only.

## Privacy architecture

People benefit from market data without telling the provider anything about their payments:

- Only the separate market-data service contacts CoinGecko, with a fixed catalog of typed requests built from Locker's reviewed asset list (no wallet or address endpoints, nothing a visitor can add). The API key stays on the server, sent only in a request header, never to browsers, the extension, logs or the public price file.
- CoinGecko never receives visitor IP addresses, wallet addresses, contact details, payment amounts, payment requests, individual conversions, Locker identifiers, keys or browser identifiers. Browsers never contact CoinGecko, and there is no fallback that would make them.
- Creating, opening and sharing Lockers never depend on market data. Without prices, everything works except currency conversion and market information.

As the card explains:

> Public market prices are retrieved in shared scheduled batches, independently of your activity. Locker does not contact CoinGecko from your device. Your wallet addresses, contact details, payment amounts and cryptocurrency selections are not sent to CoinGecko. All payment calculations take place on your device. CoinGecko sees the market-data service's public asset requests, not your individual use of Locker. Opening an external link or wallet is a separate action and may disclose information to that service. Cryptocurrency transactions may be publicly observable.

**What it doesn't do:** a payment made afterwards is an ordinary blockchain transaction. Sharing the payment details through Locker keeps them private in transit and on the server; it doesn't make the transaction itself private.

Three tests back this up: the service's upstream transcript is compared with and without heavy client activity (`tools/market-data/updater.test.mjs`); a page's own price requests are compared with and without payments use (`tests/browser/market_refresh_trace.py`); and the browser end-to-end tests record every request and check that none leaves the Locker server and that no address, note or name appears in any of them (`tests/browser/payments_card.py`, and `tests/browser/private_token_payments_e2e.py` with anonymous upload authorization on the split deployment).

**Licensing and terms.** The official PrivacySafe Locker deployment uses CoinGecko under Ivy Cyber's subscription, whose terms cover publishing these prices. For self-hosted servers, market prices are optional and off by default; an operator who chooses CoinGecko in the installer's advanced settings checks their own plan's terms (tools/market-data/README.md).

## Run it

You need Node.js 26 or later. For live prices you also need a CoinGecko Pro API key: registered builders get Analyst access free for the hackathon.

```sh
# 1. Put your key in a file only you can read (keeps it out of shell history and process lists)
install -m 600 /dev/null ~/coingecko.key && ${EDITOR:-nano} ~/coingecko.key

# 2. Start a disposable local Locker with live prices
COINGECKO_KEY_FILE=~/coingecko.key sh tools/demo-local.sh
```

Open http://127.0.0.1:8080/#contact. Without `COINGECKO_KEY_FILE` everything works except currency conversion and market information. Settings are documented in `tools/market-data/.env.example` (placeholders only; the key is never set there). To deploy for real, use `install.sh`; the market-data service is installed off and turned on as described in `tools/market-data/README.md`.

Tests:

```sh
cd client/payments && npm ci --ignore-scripts && npm test && node qr-verify.mjs
cd ../../tools/market-data && node --test updater.test.mjs
```

## Screenshots

Captured by the automated browser test (`tests/browser/payments_card.py`) with **test prices and test addresses**, not live data.

| | |
|---|---|
| ![Adding payment methods, with checks and the CIA disclaimer](docs/hackathon/editor.png) | ![The recipient's view of the card](docs/hackathon/recipient.png) |
| ![Paying: a dollar amount converted and fixed, the QR code, market information](docs/hackathon/btc-pay.png) | ![CIA market information with subscript-zero pricing](docs/hackathon/cia-pay.png) |

## Demo video (under 3 minutes)

Demonstration data only: test receiving addresses marked "Demo only", never real ones, and no functioning sharing links, keys or sharing QR codes on screen. Live CoinGecko prices.

1. **0:00** Introduction: "How do I pay you?" Raw addresses in chats are error-prone and public. Locker shares them encrypted. Disappearing messages & files.
2. **0:15** Open Locker, choose **Share a contact**, type a name. Under **Crypto & Payments**, add **Solana** and paste a test address: "Address format checked; ownership not verified." A token mint is refused.
3. **0:40** Add **USDC on Solana**; request an amount in USD. The card is encrypted on the device; the server stores only ciphertext.
4. **1:00** CoinGecko: on the recipient's device, open the card and its payment details. Type 20 USD: the estimated SOL amount, the price and its age, and "Data by CoinGecko API · Retrieved privately in batches". Confirm to fix the amount.
5. **1:30** Solana: the Solana Pay QR code updates with the exact amount. "Scan with your wallet. Locker does not send or hold funds." Press **Open in wallet**: the wallet opens on its review screen. Stop there and cancel: no transaction is approved, signed or sent.
6. **2:00** Market information on CIA: price, 1h, 6h and 24h changes, market cap, liquidity, mint authority, from CoinGecko's on-chain data.
7. **2:20** Privacy: the browser never contacted CoinGecko; prices come in shared scheduled batches; the payment warning sits beside every way to pay.
8. **2:40** Closing: PrivacySafe Locker. Share without worry. Disappearing messages & files.

## CIA disclaimer

> ⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.

## License

AGPL-3.0-or-later. Market data by [CoinGecko](https://www.coingecko.com/en/api). Locker isn't affiliated with or endorsed by CoinGecko, Solana or any project listed.
