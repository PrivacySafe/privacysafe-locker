<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 管理
description: 經 SSH 用管理工具管理邀請、存取、計劃、限制同清理。

冇網頁管理介面。請經 SSH 連線，用服務帳戶運行管理工具：

```bash
privacysafe-locker-admin COMMAND [options]
```

存取指令會同運行緊嘅伺服器溝通。佢哋會提示你輸入存取碼，而唔係喺指令列接收。`revoke` 指令會要求確認。刪除指令喺你加 `--execute` 之前只會預覽。伺服器停咗先好用 `--offline`。指令只會改變目前狀態，唔會記錄，亦唔會保留歷史。

## 邀請同存取

| 指令 | 作用 |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | 建立一次性邀請。只顯示一次；只保留雜湊值。得出嘅存取唔會過期。 |
| `invite-cancel` | 取消未用嘅邀請 |
| `access-status` | 有冇存在同屬於邊個計劃 |
| `tier-set --tier T` | 改計劃，唔會重設用量 |
| `revoke` | 永久終止存取並刪除佢嘅記錄。核實購買之後輸入 REVOKE 確認。 |
| `maintenance` | 清理過期邀請同中斷咗嘅操作 |

## 限制

| 指令 | 作用 |
|---|---|
| `limits-policy` | 顯示四個計劃同伺服器嘅限制 |
| `limits-show` | 生效中嘅限制同剩低幾多 |
| `limits-set --uploads N --bytes N --max-file N` | 為某個存取設自訂限制 |
| `limits-clear` | 返回計劃嘅限制 |
| `allowance-reset` | 即刻補返全部額度 |

## Locker 同舉報

Locker 會自動移除過期嘅項目。你可以用工具移除超過指定日數嘅 Locker，亦可以下架被舉報嘅 Locker（用佢嘅代碼執行 `disable`）。工具查唔到係邊個整嘅，因為呢啲資料冇儲存。

## WordPress 外掛程式

用 `provision-token` 為 [WordPress 外掛程式](wordpress-plugin.html)建立代幣。Locker 只會顯示一次。請求只喺幾分鐘內接受，而且唔會儲存。

## 加密貨幣與付款嘅市場價格

聯絡人卡嘅貨幣換算用公開價格。安裝程式會設定一個獨立嘅價格服務，預設關閉。啟用方法：

1. 將你嘅 CoinGecko API 鎖匙存喺 `/etc/privacysafe-locker/coingecko.key`，只有 root 可以讀。用 `sudo install -m 0400 /dev/null` 建立檔案，再用 `sudoedit` 編輯。咁鎖匙就唔會留喺 shell 歷史。
2. 運行一次：`sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`。佢會檢查你嘅計劃、額度，同 CIA 同 AUDD 代幣嘅公開資料。
3. 喺 `/etc/privacysafe-locker/market-data.env` 設定 `MD_TRANSPORT=subscription`。只有 CoinGecko 書面確認你可以發佈呢個資料源，先好加 `MD_PUBLISH_CONFIRMED=yes`。然後運行 `sudo systemctl enable --now privacysafe-locker-market-data`。

服務會按固定時間表查詢一份固定嘅資產清單，每月大約 108,000 次請求。嚴格嘅每月預算會限制用量。佢唔會將你會員嘅任何資料傳俾 CoinGecko。冇佢，Locker 其他功能都照用得。詳情睇 `tools/market-data/README.md`。

## 維護同檢查

| 指令 | 作用 |
|---|---|
| `doctor` | 唯讀檢查資料夾權限、索引同歷史檔案；冇客戶資料 |
| `privacy-audit` | 唯讀檢查私隱設定。唔會核實你嘅主機、代理或者備份。 |
| `defense-audit` | 顯示速率限制同上載可用嘅空間 |
| `temp-cleanup` | 移除超過 24 小時嘅未完成上載 |
| `purge-older DAYS` | 預覽會刪除邊啲超過 DAYS 日嘅 Locker；加 `--execute --confirm-all` 先會刪除 |

運行 `privacysafe-locker-admin help` 睇完整嘅指令同選項清單。
