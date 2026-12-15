<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 自行托管
description: 使用 nginx 或 Apache 安装并运行你自己的 Locker，可选配 Tor。

PrivacySafe Locker 是 100% 自由开源软件（FLOSS），采用 GNU AGPL v3 或更高版本许可。运行你自己的服务器吧。

## 要求

你需要一台全新的服务器，运行 Ubuntu 24.04 或 26.04 LTS、Debian 13 或 Debian unstable，或 Trisquel 12。为你的域名及其 `www.` 别名设置 DNS 记录。开放 80 和 443 端口，并确保可以 SSH 访问。也支持 Docker。

## 安装

```bash
sudo ./install.sh
```

输入你的主域名（例如 `privacysafe.example`）。选择是否提供 `www.` 别名，它会重定向到主域名。输入用于接收证书通知的邮箱地址。安装程序在做任何改动前会先检查服务器，若检查失败就会停止。它会安装并验证所有内容，然后显示洋葱地址。无人值守安装和其他选项请参见源代码中的 `deploy/FRESH_OS_INSTALL.md`。引导式设置共有九个简短步骤：部署方式、服务方案、网站地址和网页服务器、HTTPS、Tor、公开联系信息、滥用防护、安全更新，以及在安装任何内容之前对每项更改的确认。短链接默认开启。在第 3 步中，您可以填写自己拥有的短域名，让链接更短；它只会跳转到您的 Locker，通过 onion 访问的用户始终获得 onion 链接。市场价格为可选项，在高级设置中配置。最后它会检查一切确实可用，而不仅仅是在运行。

新安装默认是免费的 **TEST** 部署，对所有人开放：每个 Locker 25 MB，最长保留 3 天。选择 **PRODUCTION**（`--production`）可启用邀请制访问、套餐和匿名上传授权。

## 它会设置什么

- **Locker** 以服务账户运行。它把加密的 Locker 存放在数据目录内一个随机命名的私有文件夹中（默认 `/var/lib/privacysafe-locker`；用 `--data-dir` 更改，用 `--prefix` 指定应用位置）。安装程序只创建一次该文件夹，它从不改名。
- **nginx 或 Apache**，加固为仅 TLS 1.3、HSTS、严格的安全标头，并**关闭访问日志**。拒绝未知主机名和直接的 IP 地址。
- **一个 Tor 洋葱站点**，覆盖整个 Locker，并向 Tor Browser 声明。
- **证书**来自 Let's Encrypt，自动续期。
- **更新**：安装程序会先更新所有软件包。nginx 和 tor 来自各自的项目。安全更新会自动安装，包括 Node.js 的更新。
- **清理**过期的 Locker。
- **滥用防护**：对向网站发起洪泛的来源进行短暂的自动屏蔽（只在内存中，从不记录日志），以及你自己设置的屏蔽。见源代码中的 `docs/ABUSE_PROTECTION.md`。

## 配置

在 `server.conf` 中设置保留期、文件大小、速率限制、短链接、访问、方案以及与 WordPress 的连接。该文件还设置帮助指南的地址，以及为 Tor 访客提供的链接网站洋葱地址。参见源代码中的 `docs/CONFIGURATION.md`。

通过 SSH 用 `privacysafe-locker-admin` 管理服务器。参见[管理](administration.html)。

## 获取源代码

源代码位于 [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker)，采用 GNU AGPL v3 或更高版本许可。

## Nearby（实验性）

Nearby 处于测试阶段，默认开启。如需关闭，请在服务器配置中设置 `"nearby": {"enabled": false}` 并重启服务器。个人也可以在本地传输中关闭它。洋葱服务从不提供 Nearby。
