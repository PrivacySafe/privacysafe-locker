<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
# SPDX and REUSE-style headers

Use SPDX identifiers wherever the file format supports comments without affecting behavior.

<!-- REUSE-IgnoreStart -->

## Software

JavaScript / TypeScript / Java / Kotlin / Rust / C / C++:

```text
// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
```

Shell / Python / YAML (when comments are permitted):

```text
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
```

HTML / XML:

```html
<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: AGPL-3.0-or-later
-->
```

CSS:

```css
/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
```

## Documentation

Documentation in this repository (Markdown guides, the documentation site pages) is licensed under Creative Commons Attribution-ShareAlike 4.0 International:

```text
<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
```

## Sounds

Interface sounds are dedicated to the public domain (`CC0-1.0`) and are recorded in `REUSE.toml`, since audio files cannot carry comments.

## Third-party files

Do not replace an upstream SPDX identifier merely to make the repository uniform. Preserve the upstream license and copyright notice. If the file is modified, add a separate modification notice only when appropriate.

Generated files, lockfiles, vendored code, binaries, media, fonts, and files that cannot safely carry comments should be documented with `REUSE.toml`, `.reuse/dep5`, `NOTICE`, or an equivalent machine-readable mechanism rather than being modified blindly.

<!-- REUSE-IgnoreEnd -->
