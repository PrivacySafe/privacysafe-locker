<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: 概覽
description: 分享檔案、備忘同聯絡人卡，加密就喺你自己部裝置度完成。

用 PrivacySafe Locker 分享檔案、備忘同聯絡人卡。所有嘢離開之前都會**喺你部裝置加密**。分享完整連結，或者另外要求分開嘅鎖匙、口令，或者兩樣都要。伺服器讀唔到加密資料，Locker 過期時會刪除佢。

Locker 係用嚟**臨時分享，唔係用嚟儲存**。想保留嘅嘢請自己留一份。

## 由呢度開始

| 我想 | 閱讀 |
|---|---|
| 了解 Locker 點樣運作同佢嘅承諾 | [Locker 點樣運作](how-it-works.html)、[我哋嘅承諾](promises.html) |
| 睇私隱與安全概覽同常見問題 | [私隱與安全](privacy-and-security.html) |
| 確切核實佢點樣加密 | [加密點樣運作](encryption.html)同[威脅模型](threat-model.html) |
| 傳送檔案、備忘或者相片 | [入門](get-started.html) |
| 加密語、只准打開一次，或者分開傳送鎖匙 | [分享 Locker](sharing.html) |
| 將嘢傳去身邊嘅手機或者手提電腦 | [本地傳輸](local-transfer.html) |
| 設定、恢復或者終止我嘅存取 | [存取](access.html) |
| 知道服務睇唔睇到啲乜 | [私隱](privacy.html)同[安全](security.html) |
| 運行自己嘅 Locker | [自行寄存](self-hosting.html) |

## Locker 有乜唔同

- **喺你部裝置加密。** Locker 喺你嘅瀏覽器用 AES-256-GCM。喺標準連結入面，鎖匙喺 `#` 後面，瀏覽器唔會將呢部分傳去伺服器。其他分享方式會將秘密分開保管。
- **唔使登記。** 打開 Locker 永遠唔使帳戶。要存取先整到 Locker 嘅地方，就用一次性邀請同四個存取字詞或表情符號。唔使電郵或者密碼。
- **轉眼即逝。** 每個 Locker 都會過期。你揀幾時，或者淨係俾佢打開一次。
- **手機都易用。** Locker 為觸控螢幕、鍵盤同讀屏軟件而設計。有 17 種語言揀。
- **自由軟件。** Locker 係 100% 自由開源軟件（FLOSS），以 GNU AGPL v3 或之後版本授權。任何人都可以檢查、運行同核實程式碼。

## 存取唔等於檔案存取

你嘅存取令你可以**整** Locker，但佢永遠唔會打開檔案。每個 Locker 都用佢自己嘅連結，同你要求嘅分開鎖匙或者口令打開。睇[保安](security.html#access-is-not-file-access)。
