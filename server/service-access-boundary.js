/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Access administration commands (the WordPress plugin -> Locker). They administer service access
 * only: no command, field or answer reaches files, keys, locators or customer identities. This
 * module validates ONLY these commands; it does not validate file encryption. */
'use strict';
const TIER = new Set(['Starter', 'Plus', 'Max', 'Pro']);
const SCHEMAS = Object.freeze({
  '/session': [],
  '/invitations': ['epoch', 'nonce', 'invitation_verifier', 'invitation_expires_at', 'tier'],
  '/invitations/cancel': ['epoch', 'nonce', 'management_ref'],
  '/invitations/abandon': ['epoch', 'nonce', 'invitation_verifier'],
  '/access/status': ['epoch', 'nonce', 'management_ref'],
  '/access/tier': ['epoch', 'nonce', 'management_ref', 'tier'],
  '/access/expire': ['epoch', 'nonce', 'management_ref']
});
const MREF = /^[A-Za-z0-9_-]{43}$/;
const HEX = /^[a-f0-9]{48,128}$/;
const SHA256 = /^[a-f0-9]{64}$/;
function timestamp(s) {
  if(typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)) return false;
  return Number.isFinite(Date.parse(s)) && new Date(s).toISOString().replace('.000Z', 'Z') === s;
}
function validateCommerceCommand(path, payload) {
  const names = SCHEMAS[path];
  if(!names || !payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new TypeError('Unsupported service command');
  const actual = Object.keys(payload).sort();
  if(actual.length !== names.length || actual.some((n,i)=>n!==[...names].sort()[i]))
    throw new TypeError('Invalid service command fields');
  if(names.includes('tier') && !TIER.has(payload.tier)) throw new TypeError('Invalid service tier');
  if(names.includes('idempotency_ref') && !HEX.test(payload.idempotency_ref) && !SHA256.test(payload.idempotency_ref))
    throw new TypeError('Invalid idempotency reference');
  if(names.includes('management_ref') && !MREF.test(payload.management_ref)) throw new TypeError('Invalid management reference');
  if(path !== '/session' && (!/^[A-Za-z0-9_-]{22}$/.test(String(payload.epoch)) || !/^[A-Za-z0-9_-]{43}$/.test(String(payload.nonce)))) throw new TypeError('Invalid session');   // checked against this process by provisioning.js
  if(path === '/invitations' && (!SHA256.test(payload.invitation_verifier) || !timestamp(payload.invitation_expires_at)))
    throw new TypeError('Invalid invitation command');
  if(path === '/invitations/abandon' && !SHA256.test(payload.invitation_verifier)) throw new TypeError('Invalid invitation command');
  // Copy only validated scalar fields. No recipient, file, locator, fragment, content, customer
  // information, key or cryptographic material is accepted.
  return Object.freeze(Object.fromEntries(names.map(n=>[n,payload[n]])));
}
module.exports = { validateCommerceCommand, SCHEMAS };
