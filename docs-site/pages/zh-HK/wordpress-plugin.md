<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: WordPress 外掛程式
description: 喺 WordPress 管理 Locker 存取。傳送設定電郵、改級別、終止或者替換存取。唔涉及付款，亦唔會接觸檔案。

PrivacySafe Locker 嘅 WordPress 外掛程式令網站可以俾會員 Locker 存取。由網站決定邊個符合資格。外掛程式負責設定存取同傳送邀請電郵。佢喺任何 WordPress 網站都用得，唔使網店外掛程式。付款分開處理。

## 佢做乜

- **建立存取：** 建立一次性邀請，並用電郵傳送設定連結（`#invite=…`）。打開連結只會填入邀請，揀 **{{ui:agContinue}}** 先會用咗佢。Locker 只會收到邀請嘅雜湊值同級別，唔會收到姓名、電郵或者 WordPress ID。電郵會用會員嘅 WordPress 語言。
- **客服操作**喺每個用戶嘅個人資料頁（俾有 *manage_privacysafe_locker* 權限嘅用戶）：重新傳送設定電郵、取消未用嘅邀請、改級別、**終止存取**，或者終止舊存取之後用新邀請**替換存取**。終止存取係永久嘅，需要確認。
- **目前狀態**會喺客服打開個人資料時顯示：邀請待處理、設定中、啟用中、需要設定或者無法核實。如果有人撤銷咗自己嘅存取，狀態會顯示佢已經冇咗。WordPress 唔會收到原因。

喺網站程式碼用 `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );` 批出存取。新登記用戶嘅自動存取預設關閉，只有網站設定咗 `PSL_LOCKER_AUTO_PROVISION_TIER` 先會生效。

## 界限

- 外掛程式代幣可以建立邀請，並檢查、改級別或者終止佢自己建立嘅存取。佢唔可以上載、打開、列出或者刪除 Locker，睇唔到連結或者鎖匙，唔可以列出存取，亦睇唔到用管理工具建立嘅存取。
- Locker 只保留代幣同參照嘅帶鎖匙指紋。WordPress 保留每個用戶目前嘅參照，由 Locker 讀級別但唔儲存，並只係喺傳送電郵之前保留邀請秘密。兩邊都唔會記錄請求，亦唔會保留過往存取嘅歷史。
- 請求用 HTTPS，會核實證書，亦唔會跟隨轉址。失敗或者冇回應嘅請求永遠唔會當成存取已終止。遲到嘅回應冇辦法移除較新嘅存取。

## 設定

1. 喺 Locker 伺服器運行 `privacysafe-locker-admin provision-token`。將印出嗰行放入 `server.conf` 再重新啟動。
2. 喺 `wp-config.php` 設定 `PSL_LOCKER_API_BASE`（`https://YOUR-LOCKER/api/provision`）、`PSL_LOCKER_API_TOKEN` 同 `PSL_LOCKER_SITE_URL`（`https://YOUR-LOCKER`）。
3. 啟用外掛程式。管理員會攞到呢個權限。按需要批俾客服人員。

解除安裝會移除外掛程式嘅關聯同權限。現有存取會保持有效，直到喺 Locker 終止。
