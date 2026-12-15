/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
// This public repository never depends on, or points to, private development material, and is
// maintainable without any AI service: no references to private folders or handoff notes, and
// AI product names appear only in the AI-agent blocklists that keep such agents out.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (['node_modules', '.git', 'dist'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out); else if (/\.(js|mjs|py|sh|md|json|html|css|conf|template|toml|txt|example|yml)$/.test(e.name)) out.push(p);
  }
  return out;
}
const BLOCKLISTS = /ai-agent-names\.json$|robots\.txt$|nginx[^/]*\.conf\.(example|template)$|ai-exclusion|test_nginx_ai_edge|release-boundary\.test\.js$/;
test('no public file references private material or handoff notes', () => {
  for (const f of files(root)) {
    if (f.endsWith('release-boundary.test.js')) continue;
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /CLAUDE_HANDOFF|INTERNAL_README|CLASSIFICATION_MANIFEST|\/private\/(audits|development-notes|test-evidence)/, path.relative(root, f));
  }
});
test('AI product names appear only in the AI-agent blocklists', () => {
  for (const f of files(root)) {
    if (BLOCKLISTS.test(f)) continue;
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /\b(Claude|ChatGPT|Anthropic|OpenAI)\b/, path.relative(root, f));
  }
});
