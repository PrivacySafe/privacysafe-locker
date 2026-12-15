<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 备忘、照片、录制和机密
menu: 工具
description: 在你的设备上撰写格式化备忘、编辑照片、录制语音和视频，以及生成机密。

## 备忘

在主屏幕上写备忘，或选择 **{{ui:formattedMemo}}** 添加标题、列表、链接并预览。Locker 像加密文件一样加密备忘，并以排好版的形式显示给收件人。

## 照片

拍一张照片或选一张。上锁之前，可以用 **{{ui:peEdit}}**：

- **隐藏：** 用画笔或方框对某个区域进行模糊（默认）、像素化或填充。如果浏览器支持人脸检测，会出现 **{{ui:peFaces}}**。用 **{{ui:peFill}}** 隐藏敏感文字。模糊和像素化有时可以被还原。
- 用六种颜色**{{ui:peDraw}}**，添加 **{{ui:peText}}**，或使用 **{{ui:peCrop}}**、**{{ui:peAdjust}}**、**{{ui:peRotate}}** 和 **{{ui:peFlip}}**。

Locker 会把你的编辑应用到一张新图片上。在默认开启的 **{{ui:loMetaPhoto}}** 下，它会尝试移除 JPEG、PNG 和 WebP 照片中受支持的元数据。它还会在加密前尝试移除 MP4、MOV、M4A 和 3GP 录制内容中受支持的位置元数据。它无法移除每种格式中的每一项信息。如果移除失败或格式不受支持，Locker 会在发送原文件之前先询问。也请检查可见内容中是否有能识别身份的细节。

## 语音和视频

直接在浏览器中录制语音备忘和视频。相机和麦克风只在录制器打开时工作。高频防护会监听 17.8 kHz 以上的隐藏音调，一些追踪信标会使用这类音调。检测到音调时它会停止录制，但无法识别来源。检测到并不证明存在追踪。防护是停止录制，而不是从已保存的文件中去除音调。

## 秘密

用 **{{ui:makeSecret}}** 在你的设备上生成密码、口令、验证码、词语密钥和校验和。它还能读取 PrivacySafe 像素画码。除非你把内容放进 Locker 分享，否则什么都不会离开你的设备。结果在你点按之前保持模糊。

选择一种机密类型。选择 **{{ui:back}}** 返回列表。你的结果会最先显示，并带有显示、隐藏或再生成一个的选项。在 **{{ui:settings}}** 中调整机密。

口令和词语密钥使用 [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist)。它包含 2,048 个友好、适合工作场合的词语。机密工具的灵感来自 [PrivacySafe Bot](https://privacysafe.bot)。

验证码可以帮助确认 Locker 送到了目标收件人手中。把验证码放进 Locker 分享，然后在通话中核对。只有在你已经认识对方的声音或长相时，它才有助于确认对方身份。在可用的情况下，可以用 **{{ui:hrTitle}}** 把加密消息藏进照片或文字中（参见[隐藏或揭示](hide-or-reveal.html)）。
