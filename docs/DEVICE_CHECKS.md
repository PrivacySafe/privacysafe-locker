<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Device and browser checks (by hand)

Checks that need real phones, wallets or browsers that the automated release suite can't run. Use a test deployment, test files and test receiving addresses, never real ones. Record for each run: date, device model, operating system and browser versions, pass or fail per step. Record no real file names, pairing codes, links, addresses or IP addresses. A step not done is recorded as not done.

## 1. Firefox, Safari and Tor Browser (about 20 minutes per browser)

The release suite runs in Chromium. Repeat these in current Firefox (GNU/Linux or Windows), Safari (macOS and iOS) and Tor Browser (desktop, over the onion address too):

1. Open the site. The home screen appears, with no errors and no requests to other sites (network panel; in Tor Browser, check the address bar stays on the onion address).
2. Lock a short memo and a 5 MB photo with the default settings. Copy the link.
3. Open the link in a second private window: the memo and photo open; the photo has no location data.
4. Lock and open a 100 MB file. Note the time and whether the browser stays responsive.
5. Lock a memo with a passphrase; open it with a wrong passphrase (refused), then the right one.
6. Make a contact card with a Bitcoin and a Solana payment method; open it; check the payment warning shows beside every way to pay and the QR code appears.
7. With access on: sign in with a test access code and upload (anonymous upload authorization). The upload works; if Locker can't get a token, the upload stops with an error and never sends the access code with the file.
8. Switch to the other theme and to Arabic: the page mirrors right to left and stays readable.

## 2. Nearby (Beta), two devices (about 30 minutes per pair)

Full method and measurements: NEARBY_VALIDATION.md; how pairing works: LOCAL_TRANSFER.md. Minimum pass for the release, on the clearnet address (Nearby is never offered on the onion address):

1. Pairs: an Android phone (Chrome) with a desktop (Chrome), and an iPhone (Safari) with a desktop. Same Wi-Fi network.
2. Sender: choose two files (one photo, one 50 MB file) and create the pairing codes. Receiver: Receive, start the camera, scan all offer codes, then show the answer codes. Sender: Scan answer.
3. Compare all eight emojis on both devices. Expected: identical. Then the files transfer; the receiver saves both and they open.
4. Repeat in the other direction. Then reject one offer, and cancel one transfer halfway. Expected: nothing partial is kept.
5. Turn Wi-Fi off on one device mid-transfer. Expected: a clear failure and no partial file.
6. A browser without a built-in QR reader (`BarcodeDetector`, often Safari and Firefox) must say so instead of failing. Record which browsers could scan.

## 3. Wallet interoperability (about 15 minutes per wallet)

Locker builds standard payment links and QR codes and hands them to an external wallet; it is not a wallet, payment processor or transaction service, and it never connects to a wallet. Support for these links differs between wallets, so each wallet you mention publicly must be checked here first. Use synthetic payment requests and test addresses you control. No funded wallet is needed: nothing is signed, approved or broadcast, and no cryptocurrency is spent, on any network including test networks. Suggested: Phantom, Solflare and Backpack (Solana), one Bitcoin wallet, one Lightning wallet, one Ethereum wallet.

1. On a desktop, open a test contact card with a payment method for the wallet's network and press **Pay**. Enter an amount in the coin and press **Use**.
2. Scan the QR code with the wallet on a phone. Expected: the wallet shows the same address (compare every character with the card) and the same amount and token. For Solana tokens, the token must be the right mint, not SOL.
3. On the phone, open the card link and press **Open in wallet**. Expected: the wallet opens with the same request; if it doesn't open, record "link not supported" (Locker still shows the address to copy).
4. Stop at the wallet's transaction review or confirmation screen and cancel there. Never approve, sign or send. On that screen, check the address (every character), the network, the token (for Solana tokens, the right mint), the amount and its decimal places against the card and the payment link Locker showed.
5. Record per wallet and version: QR read (yes or no), link opened (yes or no), address, network, amount, decimals and token correct on the review screen (yes or no).

Only claim support for a wallet after it passed steps 2 and 3.
