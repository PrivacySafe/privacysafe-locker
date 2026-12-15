<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Frequently asked questions
menu: FAQ
description: Quick answers about access, links, passphrases, limits, phones, Tor and privacy.

## Using Locker

### Do I need an account?

No. Anyone can open a Locker without an account. On servers that require access to create Lockers, use an access code and four Access Words or Emojis. You can also set up an optional recovery phrase. No email or password needed. See [Access](access.html).

### How do I get access?

Select **{{ui:agSeePlans}}** and choose a plan, or ask your Locker operator. You'll receive a setup email. Open the link and select **{{ui:agContinue}}**, or choose **{{ui:agHaveInvite}}** and paste your invitation. See [Get started](get-started.html#get-access).

### Can I change my plan?

Yes. Give support your **{{ui:refLabel}}**, found in **{{ui:settings}}**. The code alone can't open anything, so it's safe to share with support. See [Plans](plans.html).

### Can I end my access myself?

Yes, at any time. Use the revocation code from setup. Choose **{{ui:rvLink}}** on the access screen. Revocation is immediate and permanent. Shared files are unaffected. Revoking access doesn't cancel billing. Contact support for that. See [Access](access.html).

### Who can open a Locker I send?

Anyone with the complete link. A passphrase or separate key adds another secret. Consider **{{ui:loViewOnce}}**. See [Sharing](sharing.html).

### How long does a Locker last?

Until its expiry or open limit. Set both when you select **{{ui:lockIt}}**. Locker then deletes the encrypted data.

### Can I delete a Locker early?

Yes. On the device that made it, select **{{ui:deleteNow}}** under **{{ui:more}}**.

### How big can a file be?

100 MB by default. Your limit appears on the home screen. See [Plans](plans.html).

### Is it safe to send the link in a chat app?

Link previews can't use up an open. The encrypted file isn't downloaded until someone selects **{{ui:openBtn}}**. Anyone who reads the chat can still see the link. For sensitive files, add a passphrase and send it separately.

### What if I lose the link or forget the passphrase?

The server never receives links' keys or passphrases, so nobody can recover them for you. Create a new Locker.

### Does it work on my phone?

Yes. Use any modern mobile browser without installing anything. Scanning camera codes requires a browser with a QR reader, such as Chrome on Android.

### Can I use it in another language, or in light or dark?

Yes. Choose from 17 languages using the globe in the header. Locker follows your device's theme by default. Choose Light or Dark under **{{ui:thAppearance}}** in **{{ui:settings}}**. See [Languages and accessibility](languages-accessibility.html).

## Privacy and security

### Can PrivacySafe or the server read my files?

No. Locker encrypts files on your device. In a standard link, the key follows `#`, which browsers don't send to the server. See [How the encryption works](encryption.html).

### What does the server know about me?

As little as possible. The application keeps no names, emails, accounts or IP addresses. It stores encrypted Lockers, rounded sizes and expiry times. See [Privacy](privacy.html).

### Could someone guess a Locker's link?

A standard link contains a random 256-bit secret, making guessing impractical. Passphrase-only links are as strong as their passphrase.

### Is Locker safe from future quantum computers?

Stored files use symmetric encryption (AES-256). Their keys never use public-key exchange. This is designed to resist quantum attacks. A weak passphrase is still weak.

### Does Locker work over Tor?

Yes, including onion addresses. Tor Browser blocks Nearby; camera codes and ordinary Lockers work.

### Does my access open my files?

No. Your access code and Access Words or Emojis let you create Lockers. To open one, you need its link and any passphrase.

### What should I do if someone learns my Access Words or Emojis?

Use your recovery phrase to choose new ones, end your access with your revocation code, or contact support with your access code. None of these can open any Locker. For your privacy, access and billing are managed separately. Revoking access doesn’t cancel billing. Contact support to cancel billing or request replacement access.

## Running Locker

### Is Locker free software?

Yes. PrivacySafe Locker is 100% Free/Libre and Open Source Software (FLOSS), licensed under the GNU AGPL version 3 or later. See [License](license.html).

### Can I run my own Locker?

Yes. See [Self-hosting](self-hosting.html) and [Administration](administration.html).

### Where do I report a problem?

Bugs at [psafe.ly/bugs](https://psafe.ly/bugs); security issues privately to security@privacysafe.net. Never include a Locker link, key or passphrase.
