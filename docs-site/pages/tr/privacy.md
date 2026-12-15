<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Gizlilik
description: Sunucunun neleri tuttuğunu, tarayıcınızın neleri kaydettiğini ve Locker'ın ekranınızı korumaya nasıl yardımcı olduğunu öğrenin.

Locker **geçicidir**: Her Locker'ın süresi dolar ve silinir. Ayrıca **sıfır bilgilidir**: Sunucu, şifreli verileri okumak için gereken anahtarlar olmadan saklar.

## Sunucunun sakladıkları

- **Şifreli Locker'lar**, süreleri dolana kadar rastgele kimlikler altında. Sunucu boyutlarını, bitiş sürelerini ve kalan açılışlarını tutar. Kimlikler yükleme gününü içerir. Silinen Locker'lar o günün temizliğine kadar boş bir işaret bırakır.
- **Her erişim kodu için** (gerektiği yerde): rastgele bir kimlik, plan, mühürlü erişim kelimeleri veya emojileri, yükleme bakiyesi ve kurtarma ifadesinin (varsa) ve iptal kodunun anahtarlı tek yönlü parmak izleri. Bitiş tarihi yok, geçmiş yok ve erişimi herhangi bir Locker'a bağlayan kayıt yok. Sonlandırılan erişim tamamen silinir.
- **Yalnızca bellekte:** Her saat değişen parmak izleriyle adres başına geçici hız sayaçları.
- **Kısa bağlantılar** (varsayılan olarak açık): Kısa bir koddan bir Locker kimliğine bağlantı, asla anahtarına değil.

Bazı dosya sistemi zaman damgaları kalabilir.

## Asla saklamadıkları

Uygulama adları, ödeme bilgilerini, IP adreslerini, tarayıcı ayrıntılarını, yükleme ve indirme günlüklerini veya erişim kodları ile Locker'lar arasındaki bağlantıları tutmaz. Desteklenen uygulama dosya adlarını, içeriği veya anahtarları asla göndermez. Sunucu bağlantıları işlerken istek ayrıntılarını görür. Yine de barındırıcınızın günlük tutma uygulamalarına ve sunucunun sunduğu koda güvenmeniz gerekir. Hizmeti korumak için, onu isteklerle boğan bir kaynak bir süre engellenebilir: bu kayıt yalnızca bellekte tutulur, en geç 24 saatte sona erer ve hiçbir zaman günlük olarak saklanmaz. Yöneticiler adresleri, ağları ve ağ işletmecilerini (ASN) kendileri de engelleyebilir.

## Tarayıcınızın tuttukları

Tarayıcınız bu cihazda oluşturulan Locker'lar için yalnızca silmeye yarayan bir anahtar tutar; bu anahtar onları açamaz. Ayrıca dili ve ayarları, seçerseniz erişim kodunuzu da tutar. Oturumunuz sekme açık kaldığı sürece devam eder. Locker içeriği, dosya anahtarlarını veya parola ifadelerini saklamaz. Uzantı tamamlanan bağlantıları kısa süreliğine oturum depolamasında tutar. Tarayıcılar ve işletim sistemleri kendi verilerini tutabilir.

## Yakınınızdakiler

Locker anahtarları, QR kodlarını ve parola ifadelerini siz **Göster** seçeneğini seçene kadar gizler. Uygulama değiştirdiğinizde bunları yeniden gizler. Göstermeden kopyalayın. **{{ui:ssLabel}}** uygulama değiştirdiğinizde her şeyi gizler. Bkz. [Yapay zekâ asistanları ve ekran yakalama](ai-assistants.html).

## Uygulamanın dışında

Ağınız, barındırıcınız, proxy'ler ve yedekler Locker'ın dışındadır. Birlikte gelen nginx ayarları erişim günlüklerini ve proxy önbelleğini kapatır. Tor veya VPN ağdaki görünürlüğü azaltabilir, ama trafik analizini tamamen önleyemez. Nearby bir Tor veya I2P taşıması değildir. Ivy Cyber mağazası kendi faturalandırma kayıtlarını tutar. Gizliliğiniz için erişim ve faturalandırma ayrı yönetilir. Erişimi iptal etmek faturalandırmayı durdurmaz. Faturalandırmayı durdurmak veya yeni erişim istemek için destekle iletişime geçin. Locker, erişim sona erdiğinde desteğe veya faturalandırmaya asla bildirimde bulunmaz. Bkz. [Veri talepleri](data-requests.html).
