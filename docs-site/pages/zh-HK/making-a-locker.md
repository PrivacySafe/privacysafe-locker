<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 逐個畫面整 Locker
menu: 整 Locker
description: 逐步了解主畫面、鎖好佢嘅步驟同完成畫面上嘅每個選項。

逐個了解每個畫面同佢嘅選項。想快速入門，請睇[快速開始](get-started.html)。

## 主畫面

| 按鈕 | 作用 |
|---|---|
| **{{ui:tileMemo}}** | 輸入或者貼上備忘，或者拖入檔案，然後 **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | 任何檔案，最大為 **{{ui:settings}}** 顯示嘅大小 |
| **{{ui:recStart}}** | **{{ui:capVideo}}** 或 **{{ui:capVoice}}**（支援嘅裝置仲有 **{{ui:capPhoto}}**） |
| **{{ui:tileContact}}** | 聯絡人卡 |
| **{{ui:tileSecret}}** | 密碼、密語、代碼同校驗和（[工具](tools.html)） |
| **{{ui:ltTitle}}** | 傳去身邊嘅裝置（[本地傳輸](local-transfer.html)） |

你亦可以將檔案拖入頁面，或者揀 **{{ui:paste}}**。用 **{{ui:formattedMemo}}** 可以加標題、清單同預覽。Locker 唔會儲存草稿。你離開未傳送嘅內容前，瀏覽器會先問你。如果伺服器要存取碼，會請你打開存取（[存取](access.html)）。

## 語音備忘同影片

用 **{{ui:recStart}}** 喺瀏覽器錄語音備忘或者影片。錄嘅時候可以揀聲線。**{{ui:vcLower}}**、**{{ui:vcHigher}}** 同 **{{ui:vcRobot}}** 可以偽裝你把聲。**{{ui:vcRadio}}**、**{{ui:vcChipmunk}}**、**{{ui:vcGiant}}** 同 **{{ui:vcCave}}** 係玩嘅。Locker 只會錄低改咗之後嘅聲。如果偽裝啟動唔到，就乜都唔會錄。偽裝會令人難啲認出你，但唔係冇可能。轉 app 時錄製會停止。

## 鎖上步驟

你會見到揀咗嘅內容同簡短摘要。揀 **{{ui:change}}** 睇晒所有選項。

### 過期時間

揀一段時間，或者揀 **{{ui:loChoose}}** 指定確實日期同時間（連 **{{ui:loZone}}**）。以伺服器嘅上限為準。

### 可以打開幾多次

可以唔限次數打開，或者喺伺服器上限之內設定次數。用唔到嘅 Locker 可能已經過期、到咗上限或者已經刪除。佢永遠唔會講邊個打開過。

### 只睇一次

**{{ui:loViewOnce}}** 打開一次之後會自己刪除。你亦可以揀 2、3、5 或 10 次。

### 短連結

**{{ui:loShort}}** 會產生較短嘅連結。鎖匙仍然喺 `#` 後面。睇[分享](sharing.html#short-links)。

### 隱藏相片同檔案資料

**{{ui:loMetaPhoto}}** 預設開啟。佢會移除支援相片嘅位置同相機資料。如果移除唔到，Locker 會喺傳送原本相片（仍然加密）之前先問你。亦請檢查睇得到嘅畫面。

### 加密語

用 **{{ui:ppAdd}}** 嘅話，收件人要有連結*同*口令。用 **{{ui:ppNewWords}}** 或 **{{ui:ppEmoji}}** 產生一個。然後揀：

- **{{ui:ppModeBoth}}**（最強），或者
- **{{ui:ppModeOnly}}**（連結入面冇鎖匙；請用長口令抵擋離線估）。

請分開分享口令。Locker 搵唔返佢。

揀 **{{ui:lockIt}}**。你部裝置會加密內容，只上載加密資料。

## 完成畫面

- **連結**，你揀 **{{ui:spShow}}** 之前會一直隱藏。揀 **{{ui:copy}}** 就可以唔顯示都複製到。
- **{{ui:sendIt}}** 會打開手機嘅分享選單。
- **{{ui:shMoreWays}}**：**{{ui:qrBtn}}**、用唔同 app 分享連結同鎖匙嘅 **{{ui:spSeparately}}**，同將連結收埋喺相片嘅選項。
- **{{ui:more}}**：**{{ui:mmPreview}}**、**{{ui:download}}**、**{{ui:deleteNow}}** 同其他選項。
- 到期時間同剩低嘅打開次數。

轉 app 時，Locker 會再隱藏秘密。

## 離開之後

呢部裝置會保留只用嚟刪除嘅鎖匙，等你之後可以用 **{{ui:deleteNow}}**。揀 **{{ui:vwForgetBtn}}** 就會移除呢個記錄。Locker 唔會保留連結、解密鎖匙或者內容。
