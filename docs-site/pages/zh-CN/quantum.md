<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 抗量子
description: 为什么已存储文件的加密能抵御量子攻击、连接有何不同，以及如何选择口令。

Locker 对已存储的文件使用**抗量子**加密。文件密钥从不依赖量子计算机可能破解的公钥密码学。

## 你的文件：只用对称密钥

每个 Locker 都使用 AES-256-GCM。Locker 用 HKDF-SHA-512，从在你设备上生成的随机 256 位机密派生加密密钥。这个机密从不使用公钥交换。在标准分享中，它在链接里位于 `#` 之后，从不到达服务器。

- **Grover 算法**会加快对称密钥的搜索，大约使其有效强度减半。256 位密钥仍保留约 128 位，远超实际攻击能力。
- **Shor 算法**可以破解 RSA 和椭圆曲线密钥交换。Locker 的文件密钥两者都不用，因此已存储的 Locker 不依赖这些算法。

## 连接：在支持时使用混合密钥交换

HTTPS 保护与服务器的连接。网站证书证明服务器的身份，但目前还不是后量子的。由于近期有人尝试破解或削弱基于格的密码学，Locker 在文件保护上不依赖它。正如 [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) 所说：“the new post-quantum lattice-based algorithms are easier targets.” AES-256-GCM 用一个从不经过服务器连接的密钥保护你的文件。

请参见[Locker 方法的优势](strengths.html)，了解其设计如何应对不断进步的攻击，包括更快的因数分解。

## 取决于你的地方：口令

无论有没有量子计算机，口令长度都很重要。拿到仅口令链接的人可以尝试离线猜测较短的口令。对于敏感文件，请使用链接加口令，或选择更长的生成口令。

抗量子，不等于量子安全。没人能预测未来所有的研究突破。
