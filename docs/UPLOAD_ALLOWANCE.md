<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
# Upload allowance

Every Locker service has service plans: Free, Starter, Plus, Max and Pro, with PrivacySafe's recommended values below. A free (TEST) service enforces the Free plan for each browser session and adds a server-side, per-address secondary threshold (docs/ABUSE_PROTECTION.md, "Free-service protection"). When access is required, each grant has an upload allowance from its plan (Starter by default) that refills over time, fully over the plan's allowance period. It stops anyone, including someone scripting the API directly, from using Locker for bulk automated uploads.

Every value is the operator's to change: in the guided installer (step 2, "Service plans": 1 Use recommended defaults, 2 Customize service plans), in the advanced installer, and after installation with `sudo privacysafe-locker-admin configure` (docs/CONFIGURATION.md, "Service plans").

## What is stored

One sealed current balance per grant, if not full, with integer credit units and a shared 15-minute refill epoch. No upload identifiers, per-transfer timestamps, file identifiers, names, recipients, IP addresses or histories. Active reservations exist only in memory. Ordinary administration reveals no individual balances or activity.

## How it is enforced

- Before accepting upload data, durably debit one upload and reserve a conservative byte allowance. Count actual received ciphertext, including framing and padding.
- On completion, refund only unused reserved bytes exactly once. Failed uploads still consume an attempt. A crash does not refund outstanding reservations; support may reset an allowance.
- All refill boundaries are shared; 96 intervals refill the budget over 24 hours. Clock rollback cannot repeat credited intervals. Corrupt records fail closed, and support can reset or burn access.
- Synchronous mutations use an in-memory guard under exclusive filesystem ownership. No per-grant filesystem lock remains. Termination discards reservations, removes the balance and prevents later settlement from recreating it.
- The server enforces actual ciphertext limits. An independently generated file identifier is never included in the balance.

## What people see

The home screen shows one line about the person's own allowance, such as "Free · 4 of 6 uploads remaining" or "Pro · Unlimited uploads". It opens "Your plan": the plan's name, uploads and data left in this allowance period (two progress bars; the upload bar is left out for an unlimited plan), the largest upload, the default and longest expiry, uploads at once, and when the allowance refills. Near file selection, the expiry choice and the Lock button, Locker shows the limit that applies there ("Up to 3 days", "2 uploads left"). Colors follow the brand palette in light and dark: amber when about 20% is left (and for Free at 2 and then 1 upload left), a stronger warning below 10%, and a notice when the allowance is used up ("Free allowance reached") or uploads are temporarily restricted ("Uploads temporarily restricted"). The words used are "Your plan", "Service access" and "Usage": there is no account, sign-in history or activity list.

- Free (TEST): the count lives only in that browser session's storage (sessionStorage) and refills in the same 15-minute steps; the server keeps no per-person count (the secondary per-address threshold is separate, in memory, and never shown as a balance).
- With access: `/api/access/status` returns the person's own current balance to their own session only. The server holds the current balance, never a history, and administration never lists balances.
- The expiry choices are built from the plan in effect: its default (24 hours recommended) is preselected and nothing past its longest retention is offered. Changing a plan never shortens a Locker that already exists: it keeps the expiry it was created with.

## Plans (tiers)

Each access grant has a plan (also called its tier). Allowances refill at shared 15-minute boundaries, fully over the plan's allowance period (24 hours recommended; any whole number of quarter hours from 1 hour to 30 days). This is not a strict rolling-window maximum. Bytes are encrypted bytes as received by the server, padding and container overhead included. All sizes are binary (MiB and GiB; the app shows MB and GB): Pro is 50 GiB.

Recommended defaults:

| Plan | Uploads per 24 hours | Data per 24 hours | Largest upload | Default expiry | Longest expiry | Uploads at once |
|---|---:|---:|---:|---:|---:|---:|
| Free | 6 | 150 MiB | 25 MiB | 24 hours | 3 days | 1 |
| Starter | 24 | 1 GiB | 100 MiB | 24 hours | 7 days | 1 |
| Plus | 64 | 4 GiB | 100 MiB | 24 hours | 14 days | 2 |
| Max | 128 | 10 GiB | 100 MiB | 24 hours | 21 days | 3 |
| Pro | Unlimited | 50 GiB | 100 MiB | 24 hours | 30 days | 4 |

