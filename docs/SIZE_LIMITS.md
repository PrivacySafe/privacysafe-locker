<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Displayed limits and encrypted upload ceilings

All sizes are binary. The configured plaintext ceiling for a displayed size N is N times its unit plus one unit (for GB, plus 107,374,182 bytes). The encrypted ceiling is paddedSize(plaintext ceiling) + 24 + 4096 + 16 + 16 * ceil(paddedSize / 1048576). The PSF four-byte disk marker and multipart transport overhead are separate.

The minimum padded payload is 262,144 bytes, then eight size classes per doubling. The profile is mandatory and never reduced to fit. The default 100 MB configuration permits 105,906,176 plaintext bytes and 109,057,704 encrypted HTTP file bytes. The tier maximum ciphertext size matches this ceiling, capped by the server configuration. Overall tier byte budgets are unchanged and charge actual encrypted bytes. Custom maxFile values are ciphertext limits.

The encrypted ceiling may not exceed 2 GiB. Because padding rounds up to a class, the largest plaintext under that guard is 1920 MiB: anything larger pads to 2 GiB and its overhead takes it past the guard. The installer refuses a displayed size that would cross it, and the server never advertises a plaintext limit that does not fit its encrypted ceiling after padding (`size-policy.js` plainFor). The 2 GiB guard is a configuration guard, not a mobile performance guarantee. Web/proxy and client boundary tests remain necessary.
