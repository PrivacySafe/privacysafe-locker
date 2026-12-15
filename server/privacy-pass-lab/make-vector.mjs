// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Writes locker-rsa4096-vector.json: one genuine issuance with the pinned library and a
// 4096-bit key (D59), in the field layout of RFC 9578 Appendix A.2, for the policy tests.
//   node make-vector.mjs
import {writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {challenge} from './policy.mjs';
const {publicVerif: p, TokenChallenge} = await import('./vendor/privacypass-ts-0.9.0/lib/src/index.js');
const pair = await p.Issuer.generateKey(p.BlindRSAMode.PSS, {modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1])});
const pkI = new Uint8Array(await p.getPublicKeyBytes(pair.publicKey));
const ch = challenge('issuer.example', 'origin.example', randomBytes(32));
const client = new p.Client(p.BlindRSAMode.PSS);
const request = await client.createTokenRequest(TokenChallenge.deserialize(new Uint8Array(ch)), pkI);
const response = await new p.Issuer(p.BlindRSAMode.PSS, 'issuer.example', pair.privateKey, pair.publicKey).issue(request);
const token = (await client.finalize(response)).serialize();
const hex = (b) => Buffer.from(b).toString('hex');
writeFileSync(new URL('locker-rsa4096-vector.json', import.meta.url), JSON.stringify({pkI: hex(pkI), token_challenge: hex(ch), token_request: hex(request.serialize()), token_response: hex(response.serialize()), token: hex(token)}, null, 1) + '\n');
console.log({pkI: pkI.length, request: request.serialize().length, response: response.serialize().length, token: token.length});