"Unlimited" is stored as the word `unlimited`, never as a large number, and an unlimited plan is never charged an upload count: its data allowance, largest upload, uploads at once and the service-wide limits still apply. Every plan defaults to unlimited opens (up to 9,999 when a sender sets a number).

Both limits apply; whichever is reached first pauses uploads.

### Storage this can use

Longer expiries keep more on disk. The most one person can keep stored at once is about their data allowance times the number of allowance periods in the longest expiry: Free 450 MiB, Starter 7 GiB, Plus 56 GiB, Max 210 GiB and Pro 1.5 TiB with the recommended values. The installer's review and `privacysafe-locker-admin configure` show this figure for the plans the server enforces. Size storage for the people you expect, not for the worst case of every one of them; the service-wide storage thresholds (70% warning, 80% elevated, 85% new uploads wait, 90% emergency; `ddos.storage_*_percent`) and `--max-store-gb` keep a full disk from ever being reached, and `privacysafe-locker-admin doctor` reports the current use. Nothing is ever stored permanently: every Locker is deleted at its expiry. The byte allowance includes padding, so the byte limit can be reached before the upload-count limit. The default per-file ciphertext ceiling accommodates the padded advertised plaintext limit.

## Custom limits for one grant

Staff can give any single grant its own limits (uploads, bytes, largest ciphertext file) without touching anyone else's, and remove them to return to the tier. Limits are read on the server for the grant the signed upload token names; nothing a browser sends can choose or raise them. Custom limits are bounded (no zero, negative or unlimited values; a single file never larger than the byte allowance) and can never exceed the server's own `maximum_file_size`, which must be raised in `server.conf` first for a bespoke contract.

- Lowering a limit takes effect at once: what's left is capped at the new size.
- Raising a limit or a tier never hands back allowance already used; it refills at the new rate.
- An upload already in progress keeps its in-memory reservation.
- Ending access (revocation code or `revoke`) deletes its limits and allowance with it.

Grants are identified by their reference, `PSF-XXXX-XXXX-XXXX`: a non-secret code derived from the grant's random identifier, shown in Settings. It reveals nothing about the person and can't be used to sign in, and no reference-to-grant map is stored (the admin tool finds the grant by checking grants).

Each grant's tier and custom limit live in `<grant id>.limits` next to its other current records. No administrative change date or audit history is stored. The tier describes a configured policy, not a record of use.

## Settings

The plans themselves are `service_plans` in `server.conf` (docs/CONFIGURATION.md). Under `access.quota`: `enabled` and `default_tier` (for grants without a tier; Starter unless set). Uploads at once now come from each plan's `concurrent_uploads`; an older `access.quota.concurrent` is used only when a configuration has no `service_plans`. The installer sets `default_tier` with `--default-tier` and turns allowances off with `--no-upload-allowance`. Older `bytes`, `uploads` and `refill_hours` settings are ignored (with a warning at startup); use tiers and custom limits instead.

## Admin commands

```
node server/locker-admin.js CONFIG limits-policy
node server/locker-admin.js CONFIG limits-show
node server/locker-admin.js CONFIG tier-set --tier Pro
node server/locker-admin.js CONFIG limits-set --uploads unlimited --bytes 100000000000 --max-file 100000000
node server/locker-admin.js CONFIG limits-clear
```

Destructive commands require explicit confirmation; no administrative activity history is written. Run the tool as the service account over SSH; there is no web interface for any of this. `allowance-reset` gives a grant its full allowance back.

## Not supported

- Multiple serving processes sharing mutable storage are not supported.

## Limits of this design

- It is a refilling budget, not a strict "at most 1 GB in any 24 hours": someone who waits can upload a little more as it refills.
- A server operator with the access secret can read a member's current balance. That is the unavoidable cost of per-member limits; it is kept to a balance, never a history.
- Without required access (free instances) there are no grants: the Free allowance is kept by the browser (a person can clear it), and the server's per-address secondary threshold is the enforcement (docs/ABUSE_PROTECTION.md).
- With anonymous upload authorization (Privacy Pass, docs/UNLINKABLE_AUTHORIZATION.md) the storage service cannot tell plans apart without making tokens linkable to a plan. There, each plan's longest expiry is applied by the app and the service-wide ceiling (the longest expiry of any enforced plan) by the server; with direct grant authorization and on free services the server enforces each plan's own limit.
- An optional stricter rolling 24-hour window (counts in hourly buckets) is not built; the refilling budget is the default by design.
