<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Dosya güvenliği
description: Dosya önizlemeleri, yalnızca indirilebilen dosyalar, program uyarıları, kılık değiştirmiş dosyalar ve makrolar hakkında bilgi edinin.

Locker her türlü dosyayı kabul eder. Adı ve türü gönderen seçtiği için alıcının tarayıcısı bunlara güvenmek yerine kontrol eder. Aşağıdaki tüm kontroller şifre çözüldükten sonra alıcının cihazında yapılır. Hiçbir şey gönderilmez ve sunucu yeni hiçbir şey öğrenmez.

## Görüntüleme ve indirme

- **{{ui:download}}** dosyayı sıradan baytlar olarak kaydeder. Locker'ın izinleriyle bir sayfa olarak açılamaz.
- **Sayfada görüntüleme** yalnızca görüntüler (SVG hariç), ses, video ve düz metin içindir.
- **Yalnızca indirme:** SVG'ler, web sayfaları, PDF'ler, belgeler ve diğer tüm dosya türleri. Locker PDF'leri asla önizlemez.

## Dosya adları

Locker, bir dosyanın gerçek adını gizleyebilecek görünmez karakterleri ve yön denetimlerini kaldırır. Denetim karakterlerini, klasör ayırıcılarını ve ayrılmış cihaz adlarını da kaldırır. `photo.jpg` ile bitiyormuş gibi görünen ama aslında `.exe` ile biten bir ad olduğu gibi gösterilir. Locker dosya türünü ayrıca gösterir.

## Uyarılar

- **Programlar ve betikler** yalnızca indirilebilir ve uyarı gösterir. Buna Windows, macOS, GNU/Linux ve Android programları ve yükleyicileri, shell ve PowerShell betikleri, Office makroları, tarayıcı ve LibreOffice uzantıları ve diskten betik çalıştıran kayıtlı web sayfaları dahildir.
- **Adıyla eşleşmeyen içerik** uyarı gösterir. Locker dosyanın ilk baytlarını adıyla karşılaştırır. Yaygın kılık değiştirmeleri yakalar, ama mümkün olan her kılık değiştirmeyi yakalayamaz. Örneğin aslında bir Windows programı olan bir `.jpg` dosyasını veya aslında bir web sayfası olan bir `.png` dosyasını tespit edebilir.
- **Makro içeren belgeler** uyarı gösterir. Locker dosyanın içindekiler tablosunu, açmadan veya çalıştırmadan OpenDocument betikleri ve Office makroları için kontrol eder. Bu dosyaların sıradan belge adları olabilir, bu yüzden ad tek başına yeterli değildir.

Bu tür dosyaları yalnızca gönderene güveniyorsanız açın.

## Açık biçimler

Locker açık ve özgür biçimleri de kontrol eder: OpenDocument (metinler, hesap tabloları, sunular, çizimler ve diğerleri), EPUB, Ogg, FLAC, WebM, Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster ile Krita, GIMP ve Blender dosyaları. Ses ve video önizlemeleri tarayıcıya bağlıdır. **{{ui:download}}** bu biçimlerden herhangi birini kaydetmenizi sağlar.

## Bir Locker'ı bildirmek

**{{ui:reportTitle}}**, işletmecinin kötüye kullanım bildirim sayfasını yeni bir sekmede açar (Ivy Cyber'ın Locker'ı için https://ivycyber.com/abuse). Bildiriminize ekleyeceğiniz Locker kodunu gösterir. Kod Locker'ı açamaz. Locker'ın kendisi bildirim göndermez veya saklamaz. İşletmeci kodu kullanarak Locker'ı durdurabilir.
