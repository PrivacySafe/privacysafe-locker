<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 備忘、相片、錄製同秘密
menu: 工具
description: 喺你部裝置寫有格式嘅備忘、改相、錄聲同錄影，同埋產生秘密。

## 備忘

喺主畫面寫備忘，或者揀 **{{ui:formattedMemo}}** 加標題、清單、連結同預覽。Locker 好似加密檔案咁加密備忘，再以排好版嘅樣俾收件人睇。

## 相片

影一張相或者揀一張。鎖好佢之前，可以用 **{{ui:peEdit}}**：

- **隱藏：** 用畫筆或者方框將某個範圍模糊（預設）、打格仔或者填色。如果瀏覽器支援人樣偵測，就會出現 **{{ui:peFaces}}**。用 **{{ui:peFill}}** 遮住敏感文字。模糊同打格仔有時可以還原。
- 用六種顏色**{{ui:peDraw}}**、加 **{{ui:peText}}**，或者用 **{{ui:peCrop}}**、**{{ui:peAdjust}}**、**{{ui:peRotate}}** 同 **{{ui:peFlip}}**。

Locker 會將你嘅修改套用喺一張新圖片。喺預設開啟嘅 **{{ui:loMetaPhoto}}** 下，佢會試下移除 JPEG、PNG 同 WebP 相片入面支援嘅中繼資料。佢亦會喺加密前試下移除 MP4、MOV、M4A 同 3GP 錄製入面支援嘅位置中繼資料。佢唔可以移除每種格式嘅每項資料。如果移除失敗或者格式唔支援，Locker 會喺傳送原本檔案前先問你。亦請檢查睇得到嘅內容有冇可以識別身份嘅細節。

## 語音同影片

直接喺瀏覽器錄語音備忘同影片。相機同咪高峰只會喺錄製器打開時運作。高頻防護會留意 17.8 kHz 以上嘅隱藏聲音，有啲追蹤訊號會用呢類聲音。偵測到聲音時佢會停止錄製，但認唔出來源。偵測到唔代表一定有追蹤。防護係停止錄製，而唔係喺已儲存嘅檔案移除聲音。

## 秘密

用 **{{ui:makeSecret}}** 喺你部裝置產生密碼、口令、核實代碼、字詞鎖匙同校驗和。佢亦讀得到 PrivacySafe 像素畫碼。除非你放入 Locker 分享，否則乜都唔會離開你部裝置。結果喺你撳之前會一直模糊。

揀一種秘密類型。揀 **{{ui:back}}** 返去清單。你嘅結果會最先出現，有顯示、隱藏或者再產生一個嘅選項。喺 **{{ui:settings}}** 調整秘密。

口令同字詞鎖匙用 [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist)。佢有 2,048 個友善、適合工作場合嘅字詞。秘密工具嘅靈感嚟自 [PrivacySafe Bot](https://privacysafe.bot)。

核實代碼有助確認 Locker 送到想送嘅收件人手上。喺 Locker 入面分享代碼，再喺通話時核對。只有你本身認得對方把聲或者樣，佢先有助確認對方身份。如果有提供，可以用 **{{ui:hrTitle}}** 將加密訊息收埋喺相片或者文字入面（睇[隱藏或揭示](hide-or-reveal.html)）。
