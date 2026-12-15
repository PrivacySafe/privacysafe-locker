/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('./contact-avatar.js');

test('the same name always gives the same picture; Another moves on', () => {
  assert.deepStrictEqual(A.design('Alex Rivera', 0), A.design('  ALEX   RIVERA ', 0), 'case and spaces do not matter');
  assert.notDeepStrictEqual(A.design('Alex Rivera', 0), A.design('Alex Rivera', 1));
  assert.deepStrictEqual([0, 1, 2, 3].map((v) => A.design('x', v).style), ['initials', 'pattern', 'rings', 'initials']);
  assert.notDeepStrictEqual(A.design('Alex Rivera', 1).cells, A.design('Sam Lee', 1).cells);
});

test('initials work in any script and from an email address', () => {
  assert.strictEqual(A.initials('Alex Rivera'), 'AR');
  assert.strictEqual(A.initials('alex.rivera@example.org'), 'AR');
  assert.strictEqual(A.initials('曾 小明'), '曾小');
  assert.strictEqual(A.initials('أحمد'), 'أ');
  assert.strictEqual(A.initials(''), '?');
});

test('colors are valid hues and the pattern is a mirrored 5 x 5 grid', () => {
  for (let v = 0; v < 20; v++) { const d = A.design('seed' + v, v); assert.ok(d.hues.every((h) => h >= 0 && h < 360)); assert.strictEqual(d.cells.length, 15); }
});
