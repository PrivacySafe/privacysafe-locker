<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Sunucunun tuttukları
description: Locker'ın hangi kayıtları ne kadar süre tuttuğunu ve neyi asla kaydetmediğini öğrenin.

Locker'ın ilk kuralı basittir: **Hiç toplanmayan bilgi kaybolamaz, çalınamaz veya teslim edilemez.** Locker, sizinle ilgili gereksiz kayıtları anonimleştirmek veya şifrelemek yerine bunları hiç oluşturmaz. Dosyalarınız cihazınızda şifrelenir. Sunucu yalnızca bunları teslim etmek ve silmek için gerekenleri tutar.

## Asla alınmayan veya saklanmayan

Sunucu düz metin dosya adlarını, dosya içeriğini, anahtarları veya parola ifadelerini asla almaz. Bunlar şifrelenir veya bağlantıda `#` işaretinden sonra tutulur ve tarayıcılar bu bölümü sunucuya göndermez. Locker ad, e-posta adresi veya telefon numarası istemez. Hesabı veya profili yoktur ve yükleme ya da indirme geçmişi tutmaz. IP adreslerini veya tarayıcı ayrıntılarını saklamaz. Erişim kodlarını oluşturduğunuz Locker'lara bağlayan hiçbir kayıt tutmaz.

## Saklananlar ve ne kadar süre

- **Şifreli Locker**, süresi dolana (en fazla 14 gün) veya izin verilen son açılışa kadar. Ardından Locker onu siler. Dolgu tam orijinal boyutu gizler.
- **Bitiş süresi ve açılma sayısı**, Locker ile birlikte silinir.
- **Yeniden kullanıma karşı bir işaret**, her kimlik için yükleme gününün sonuna kadar.
- **Hız sayaçları**, yalnızca bellekte, her saat değişen anahtarlı parmak izleri olarak tutulur. Asla diske yazılmaz.
- **Erişim kayıtları**, yalnızca erişim gereken yerlerde: rastgele bir tanımlayıcı, plan, mevcut yükleme hakkı (yükleme geçmişi değil) ve Erişim Sözcükleriniz veya Emojileriniz için mühürlü doğrulama verileri. Erişim sona erdiğinde silinir. İçlerinde sizi tanımlayan ya da Locker'larınıza bağlayan hiçbir şey yoktur.
- **Sağlama kayıtları** (WordPress eklentisi aracılığıyla oluşturulan erişim için): erişim yönetimi referansının anahtarlı parmak izi; erişim sona erdiğinde silinir. İstekler yalnızca birkaç dakika kabul edilir ve asla diske yazılmaz.
- **İptal ve kurtarma parmak izleri:** Kodlarınıza geri dönüştürülemeyen anahtarlı tek yönlü parmak izleri. Erişim sona erdiğinde silinir.

## İstek günlüğü yok

Sunucu istek adreslerini, kimlikleri, tokenları veya tarayıcı ayrıntılarını günlüğe kaydetmez. Birlikte gelen nginx ayarları erişim günlüklerini, proxy önbelleğini ve proxy arabelleğini kapatır. Hizmet birimi sunucu çıktısını atar ve hizmet için çekirdek dökümlerini ve takas alanını kapatır. Yönetim komutları yalnızca mevcut durumu değiştirir ve geçmiş tutmaz.

## Locker'ın dışında kalanlar

Sunucu istekleri işlerken bağlantıları görür. Ağınız, barındırma sağlayıcınız, yedekler, anlık görüntüler, DNS ve ağ gözlemcileri Locker'ın dışındadır. Tor veya güvenilir bir VPN ağdaki görünürlüğü azaltabilir. Dosya oluşturma ve değiştirme zamanları sunucunun diskinde kalabilir.

Kayıtların ve bağlantıların ayrıntılı listesi için [Veri envanteri](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) ve [Ağ bağlantıları envanteri](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md) belgelerine bakın.
