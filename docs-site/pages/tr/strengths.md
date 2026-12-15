<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Locker yaklaşımının güçlü yanları
description: Locker'ın tasarımı, bilgi işlem ve kriptografik saldırılar geliştikçe dosyaları nasıl korur.

Locker, makine öğrenimi ve gelecekteki kuantum bilgisayarlar dahil bilgi işlemdeki ilerlemelere karşı saklanan dosyaları korumak için tasarlanmıştır.

## Anahtarlarınız sizde kalır

Locker dosyaları ve notları yüklemeden önce cihazınızda şifreler. Standart bağlantılarda anahtar `#` işaretinden sonra gelir ve asla sunucuya ulaşmaz. Biri sunucunun kopyasını ele geçirse bile sunucu saklanan içeriğin şifresini çözemez. Bkz. [Sunucunun tuttukları](what-the-server-keeps.html).

## Çarpanlara ayırmanın kırabileceği bir şey yok

RSA'ya yönelik saldırılar hızlanıyor. Eylül 2026'da bir yapay zekâ asistanı, 270 basamaklı bir meydan okuma sayısı olan RSA-896'yı çarpanlarına ayırmak için 2.048'e kadar GPU yönetti. Bu, altı yıllık bir boşluğu kapatan önceki rekordan 16 gün sonra oldu. Hiçbir sonuç 2048 bitlik anahtarları tehdit etmiyor veya yeni bir algoritma kullanmıyor. Ancak yapay zekânın mevcut saldırıların maliyetini nasıl düşürebileceğini gösteriyorlar.

Locker dosya şifrelemesi için RSA kullanmaz. Dosyalar, notlar ve erişim koruması AES-256-GCM, HKDF, PBKDF2 ve SHA-2 kullanır. Daha hızlı çarpanlara ayırma bu simetrik korumaları doğrudan kırmaz.

## Kuantum bilgisayarlara hazır

- **Shor algoritması** RSA'yı ve eliptik eğrileri kırabilir. Locker dosya anahtarları için bunların hiçbirini kullanmaz.
- **Grover algoritması** simetrik anahtarların etkin gücünü yaklaşık yarıya indirir. 256 bitlik bir anahtar yaklaşık 128 bit korur; bu, pratik saldırıların çok ötesindedir.
- **Bağlantılar** HTTPS kullanır. AES-256-GCM dosyaları gönderilmeden önce cihazınızda şifreler. İçeriklerinin korunması bağlantının anahtar değişimine bağlı değildir.

Ayrıntılar için [Kuantum direnci](quantum.html) sayfasına bakın. Web'in geri kalanı gibi Locker da kuantuma dirençli sürümler kullanılabilir olana kadar RSA veya eliptik eğri tabanlı sertifikalar ve yazılım imzaları kullanır. Yükleyici bunları güncel tutar. Kuantuma dirençli, kuantuma karşı kusursuz değil.
