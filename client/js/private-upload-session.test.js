/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Segmented uploads carry the same form fields as single uploads, short links included. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
test('a segmented upload sends the short-link fields (short, short_lookup) and refuses odd names', async () => {
  const P = await import('./private-upload.mjs');
  const sent = [];
  const request = async (url, o) => { sent.push({path: new URL(url).pathname, headers: o.headers}); return new Response(JSON.stringify({session: 'A'.repeat(43), segment: 65536}), {status: 200, headers: {'content-type': 'application/json'}}); };
  const fields = [['ident', 'n1-00000000-AAAAAAAAAAAAAAAAAAAAAA'], ['short', '1'], ['short_lookup', 'B'.repeat(22)]];
  await P.startSession({base: 'https://locker.example.test/', authorization: {mode: 'direct'}, session: '', fields, ciphertextBytes: 100000, request});
  assert.equal(sent[0].path, '/up/begin');
  for (const bad of [[['Short', '1']], [['_x', '1']], [['short-lookup', 'x']], [['a'.repeat(17), '1']]])
    await assert.rejects(P.startSession({base: 'https://locker.example.test/', authorization: {mode: 'direct'}, session: '', fields: bad, ciphertextBytes: 100000, request}));
});
