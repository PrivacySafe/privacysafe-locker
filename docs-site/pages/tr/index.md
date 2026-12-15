<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: Genel bakış
description: Dosyaları, notları ve kişi kartlarını doğrudan cihazınızda gerçekleşen şifrelemeyle paylaşın.

PrivacySafe Locker ile dosyaları, notları ve kişi kartlarını paylaşın. Her şey cihazınızdan çıkmadan önce **cihazınızda şifrelenir**. Tam bir bağlantı paylaşın veya ayrıca ayrı bir anahtar, parola ifadesi ya da ikisini birden isteyin. Sunucu şifreli verileri okuyamaz ve Locker'ın süresi dolduğunda siler.

Locker **depolama için değil, geçici paylaşım içindir**. Saklamak istediğiniz her şeyin kendi kopyasını tutun.

## Buradan başlayın

| Şunu istiyorum | Okuyun |
|---|---|
| Locker'ın nasıl çalıştığını ve neyi vaat ettiğini anlamak | [Locker nasıl çalışır](how-it-works.html), [Sözlerimiz](promises.html) |
| Gizlilik ve güvenlik özetini ve SSS'yi görmek | [Gizlilik ve Güvenlik](privacy-and-security.html) |
| Tam olarak nasıl şifrelediğini denetlemek | [Şifreleme nasıl çalışır](encryption.html) ve [Tehdit modeli](threat-model.html) |
| Bir dosya, not veya fotoğraf göndermek | [Başlarken](get-started.html) |
| Parola eklemek, tek açılışa izin vermek veya anahtarı ayrı göndermek | [Bir Locker'ı paylaşmak](sharing.html) |
| Yanımdaki bir telefona veya dizüstüne bir şey göndermek | [Yerel aktarım](local-transfer.html) |
| Erişimimi kurmak, kurtarmak veya sonlandırmak | [Erişim](access.html) |
| Hizmetin neyi görüp neyi göremediğini bilmek | [Gizlilik](privacy.html) ve [Güvenlik](security.html) |
| Kendi Locker'ımı çalıştırmak | [Kendi sunucunda barındırma](self-hosting.html) |

## Locker'ı farklı kılan nedir

- **Cihazınızda şifrelenir.** Locker tarayıcınızda AES-256-GCM kullanır. Standart bağlantıda anahtar `#` işaretinden sonra gelir ve tarayıcılar bu bölümü sunucuya göndermez. Diğer paylaşım yolları sırrı ayrı tutar.
- **Kayıt gerekmez.** Bir Locker'ı açmak asla hesap gerektirmez. Locker oluşturmak için erişim gereken yerlerde tek kullanımlık bir davet ve dört erişim kelimesi veya emojisi kullanın. E-posta veya parola yok.
- **Geçici.** Her Locker'ın süresi dolar. Ne zaman dolacağını seçin veya yalnızca bir kez açılmasına izin verin.
- **Telefona uygun.** Locker dokunmatik ekranlar, klavyeler ve ekran okuyucular için tasarlanmıştır. 17 dil arasından seçim yapın.
- **Özgür yazılım.** Locker, GNU AGPL sürüm 3 veya sonrası ile lisanslanmış, yüzde 100 özgür ve açık kaynaklı bir yazılımdır (FLOSS). Herkes kodu inceleyebilir, çalıştırabilir ve doğrulayabilir.

## Erişim, dosya erişimi değildir

Erişiminiz Locker **oluşturmanıza** izin verir. Dosyaları asla açmaz. Her Locker kendi bağlantısıyla ve gerektirdiği ayrı anahtar veya parola ifadesiyle açılır. Bkz. [Güvenlik](security.html#access-is-not-file-access).
