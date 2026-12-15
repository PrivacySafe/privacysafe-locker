<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 抗量子
description: 點解已儲存檔案嘅加密抵擋到量子攻擊、連線有乜唔同，同埋點揀口令。

Locker 為已儲存嘅檔案用**抗量子**加密。檔案鎖匙永遠唔依賴量子電腦可能破解嘅公開鎖匙密碼學。

## 你嘅檔案：只用對稱鎖匙

每個 Locker 都用 AES-256-GCM。Locker 用 HKDF-SHA-512，由喺你部裝置產生嘅隨機 256 位元秘密衍生加密鎖匙。呢個秘密永遠唔用公開鎖匙交換。標準分享時，佢喺連結 `#` 後面傳送，永遠唔會去到伺服器。

- **Grover 演算法**會加快搜尋對稱鎖匙，大約令佢哋嘅有效強度減半。256 位元鎖匙仍然保留大約 128 位元，遠超實際攻擊能力。
- **Shor 演算法**可以破解 RSA 同橢圓曲線鎖匙交換。Locker 嘅檔案鎖匙兩樣都唔用，所以已儲存嘅 Locker 唔依賴呢啲演算法。

## 連線：支援時用混合鎖匙交換

HTTPS 保護同伺服器嘅連線。網站證書證明伺服器嘅身份，但仲未係後量子。由於近期有人試圖破解或削弱格密碼學，Locker 保護檔案時唔依賴佢。正如 [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) 所講：「the new post-quantum lattice-based algorithms are easier targets.」AES-256-GCM 用一條永遠唔會經過伺服器連線嘅鎖匙保護你嘅檔案。

請睇 [Locker 做法嘅優勢](strengths.html)，了解佢嘅設計點樣應付越嚟越強嘅攻擊，包括更快嘅因數分解。

## 取決於你嘅地方：密語

有冇量子電腦，口令長度都重要。有只有口令連結嘅人可以試下離線估短口令。敏感檔案請用連結加口令，或者揀較長嘅產生口令。

抗量子，唔等於量子安全。冇人預測得到未來所有研究突破。
