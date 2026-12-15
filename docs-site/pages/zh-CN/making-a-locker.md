<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 逐屏创建 Locker
menu: 创建 Locker
description: 逐步了解主屏幕、上锁步骤和完成屏幕上的每个选项。

逐一了解每个屏幕及其选项。快速入门请参见[快速入门](get-started.html)。

## 主屏幕

| 按钮 | 作用 |
|---|---|
| **{{ui:tileMemo}}** | 输入或粘贴备忘，或拖入文件，然后 **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | 任何文件，最大为 **{{ui:settings}}** 中显示的大小 |
| **{{ui:recStart}}** | **{{ui:capVideo}}** 或 **{{ui:capVoice}}**（在支持的设备上还有 **{{ui:capPhoto}}**） |
| **{{ui:tileContact}}** | 联系人卡片 |
| **{{ui:tileSecret}}** | 密码、口令、代码和校验和（[工具](tools.html)） |
| **{{ui:ltTitle}}** | 发送到身边的设备（[本地传输](local-transfer.html)） |

你也可以把文件拖到页面上，或选择 **{{ui:paste}}**。使用 **{{ui:formattedMemo}}** 可添加标题、列表并预览。Locker 不保存草稿。离开未发送的内容前，浏览器会先询问。如果服务器需要访问码，会提示你打开访问（[访问](access.html)）。

## 语音备忘和视频

用 **{{ui:recStart}}** 在浏览器中录制语音备忘或视频。录制时可以选择声音。**{{ui:vcLower}}**、**{{ui:vcHigher}}** 和 **{{ui:vcRobot}}** 可以伪装你的声音。**{{ui:vcRadio}}**、**{{ui:vcChipmunk}}**、**{{ui:vcGiant}}** 和 **{{ui:vcCave}}** 是娱乐效果。Locker 只录下变声后的声音。如果变声无法启动，就不会录下任何内容。伪装会增加辨认难度，但并非无法辨认。切换应用时录制会停止。

## 锁定步骤

你会看到所选内容和简短摘要。选择 **{{ui:change}}** 查看全部选项。

### 过期时间

选择一个时长，或选择 **{{ui:loChoose}}** 指定确切的日期和时间（含 **{{ui:loZone}}**）。以服务器的上限为准。

### 可打开次数

允许不限次数打开，或在服务器上限内设置次数。不可用的 Locker 可能已过期、达到上限或已被删除。它从不透露是谁打开的。

### 只看一次

**{{ui:loViewOnce}}** 打开一次后会自行删除。你也可以选择 2、3、5 或 10 次。

### 短链接

**{{ui:loShort}}** 会生成更短的链接。密钥仍位于 `#` 之后。参见[分享](sharing.html#short-links)。

### 隐藏照片和文件信息

**{{ui:loMetaPhoto}}** 默认开启。它会从受支持的照片中移除位置和相机信息。如果无法移除，Locker 会在发送原图（仍然加密）之前先询问。也请检查可见的画面。

### 添加口令

使用 **{{ui:ppAdd}}** 时，收件人需要链接*和*口令。用 **{{ui:ppNewWords}}** 或 **{{ui:ppEmoji}}** 生成一个。然后选择：

- **{{ui:ppModeBoth}}**（最安全），或
- **{{ui:ppModeOnly}}**（链接中不含密钥；请使用长口令以抵御离线猜测）。

请单独分享口令。Locker 无法找回它。

选择 **{{ui:lockIt}}**。你的设备会加密内容，只上传加密数据。

## 完成界面

- **链接**，在你选择 **{{ui:spShow}}** 之前保持隐藏。选择 **{{ui:copy}}** 可在不显示的情况下复制。
- **{{ui:sendIt}}** 会打开手机的分享菜单。
- **{{ui:shMoreWays}}**：**{{ui:qrBtn}}**、用于通过不同应用分享链接和密钥的 **{{ui:spSeparately}}**，以及把链接藏进照片的选项。
- **{{ui:more}}**：**{{ui:mmPreview}}**、**{{ui:download}}**、**{{ui:deleteNow}}** 及其他选项。
- 过期时间和剩余打开次数。

切换应用时，Locker 会再次隐藏机密。

## 离开之后

本设备会保留仅用于删除的密钥，方便你之后使用 **{{ui:deleteNow}}**。选择 **{{ui:vwForgetBtn}}** 可移除这条记录。Locker 不保留链接、解密密钥或内容。
