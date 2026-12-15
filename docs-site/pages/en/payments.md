<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Crypto and payments
menu: Crypto & Payments
description: Privately share cryptocurrency receiving addresses and other payment details in encrypted contact cards.

## Add payment methods to your card

Select **Share contact**, open **Crypto & Payments**, then choose **Add payment method**. Pick a method and paste your receiving address. Add an optional label, such as "Tips". You can add up to 12 methods.

Locker checks address formats and supported checksums on your device. It can catch common typos and network mismatches before you share ("This looks like an Ethereum address"). Format checks don't establish ownership, so verify the address yourself.

Supported methods include Bitcoin, Lightning, Bitcoin Cash, Monero, Zcash (shielded and transparent), Litecoin, Dogecoin, Ethereum, Solana, Cardano, XRP, USDC and USDT on Ethereum or Solana, AUDD, CIA, other Solana tokens and x402 payment requests. You can also describe another payment method.

Your payment details travel inside the encrypted contact card.

`✓ Bitcoin: address format checked; ownership not verified.`

**Request an amount or add a note:** Both stay inside the encrypted card. The payer still confirms the amount in their wallet.

**Include payment information:** Off by default. Turning it on reveals payment addresses in saved contacts, copied text and exports. These addresses may become outdated.

## Pay someone from their card

Open the contact card and select **Pay** next to a payment method:

1. Optionally enter an amount in the cryptocurrency, USD, EUR, GBP, AUD or CAD. Locker converts currency amounts on your device. Check the price and timestamp, then select **Use** to fix the amount.
2. Scan the QR code with your wallet app or select **Open in wallet**.
3. Before approving payment, check the full address, network and amount in your wallet. Checking only the first and last characters isn't enough.

Locker hides the address and QR code when you switch away from the page.

> **Important:** Cryptocurrency payments are generally irreversible. Before sending, verify the asset, network, receiving address, amount, invoice, and any required memo or destination tag. Sending unsupported tokens, using the wrong network, or providing incorrect or outdated payment information may result in permanent loss of funds.
>
> PrivacySafe Locker does not process, authorize, monitor, or reverse cryptocurrency payments. Always verify payment details independently and review the transaction in your wallet before approving it.

## Prices and your privacy

Public market prices are retrieved in shared scheduled batches, independently of your activity. Locker does not contact CoinGecko from your device. Your wallet addresses, contact details, payment amounts and cryptocurrency selections are not sent to CoinGecko. All payment calculations take place on your device.

CoinGecko sees the market-data service’s public asset requests, not your individual use of Locker. Opening an external link or wallet is a separate action and may disclose information to that service. Cryptocurrency transactions may be publicly observable.

## Good to know

- Locker never holds funds, signs transactions or checks balances.
- Share a paid web resource as an x402 entry. Copy its details into a compatible x402 client. Locker never makes the payment.
- CIA always shows its disclaimer, exactly as written:

> ⚠️ Disclaimer: This coin was named after John Kiriakou by fans and is not administered or controlled by him, Ivy Cyber LLC, or PrivacySafe Foundation, Inc. All investments carry risk. This is not financial or investment advice.
