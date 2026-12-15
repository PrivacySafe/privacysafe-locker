<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: WordPress 插件
description: 在 WordPress 中管理 Locker 访问。发送设置邮件、更改等级、终止或替换访问。不涉及付款，也不接触文件。

PrivacySafe Locker 的 WordPress 插件让网站可以为会员提供 Locker 访问。由网站决定谁符合条件。插件负责设置访问并发送邀请邮件。它适用于任何 WordPress 网站，无需电商插件。付款与此分开。

## 它做什么

- **创建访问：** 创建一次性邀请，并通过邮件发送设置链接（`#invite=…`）。打开链接只会填入邀请，选择 **{{ui:agContinue}}** 才会使用它。Locker 只收到邀请的哈希和等级，不会收到姓名、邮箱或 WordPress ID。邮件使用会员的 WordPress 语言。
- **客服操作**位于每个用户的个人资料页（适用于拥有 *manage_privacysafe_locker* 权限的用户）：重新发送设置邮件、取消未使用的邀请、更改等级、**终止访问**，或在终止旧访问后用新邀请**替换访问**。终止访问不可恢复，需要确认。
- **当前状态**会在客服打开个人资料时显示：邀请待处理、设置中、已启用、需要设置或无法验证。如果有人撤销了自己的访问，状态会显示该访问已不存在。WordPress 不会收到原因。

在网站代码中用 `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );` 授予访问。新注册用户的自动访问默认关闭，只有在网站设置了 `PSL_LOCKER_AUTO_PROVISION_TIER` 时才生效。

## 边界

- 插件令牌可以创建邀请，并检查、更改等级或终止它自己创建的访问。它无法上传、打开、列出或删除 Locker，看不到链接或密钥，无法列出访问，也看不到用管理工具创建的访问。
- Locker 只保存令牌和引用的带密钥指纹。WordPress 保存每个用户当前的引用，从 Locker 读取等级但不保存，并且只在发送邮件前保留邀请机密。双方都不记录请求，也不保留过去访问的历史。
- 请求使用 HTTPS，并验证证书，不跟随重定向。失败或无响应的请求从不视为访问已终止。迟到的响应无法移除较新的访问。

## 设置

1. 在 Locker 服务器上运行 `privacysafe-locker-admin provision-token`。把输出的那一行写入 `server.conf` 并重启。
2. 在 `wp-config.php` 中设置 `PSL_LOCKER_API_BASE`（`https://YOUR-LOCKER/api/provision`）、`PSL_LOCKER_API_TOKEN` 和 `PSL_LOCKER_SITE_URL`（`https://YOUR-LOCKER`）。
3. 启用插件。管理员会获得该权限。按需授予客服人员。

卸载会移除插件的关联和权限。现有访问会保持有效，直到在 Locker 中终止。
