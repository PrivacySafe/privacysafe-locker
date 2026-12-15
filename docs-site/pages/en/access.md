<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Your access code
menu: Access
description: Set up, recover or end your Locker access. Learn about invitations, Access Words or Emojis, recovery phrases and support.

You never need an access code to open a Locker. Some servers require one to **create** Lockers. No accounts, emails or passwords.

Paste codes as they are. Capitalization, spaces and dashes don't matter.

New to Locker? **{{ui:agSeePlans}}** shows the available plans. Purchase a plan or get access through your organization. You'll receive an email with a one-time setup link.

## Set up access from an invitation

1. Open your setup link and select **{{ui:agContinue}}**. Opening the link alone changes nothing. Or choose **{{ui:agHaveInvite}}** and paste your invitation.
2. Choose **{{ui:agWords}}** or **{{ui:agEmojis}}**. Add a second check for extra protection.
3. Save your **access code** (`PSF-XXXX-XXXX-XXXX`), four Access Words or Emojis, and **revocation code** (`PSR-…`). You'll see them only once.
4. Select **{{ui:agSaved}}** to activate your access.

Invitations work once and expire after a set time (7 days by default). Your access has no expiration date. It lasts until you or support end it. If setup stops before you finish, ask for a new invitation. You can't reuse the old one.

## Your recovery phrase

Locker next offers a 24-word recovery phrase, generated on your device. It's optional (**{{ui:rcSkip}}**) and available only during setup. Use it if you lose your access code or Access Words or Emojis.

- Shown **once**. Locker never stores the words. Even support can't see them.
- Write the words down in order and keep them private. Anyone with them can take over your access.
- Locker asks for four words to check your copy.

The phrase contains 256 random bits, making guessing impractical even for quantum computers. Locker keeps only a one-way fingerprint.

## Recover your access

On the access screen, choose **{{ui:rcUse}}** and enter your 24 words. Locker checks for typos on your device. Choose new Access Words or Emojis. Your access code and plan stay the same, and sessions on other devices end.

For your privacy, access and billing are managed separately. Revoking access doesn’t cancel billing. Contact support to cancel billing or request replacement access.

## Open your access on any device

Enter your access code. Then select your four Access Words or Emojis from each grid of 32. **{{ui:agRemember}}** (off by default) stores only your access code.

Locker doesn't reveal which part is wrong. After five failed attempts, access pauses for 15 minutes. Further attempts can lead to longer pauses.

## End your access yourself

On the access screen, choose **{{ui:rvLink}}**. Enter your revocation code and confirm. Your access ends immediately and permanently. Shared files are unaffected. This code can only end access, never open it. Keep it separate from your Access Words or Emojis.

Access and billing are separate for your privacy. Locker doesn't notify support or billing. **Revoking doesn't cancel billing**. Email support afterward to request replacement access or cancel billing.

## If someone else learns your Access Words or Emojis

Use your recovery phrase to choose new Access Words or Emojis. This ends sessions on your other devices. You can also revoke access or contact support (**{{ui:stSupport}}** in **{{ui:settings}}**; support@ivycyber.com for Ivy Cyber). Your access code alone can't open anything, so you can share it with support.

Support also handles plans, renewals, cancellations and refunds outside the app. Access lasts until you or support end it.

## How strong is it?

Choosing 4 of 32 gives about 15 bits of strength per check, which is weak on its own. Pauses and limits slow online guessing. Someone could also trigger pauses to temporarily block your access. Add a second check for sensitive work.

## Access is not file access

Your access code lets you create Lockers. It never opens files, even your own. Only the Locker's link and any passphrase can do that. See [Security](security.html).
