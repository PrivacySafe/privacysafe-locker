<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 管理
description: 通过 SSH 使用管理工具管理邀请、访问、方案、限制和清理。

没有网页管理界面。请通过 SSH 连接，并以服务账户运行管理工具：

```bash
privacysafe-locker-admin COMMAND [options]
```

访问相关命令会与正在运行的服务器通信。它们会提示你输入访问码，而不是在命令行中接收。`revoke` 命令会要求确认。删除命令在你加上 `--execute` 之前只做预览。只有在服务器停止时才使用 `--offline`。命令只改变当前状态，不记录日志，也不保留历史。

## 邀请与访问

| 命令 | 作用 |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | 创建一次性邀请。只显示一次；只保存其哈希。由此产生的访问不会过期。 |
| `invite-cancel` | 取消未使用的邀请 |
| `access-status` | 是否存在以及所属方案 |
| `tier-set --tier T` | 更改方案，不重置用量 |
| `revoke` | 永久终止访问并删除其记录。核实购买后输入 REVOKE 确认。 |
| `maintenance` | 清理过期邀请和中断的操作 |

## 限制

| 命令 | 作用 |
|---|---|
| `limits-policy` | 显示四种方案和服务器限制 |
| `limits-show` | 当前生效的限制和剩余额度 |
| `limits-set --uploads N --bytes N --max-file N` | 为某个访问设置自定义限制 |
| `limits-clear` | 恢复为方案限制 |
| `allowance-reset` | 立即恢复全部额度 |

## Locker 与举报

Locker 会自动删除过期内容。你可以用工具删除超过指定天数的 Locker，也可以下架被举报的 Locker（用其代码执行 `disable`）。工具无法查出是谁创建的，因为这类信息不会被保存。

## WordPress 插件

用 `provision-token` 为 [WordPress 插件](wordpress-plugin.html)创建令牌。Locker 只显示一次。请求只在几分钟内被接受，且不会保存。

## 加密货币与付款的市场价格

联系人卡片中的货币换算使用公开价格。安装程序会设置一个单独的价格服务，默认关闭。启用方法：

1. 把你的 CoinGecko API 密钥保存到 `/etc/privacysafe-locker/coingecko.key`，仅 root 可读。先用 `sudo install -m 0400 /dev/null` 创建该文件，再用 `sudoedit` 编辑。这样密钥不会进入 shell 历史记录。
2. 运行一次：`sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`。它会检查你的方案、额度以及 CIA 和 AUDD 代币的公开信息。
3. 在 `/etc/privacysafe-locker/market-data.env` 中设置 `MD_TRANSPORT=subscription`。只有在 CoinGecko 书面确认你可以发布此数据源时，才添加 `MD_PUBLISH_CONFIRMED=yes`。然后运行 `sudo systemctl enable --now privacysafe-locker-market-data`。

该服务按固定时间表请求固定的资产列表，每月约 108,000 次请求。严格的月度预算限制用量。它不会向 CoinGecko 发送任何关于你成员的信息。没有它，Locker 的其他功能也都能用。详情见 `tools/market-data/README.md`。

## 维护与检查

| 命令 | 作用 |
|---|---|
| `doctor` | 只读检查文件夹权限、索引和历史文件；不含客户数据 |
| `privacy-audit` | 只读检查隐私设置。不验证你的主机、代理或备份。 |
| `defense-audit` | 显示速率限制和上传可用空间 |
| `temp-cleanup` | 删除超过 24 小时的未完成上传 |
| `purge-older DAYS` | 预览会删除哪些超过 DAYS 天的 Locker；加上 `--execute --confirm-all` 才会删除 |

运行 `privacysafe-locker-admin help` 查看完整的命令和选项列表。
