<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: 概览
description: 分享文件、备忘和联系人卡片，加密就在你自己的设备上完成。

用 PrivacySafe Locker 分享文件、备忘和联系人卡片。所有内容在离开设备前都会**在你的设备上加密**。分享完整链接，或额外要求单独的密钥、口令或两者兼有。服务器无法读取加密数据，并会在 Locker 过期时删除它。

Locker 用于**临时分享，而不是存储**。想保留的内容请自己留一份副本。

## 从这里开始

| 我想要 | 阅读 |
|---|---|
| 了解 Locker 如何运作以及它的承诺 | [Locker 如何运作](how-it-works.html)、[我们的承诺](promises.html) |
| 查看隐私与安全概览和常见问题 | [隐私与安全](privacy-and-security.html) |
| 确切核实它如何加密 | [加密如何运作](encryption.html)和[威胁模型](threat-model.html) |
| 发送文件、备忘或照片 | [入门](get-started.html) |
| 添加口令、只允许打开一次，或单独发送密钥 | [分享 Locker](sharing.html) |
| 把东西发送到身边的手机或笔记本 | [本地传输](local-transfer.html) |
| 设置、恢复或终止我的访问 | [访问](access.html) |
| 了解服务能看到和看不到什么 | [隐私](privacy.html)和[安全](security.html) |
| 运行自己的 Locker | [自行托管](self-hosting.html) |

## Locker 的不同之处

- **在你的设备上加密。** Locker 在浏览器中使用 AES-256-GCM。在标准链接中，密钥位于 `#` 之后，浏览器不会把这部分发给服务器。其他分享方式会把机密分开保管。
- **无需注册。** 打开 Locker 从不需要账户。在创建 Locker 需要访问的地方，使用一次性邀请和四个访问词语或表情符号。无需邮箱或密码。
- **转瞬即逝。** 每个 Locker 都会过期。你可以选择何时过期，或只允许打开一次。
- **手机上也简单。** Locker 为触屏、键盘和读屏软件而设计。提供 17 种语言。
- **自由软件。** Locker 是 100% 自由开源软件（FLOSS），采用 GNU AGPL v3 或更高版本许可。任何人都可以检查、运行和核验代码。

## 访问不等于文件访问

你的访问让你可以**创建** Locker，但它从不打开文件。每个 Locker 都用自己的链接，以及你要求的单独密钥或口令来打开。参见[安全](security.html#access-is-not-file-access)。
