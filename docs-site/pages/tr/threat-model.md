<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Tehdit modeli
description: Locker sizi kimlere karşı korur, onlar neleri görebilir ve koruma nerede biter.

Locker'ın sizi kimlere karşı koruduğunu ve bu korumanın sınırlarını anlayın.

## Ağı izleyen biri

Buna internet sağlayıcınız, Wi-Fi işletmecisi ve ağı izleyen herkes dahildir. **Görebilirler**: bir Locker sunucusu kullandığınızı ve yaklaşık ne kadar veri aktarıldığını. HTTPS ve cihazınızdaki şifreleme sayesinde **göremezler**: ne paylaştığınızı. Bağlantı anahtarı asla sunucuya ulaşmaz. Tor hedefi yerel gözlemcilerden gizleyebilir.

## Sunucu işletmecisi veya sunucuya sızan biri

**Görebilirler**: şifreli Locker'ları, tam şifreli boyutlarını, bitiş sürelerini ve açılma sayılarını. İstekleri işlerken IP adreslerini ve zamanları da görebilirler. Diskte erişim kodlarını Locker'lara bağlayan bir kayıt yoktur. Locker'ları silebilir veya hizmeti reddedebilirler, ama anahtarlar olmadan içeriğin şifresini çözemezler. **Sınır:** İşletmeci tarayıcınıza gönderilen JavaScript'i kontrol eder ve sonraki bir ziyarette değiştirebilir. Yüklü uzantı ve herkese açık kaynak kod bu riski azaltmaya yardımcı olur. Hiçbir web uygulaması bunu tamamen ortadan kaldırmaz.

## Nearby aktarımları

Cihazlar bir sunucu yerine QR kodlarıyla eşleşir. Eşleşmeden sonra diğer cihaz ağ adresinizi, dosya adlarını ve boyutlarını görebilir. Ağlar zamanlamayı ve boyutu görebilir. Eşleştirme kodlarını gizli tutun. VPN her adresi gizlemeyebilir. Nearby bir Tor veya I2P taşıması değildir. Bu sizin için önemliyse Tor veya kamera kodlarını kullanın.

## Barındırma sağlayıcısı

Barındırıcı, sunucu işletmecisinin gördüklerini ve tuttuğu ağ günlüklerini görür. Locker kendi web sunucusu ayarlarında erişim günlüklerini kapatır. Barındırma sağlayıcınızın ayarlarını ayrıca kontrol edin.

## Erişimi veren web sitesi

Ivy Cyber mağazası veya WordPress eklentisi kullanan bir site gibi erişim veren bir site davet oluşturabilir. Yalnızca kendi oluşturduğu erişimi kontrol edebilir, seviyesini değiştirebilir veya sonlandırabilir. Kendi kayıtlarını tutar. Locker yükleyemez, açamaz, listeleyemez veya silemez, bağlantıları veya anahtarları **göremez**. Bkz. [WordPress eklentisi](wordpress-plugin.html).

## Erişiminizi öğrenen biri

Erişim kodunuza ve erişim kelimelerinize veya emojilerinize sahip biri kotanızı kullanarak Locker oluşturabilir. Bu erişimle hiçbir Locker'ı **açamaz**. İptal kodunuzla erişimi sonlandırın, yeni erişim kelimeleri veya emojileri seçmek için kurtarma ifadenizi kullanın ya da erişim kodunuzla destekle iletişime geçin.

## Bir Locker bağlantısına sahip biri

**Standart bağlantıyla** o Locker'ı **açabilirler**, çünkü bağlantı anahtarı içerir. Diğer modlar ayrıca bir parola ifadesi veya ayrı bir anahtar gerektirir. Bağlantıları yalnızca alıcıyla paylaşın. Açılma limiti veya tek seferlik görüntülemeyi değerlendirin. Bağlantıyı başka bir Locker'ı açmak için **kullanamazlar**.

## Yalnızca parolalı bir bağlantıya sahip biri

Şifreli verileri indirip parola ifadesini çevrim dışı **tahmin edebilirler**. scrypt her tahmini pahalı hale getirir. Sekiz veya daha fazla oluşturulmuş kelime (sekiz kelime için 88 bit) tahmini pratik olmaktan çıkarır. Tek başına dört kelime bunu yapmaz.

## Yanınızdaki biri

Ekranınızı **görebilirler**. Locker anahtarları, QR kodlarını ve parola ifadelerini siz gösterene kadar gizler ve uygulama değiştirdiğinizde yeniden gizler. Nearby'de sekiz emojinin tamamını iki ekranda yüz yüze karşılaştırın. Eşleşme diğer kişinin kim olduğunu kanıtlamaz.

## Cihazınızı ele geçiren biri

Locker içeriği veya dosya anahtarlarını saklamaz. Tarayıcılar ve işletim sistemleri kendi verilerini tutabilir. Cihazınız, oluşturduğu Locker'lar için yalnızca silmeye yarayan bir anahtar ve seçerseniz erişim kodunuzu tutar.

## Zararlı bir şey yükleyen biri

Sunucu Locker içeriğini okuyamaz. Kod çalıştırabilen dosyalar yalnızca indirilebilir ve uyarı gösterir. Herkes bir Locker'ı koduyla işletmecinin kötüye kullanım bildirim sayfasında bildirebilir. Kod Locker'ı açamaz.

## Modelin dışında

Koruma kötü amaçlı yazılımları, ele geçirilmiş tarayıcıları, sistemin veri saklamasını veya ayrıcalıklı ekran yakalamayı kapsamaz. Alıcılar gönderdiklerinizi kaydedebilir. Bu paylaşmanın bir parçasıdır.
