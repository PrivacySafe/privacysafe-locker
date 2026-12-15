<!-- SPDX-FileCopyrightText: 2026 Ivy Cyber LLC -->
<!-- SPDX-License-Identifier: CC-BY-SA-4.0 -->
# Authorization key-consistency monitor

`consistency.mjs` checks that a Locker server gives every visitor the same anonymous upload authorization keys in each 5-minute epoch. It uses only the two public endpoints (`/api/access/upload-token` and `/api/upload/epoch`) and sends no access code, cookie or token.

```
node tools/privacy-pass/consistency.mjs --minutes 15 https://YOUR-HOST/ http://YOUR-ONION.onion/
node tools/privacy-pass/consistency.mjs --minutes 15 --label office --save office.json https://YOUR-HOST/
node tools/privacy-pass/consistency.mjs --compare office.json home.json
```

Exit status 0 only when every sample from both services was valid and consistent; 1 when anything is inconsistent, missing, malformed or unavailable; 2 on a usage error. The summary lists which levels were reached (local agreement, over time, several perspectives, independent observers) and what was not established. See docs/PRIVACY_PASS_DEPLOYMENT.md, "Key consistency".
