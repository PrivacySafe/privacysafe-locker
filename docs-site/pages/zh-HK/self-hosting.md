<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 自行託管
description: 用 nginx 或 Apache 安裝同運行你自己嘅 Locker，加唔加 Tor 都得。

PrivacySafe Locker 係 100% 自由開源軟件（FLOSS），以 GNU AGPL v3 或之後版本授權。運行你自己嘅伺服器啦。

## 要求

你需要一部全新伺服器，運行 Ubuntu 24.04 或 26.04 LTS、Debian 13 或 Debian unstable，或者 Trisquel 12。為你嘅網域同佢嘅 `www.` 別名設定 DNS 記錄。開放 80 同 443 埠，並確保可以用 SSH 存取。亦支援 Docker。

## 安裝

```bash
sudo ./install.sh
```

輸入你嘅主網域（例如 `privacysafe.example`）。揀係咪提供 `www.` 別名，佢會轉去主網域。輸入用嚟收證書通知嘅電郵地址。安裝程式改動任何嘢之前會先檢查伺服器，有檢查唔過就會停。佢會安裝同核實晒所有嘢，然後顯示洋蔥地址。無人值守安裝同其他選項，請睇原始碼入面嘅 `deploy/FRESH_OS_INSTALL.md`。引導式設定有九個簡短步驟：部署方式、服務方案、網站地址同網頁伺服器、HTTPS、Tor、公開聯絡資料、濫用防護、安全更新，同埋喺安裝任何嘢之前檢視每一項改動。短連結預設開啟。喺第 3 步，你可以填寫自己擁有嘅短網域，令連結更短；佢只會轉去你嘅 Locker，經 onion 訪問嘅人一定會收到 onion 連結。市場價格係可選嘅，喺進階設定入面設定。最後佢會檢查所有嘢真係用得到，唔止係喺度運行。

新安裝預設係免費嘅 **TEST** 部署，對所有人開放：每個 Locker 25 MB，最長保留 3 日。揀 **PRODUCTION**（`--production`）就可以用邀請制存取、方案同匿名上載授權。

## 佢會設定乜

- **Locker** 用服務帳戶運行。佢將加密 Locker 存喺資料目錄入面一個隨機命名嘅私人資料夾（預設 `/var/lib/privacysafe-locker`；用 `--data-dir` 更改，用 `--prefix` 指定應用程式位置）。安裝程式只會建立一次呢個資料夾，佢永遠唔會改名。
- **nginx 或 Apache**，加固為只用 TLS 1.3、HSTS、嚴格嘅保安標頭，並**關閉存取記錄**。唔認識嘅主機名稱同淨係 IP 地址都會被拒。
- **一個 Tor 洋蔥網站**，覆蓋成個 Locker，並向 Tor Browser 宣告。
- **證書**嚟自 Let's Encrypt，自動續期。
- **更新**：安裝程式會先更新所有套件。nginx 同 tor 嚟自佢哋自己嘅項目。保安更新會自動安裝，包括 Node.js 嘅更新。
- **清理**過期嘅 Locker。
- **濫用防護**：對大量發送請求嘅來源作短暫自動封鎖（只存喺記憶體，永不記錄日誌），同埋你自己設定嘅封鎖。見原始碼入面嘅 `docs/ABUSE_PROTECTION.md`。

## 設定

喺 `server.conf` 設定保留期、檔案大小、速率限制、短連結、存取、計劃同 WordPress 連接。呢個檔案亦設定說明指南嘅地址，同為 Tor 訪客提供嘅連結網站洋蔥地址。睇原始碼入面嘅 `docs/CONFIGURATION.md`。

經 SSH 用 `privacysafe-locker-admin` 管理伺服器。睇[管理](administration.html)。

## 攞原始碼

原始碼喺 [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker)，以 GNU AGPL v3 或之後版本授權。

## Nearby（實驗性）

Nearby 仲係測試版，預設開啟。要關閉，請喺伺服器設定入面設定 `"nearby": {"enabled": false}`，再重新啟動伺服器。個人亦可以喺本地傳送關閉佢。洋蔥服務永遠唔會提供 Nearby。
