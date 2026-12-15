<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Neye güvenmeniz gerekir
description: Şifrelemenin neyi koruduğu, web uygulamalarının neden güven gerektirdiği ve bunu nasıl azaltabileceğiniz.

## Şifrelemenin korudukları

Locker dosyaları yüklemeden önce cihazınızda şifreler. Standart bağlantılar anahtarı `#` işaretinden sonra taşır ve tarayıcılar bu bölümü web isteklerinde göndermez. Diğer modlar ayrı bir anahtar veya parola ifadesi gerektirir. Saklanan şifreli verileri kopyalayan biri gerekli sır olmadan bunları okuyamaz.

## Hâlâ güvendiğiniz tek şey

Şifreleme sizi onu çalıştıran koddan koruyamaz. Tarayıcınız bir Locker açtığınız her seferde site kodunu sunucudan indirir. Ele geçirilmiş veya baskı altındaki bir sunucu, tek bir ziyaretçiye anahtarını açığa çıkaran değiştirilmiş kod gönderebilir ve kimse fark etmeyebilir. Bu yalnızca Locker için değil, sıradan bir web sitesi olarak çalışan her şifreleme aracı için geçerlidir.

## Bu güveni nasıl azaltırsınız

- **Tarayıcı uzantısını kullanın.** Site değiştiğinde yüklü kod değişmez. Sunucu onu tek bir ziyaret için değiştiremez. Bkz. [Tarayıcı uzantısı](extension.html).
- **Kendi Locker'ınızı çalıştırın.** Sunucuyu siz kontrol edersiniz. Bkz. [Kendi sunucunuzda barındırma](self-hosting.html).
- **Kodu inceleyin.** Locker, GNU AGPL sürüm 3 veya sonrası kapsamında yüzde 100 özgür ve açık kaynaklı bir yazılımdır (FLOSS). Herkes herkese açık kaynak kodu sunucunun sunduğu kodla karşılaştırabilir. Her sürüm, paketlerinin SHA-256 sağlama toplamlarıyla gelir.
- Mevcut olduğunda **onion adresini kullanın**. O adres için herkese açık DNS sorgularını ve sertifika yetkililerini atlar. Ağ sağlayıcınız şifreli trafiği taşır, ama hangi Locker sunucusunu kullandığınızı görmez.

## Locker bu konuda ne yapar

Katı bir güvenlik politikası her sayfayı korur. Yalnızca Locker'ın kendi betiklerini çalıştırır, başka sitelerden hiçbir şey yüklemez ve satır içi kod içermez. Bu birçok kod enjeksiyonu saldırısını engeller, ama bir sunucunun betiklerini bilerek değiştirmesini önlemez. Bkz. [Tehdit modeli](threat-model.html).
