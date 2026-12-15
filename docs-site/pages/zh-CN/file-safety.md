<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 文件安全
description: 了解文件预览、仅限下载的文件，以及针对程序、伪装文件和宏的警告。

Locker 接受任何类型的文件。由于名称和类型由发送者决定，收件人的浏览器会检查它们，而不是直接信任。下面所有检查都在解密后于收件人设备上进行。不会发送任何内容，服务器也不会因此得知任何新信息。

## 查看和下载

- **{{ui:download}}** 把文件按原始字节保存。它不能以带有 Locker 权限的页面形式打开。
- **在页面中查看**仅限照片（不含 SVG）、音频、视频和纯文本。
- **仅限下载：** SVG、网页、PDF、文档及其他所有文件类型。Locker 从不预览 PDF。

## 文件名

Locker 会移除可能伪装文件名的不可见字符和方向控制符。它还会移除控制字符、文件夹分隔符和保留的设备名。一个看起来以 `photo.jpg` 结尾、实际以 `.exe` 结尾的文件名会按原样显示。Locker 会另外显示文件类型。

## 警告

- **程序和脚本**仅限下载，并显示警告。这包括 Windows、macOS、GNU/Linux 和 Android 的程序和安装包，shell 和 PowerShell 脚本，Office 宏，浏览器和 LibreOffice 扩展，以及会从磁盘运行脚本的已保存网页。
- **内容与名称不符**的文件会显示警告。Locker 会把文件开头的字节与文件名比对。它能识别常见的伪装，但不是所有可能的伪装。例如，它能识别出其实是 Windows 程序的 `.jpg`，或其实是网页的 `.png`。
- **带宏的文档**会显示警告。Locker 会检查文件的目录，查找 OpenDocument 脚本和 Office 宏，但不会打开或运行它们。这类文件可能使用普通的文档名，所以只看名称不够。

只有信任发送者时才打开此类文件。

## 开放格式

Locker 也检查开放和自由格式：OpenDocument（文本、表格、演示文稿、绘图等）、EPUB、Ogg、FLAC、WebM 和 Matroska、WebP、AVIF、JPEG XL、PNG、SVG、OpenRaster，以及 Krita、GIMP 和 Blender 文件。音视频预览取决于浏览器。**{{ui:download}}** 可以保存以上任何格式。

## 举报 Locker

**{{ui:reportTitle}}** 会在新标签页中打开运营者的滥用举报页面（Ivy Cyber 的 Locker 为 https://ivycyber.com/abuse）。页面会显示要写进举报的 Locker 代码。该代码无法打开 Locker。Locker 本身不发送也不保存任何举报。运营者可以用该代码下架 Locker。
