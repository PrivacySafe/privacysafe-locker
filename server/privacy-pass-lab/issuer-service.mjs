// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// AUD-070 issuer role: verifies current access, debits the allowance and signs blinded
// requests. Signing keys live only in this process's memory; the only thing it
// publishes is the public epoch manifest. It never sees tokens, uploads or Locker IDs.
import {createIssuer} from './library.mjs';
import {fromIssuer, publish} from './epoch-manifest.mjs';
import {TTL, DEFAULT_CLASSES_PER_DOUBLING} from './policy.mjs';
export async function startIssuer({ceiling, perDoubling = DEFAULT_CLASSES_PER_DOUBLING, issuer, origin, authorizeDebit, manifestDir, ttl = TTL}) {
  let epoch = null, digest = null;
  async function rotate() {
    const lab = await createIssuer({ceiling, perDoubling, issuer, origin, authorizeDebit, ttl, clock: () => Date.now()});
    const m = fromIssuer(lab, {issuer, origin, ttl});
    epoch = {lab, challenge: lab.redemption.challenge().toString('base64url'), window: {not_before: m.not_before, not_after: m.not_after}}; digest = publish(manifestDir, m);
    return digest;
  }
  await rotate();
  return Object.freeze({rotate, digest: () => digest,
    directory: () => ({mode: 'private-token', issuer, origin, challenge: epoch.challenge, manifest_window: epoch.window,
      classes: epoch.lab.redemption.directory().map(({cap, spki}) => ({cap, key: spki.toString('base64url')}))}),
    // A stale challenge never debits a new epoch.
    issue: async (session, cap, challengeB64, request) => challengeB64 === epoch.challenge && epoch.lab.redemption.live() ? epoch.lab.issue(session, cap, request) : null});
}
