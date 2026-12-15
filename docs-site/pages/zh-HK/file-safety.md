<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 檔案安全
description: 了解檔案預覽、只可以下載嘅檔案，同埋針對程式、偽裝檔案同巨集嘅警告。

Locker 接受任何類型嘅檔案。因為名同類型係寄件人揀嘅，所以收件人嘅瀏覽器會檢查，而唔係直接相信。以下所有檢查都喺解密之後喺收件人部裝置進行。乜都唔會傳出去，伺服器亦唔會因此知道任何新嘢。

## 查看同下載

- **{{ui:download}}** 會將檔案當普通位元組儲存。佢唔可以當成帶住 Locker 權限嘅頁面打開。
- **喺頁面入面睇**只限相片（唔包括 SVG）、音訊、影片同純文字。
- **只可以下載：** SVG、網頁、PDF、文件同所有其他檔案類型。Locker 永遠唔會預覽 PDF。

## 檔案名稱

Locker 會移除可能用嚟偽裝檔案名嘅隱形字元同方向控制字元。佢亦會移除控制字元、資料夾分隔符同保留嘅裝置名稱。睇落以 `photo.jpg` 結尾、但其實以 `.exe` 結尾嘅檔案名，會照原樣顯示。Locker 會另外顯示檔案類型。

## 警告

- **程式同指令碼**只可以下載，並會顯示警告。包括 Windows、macOS、GNU/Linux 同 Android 嘅程式同安裝程式、shell 同 PowerShell 指令碼、Office 巨集、瀏覽器同 LibreOffice 擴充功能，同埋會由磁碟執行指令碼嘅已儲存網頁。
- **內容同名唔夾**嘅檔案會顯示警告。Locker 會將檔案開頭嘅位元組同檔案名比較。佢識認常見嘅偽裝，但唔係所有可能嘅偽裝。例如佢認得出其實係 Windows 程式嘅 `.jpg`，或者其實係網頁嘅 `.png`。
- **有巨集嘅文件**會顯示警告。Locker 會檢查檔案嘅目錄，搵 OpenDocument 指令碼同 Office 巨集，但唔會打開或者執行佢哋。呢類檔案可能用普通嘅文件名，所以單睇個名唔夠。

只有信任發送者先好打開呢類檔案。

## 開放格式

Locker 亦會檢查開放同自由格式：OpenDocument（文字、試算表、簡報、繪圖等）、EPUB、Ogg、FLAC、WebM 同 Matroska、WebP、AVIF、JPEG XL、PNG、SVG、OpenRaster，同埋 Krita、GIMP 同 Blender 檔案。音訊同影片預覽視乎瀏覽器。**{{ui:download}}** 可以儲存以上任何格式。

## 舉報 Locker

**{{ui:reportTitle}}** 會喺新分頁打開營運者嘅濫用舉報頁面（Ivy Cyber 嘅 Locker 係 https://ivycyber.com/abuse）。頁面會顯示要放入舉報嘅 Locker 代碼。呢個代碼打唔開 Locker。Locker 本身唔會傳送或者儲存任何舉報。營運者可以用呢個代碼下架 Locker。
