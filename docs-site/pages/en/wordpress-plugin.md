<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: WordPress plugin
description: Manage Locker access in WordPress. Send setup emails, change tiers, end or replace access. No payments or file access.

The PrivacySafe Locker WordPress plugin lets websites give members Locker access. The website decides who qualifies. The plugin sets up access and sends the invitation email. It works on any WordPress site without a commerce plugin. Payments stay separate.

## What it does

- **Create access:** Create a one-time invitation and send a setup link by email (`#invite=…`). Opening the link only fills in the invitation. Selecting **{{ui:agContinue}}** uses it. Locker receives only the invitation hash and tier, not a name, email or WordPress ID. The email uses the member's WordPress language.
- **Support actions** on each user's profile (for users with the *manage_privacysafe_locker* capability): resend setup emails, cancel unused invitations, change tiers, **expire access** or **replace access** with a fresh invitation after ending the old access. Expiring access is permanent and requires confirmation.
- **Current status** appears when support opens a profile: invitation pending, setup in progress, active, setup required or unable to verify. If someone revokes their own access, the status reflects that it's gone. WordPress doesn't receive the reason.

Grant access in website code with `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. Automatic access for new registrations is off by default. It applies only if the site sets `PSL_LOCKER_AUTO_PROVISION_TIER`.

## Boundaries

- The plugin token can create invitations and check, change the tier of or end access it created. It can't upload, open, list or delete Lockers, see links or keys, list access or see access created with the admin tool.
- Locker keeps only keyed fingerprints of the token and references. WordPress keeps each user's current reference, reads the tier from Locker without storing it and keeps the invitation secret only until it sends the email. Neither side logs requests or keeps a history of past access.
- Requests use HTTPS with certificate validation and no redirects. Failed or unanswered requests never count as ended access. A late response can't remove newer access.

## Set up

1. On the Locker server, run `privacysafe-locker-admin provision-token`. Put the printed line in `server.conf` and restart.
2. In `wp-config.php`, set `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` and `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Activate the plugin. Administrators receive the capability. Grant it to support staff as needed.

Uninstalling removes the plugin's associations and capability. Existing access stays active until ended in Locker.
