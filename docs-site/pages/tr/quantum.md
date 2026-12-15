<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Kuantum direnci
description: Saklanan dosyaların şifrelemesinin kuantum saldırılarına neden direndiği, bağlantıların nasıl farklı olduğu ve nasıl parola ifadesi seçileceği.

Locker saklanan dosyalar için **kuantuma dirençli** şifreleme kullanır. Dosya anahtarları asla kuantum bilgisayarların kırabileceği açık anahtar kriptografisine dayanmaz.

## Dosyalarınız: yalnızca simetrik anahtarlar

Her Locker AES-256-GCM kullanır. Locker şifreleme anahtarlarını, cihazınızda oluşturulan rastgele 256 bitlik bir sırdan HKDF-SHA-512 ile türetir. Bu sır asla açık anahtar değişimi kullanmaz. Standart paylaşımda bağlantıda `#` işaretinden sonra taşınır ve asla sunucuya ulaşmaz.

- **Grover algoritması** simetrik anahtarların tahminini hızlandırır ve etkin güçlerini yaklaşık yarıya indirir. 256 bitlik bir anahtar yaklaşık 128 bit korur; bu, pratik saldırıların çok ötesindedir.
- **Shor algoritması** RSA'yı ve eliptik eğri anahtar değişimini kırar. Locker dosya anahtarları için bunların hiçbirini kullanmaz, bu yüzden saklanan Locker'lar bu algoritmalara bağlı değildir.

## Bağlantılar: desteklenen yerlerde hibrit anahtar değişimi

HTTPS sunucuya olan bağlantıyı korur. Web sertifikaları sunucunun kimliğini kanıtlar, ama henüz kuantuma dirençli değildir. Locker, kırma veya zayıflatma yönündeki son girişimler nedeniyle dosyaları korumak için kafes tabanlı kriptografiye dayanmaz. [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html)'in dediği gibi: "the new post-quantum lattice-based algorithms are easier targets." AES-256-GCM dosyalarınızı sunucu bağlantısından asla geçmeyen bir anahtarla korur.

Tasarımının daha hızlı çarpanlara ayırma dahil gelişen saldırıları nasıl karşıladığını görmek için [Locker yaklaşımının güçlü yanları](strengths.html) sayfasına bakın.

## Sizin önemli olduğunuz yer: parolalar

Kuantum bilgisayarlar olsun ya da olmasın, parola ifadesinin uzunluğu önemlidir. Yalnızca parola ifadeli bir bağlantıya sahip olan herkes kısa bir ifadeyi çevrim dışı tahmin etmeye çalışabilir. Hassas dosyalar için bağlantıyı ve parola ifadesini birlikte kullanın veya daha uzun, oluşturulmuş bir ifade seçin.

Kuantuma dirençli, kuantuma karşı kusursuz değil. Gelecekteki her araştırma atılımını kimse öngöremez.
