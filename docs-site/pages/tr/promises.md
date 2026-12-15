<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Güvenlik ve gizlilik sözlerimiz
menu: Sözlerimiz
description: Güvenlik ve gizlilik sözlerimizi, bunları nasıl test ettiğimizi ve korumanın nerede bittiğini okuyun.

Her söz, onu nasıl tuttuğumuzu ve nasıl test ettiğimizi açıklar. Herkese açık kaynak kodu kendiniz inceleyebilirsiniz.

## Söz verdiklerimiz

### 1. Paylaştığınızı okuyamayız

Locker içeriği yüklemeden önce cihazınızda şifreler. **Nasıl tutuyoruz:** Anahtar bağlantıda `#` işaretinden sonra, ayrı bir anahtarda veya bir parola ifadesinde kalır ve asla sunucuya ulaşmaz. **Nasıl test ediyoruz:** Sitenin ve uzantının gerçek koduyla şifreleriz ve sunucunun kopyasında orijinalden hiçbir şey bulunmadığını kontrol ederiz.

### 2. Erişiminiz asla dosya açmaz

Davetler, erişim kodları, erişim kelimeleri veya emojileri ve planlar yalnızca Locker oluşturmaya izin verir. **Nasıl tutuyoruz:** Her Locker'ın erişim kodunuzla ilgisi olmayan yeni bir anahtarı vardır. **Nasıl test ediyoruz:** Çalınmış bir sağlama tokenı, erişim kelimeleri, bir davet, bir iptal kodu, herkese açık bir Locker adresi ve başka bir Locker'ın anahtarını deneriz. Hiçbiri bir Locker açmaz.

### 3. Geleneksel hesap ve kişisel profil yok

Geleneksel hesap yok: ad, e-posta, telefon numarası, kullanıcı adı veya parola gerekmez. Erişiminiz yalnızca kotanızın opak bir kaydıdır. **Nasıl tutuyoruz:** Tek kullanımlık davetler ve erişim kelimeleri veya emojileri. Faturalandırma Locker'ın dışında kalır. **Nasıl test ediyoruz:** Erişim kayıtlarında kimlik belirleyici bilgi ararız.

### 4. Anonim yüklemeler, erişim ile dosyalar arasında saklanan bağ yok

**Nasıl tutuyoruz:** Locker oluşturmanın erişim gerektirdiği yerlerde işi iki ayrı hizmet yapar. Yetkilendirme hizmeti erişiminizi denetler ve körleştirilmiş bir yükleme token'ı imzalar; token'ı, dosyalarınızı veya Locker'larınızı asla görmez. Depolama hizmeti bu anonim token'ı kabul eder ve erişim kodunuzu asla almaz, bu yüzden bir yüklemenin hangi erişimden geldiğini bilemez. Kota, hangi Locker'ları oluşturduğunuzu değil, kullanımı sayar. **Nasıl test ediyoruz:** Yüklemelerin yalnızca token taşıdığını denetler, yüklemelerden sonra erişim kayıtlarında her Locker kimliğini ararız. Hiçbiri orada saklanmaz.

### 5. Olabildiğince az, olabildiğince kısa süre saklarız

Locker süresi dolan Locker'ları ve sonlandırılan erişimi hemen siler. İşletmeci yedekleri uygulamanın dışındadır. Bilerek IP adreslerini, tarayıcı ayrıntılarını, görüntüleme günlüklerini veya yönetim günlüklerini tutmaz. Hız limitleri geçici, bellekteki tanımlayıcıları kullanır. Dosya sistemi zaman damgaları kalabilir ve barındırma ile proxy günlükleri ayrıca incelenmelidir. **Nasıl test ediyoruz:** Yüklemeler, indirmeler ve hatalar sırasında tüm sunucu çıktısını adresler, tanımlayıcılar ve tarayıcı dizeleri için kontrol ederiz.

### 6. Üçüncü taraf izleme veya analiz yok

Analiz, izleyici veya harici betik, yazı tipi ya da görüntü yok. Yönlendiren bilgisi gönderilmez. **Nasıl test ediyoruz:** Her ekranı yükler, harici istekleri, çerezleri ve kalan depolamayı kontrol ederiz.

### 7. Locker tarayıcıda kalanı en aza indirir

Locker dosya anahtarlarını, parola ifadelerini veya içeriği saklamaz. Uzantı tamamlanan paylaşım bağlantılarını kısa süreliğine oturum depolamasında tutar. Cihazınız yalnızca silmeye yarayan bir anahtar (Locker'ı açamaz) ve ayarlarınızı tutar. Tarayıcılar ve işletim sistemleri kendi verilerini tutabilir. **Nasıl test ediyoruz:** İki cihazdaki her tarayıcı deposunda anahtarı, parola ifadesini ve içeriği ararız.

### 8. Sırlar baştan yakınınızdakilere gizlidir

Anahtarlar, QR kodları ve parola ifadeleri gizli olarak başlar. Uygulama değiştirdiğinizde Locker bunları yeniden gizler.

### 9. Denetleyebileceğiniz özgür yazılımdır

Locker, testleri dahil yüzde 100 özgür ve açık kaynaklı bir yazılımdır (FLOSS). GNU AGPL sürüm 3 veya sonrası ile lisanslanmıştır. Herkes onu okuyabilir, çalıştırabilir ve doğrulayabilir.

### 10. Nearby'nin sinyalleşme hizmetine ihtiyacı yok

Nearby (beta) cihazları eşleştirmek için kamera kodlarını kullanır, ardından dosyaları doğrudan gönderir. Sinyal, STUN veya TURN sunucusu gerekmez. Cihazlar ve ağlar yine de bağlantı ayrıntılarını görebilir. Nearby bir Tor veya I2P taşıması değildir.

## Hiçbir hizmetin söz veremeyecekleri

- **Size ulaşan kod.** Sunucu sunduğu JavaScript'i kontrol eder ve değiştirebilir. [Tarayıcı uzantısı](extension.html) yüklü kodu çalıştırır. Herkese açık kaynak kod, sunucunun ne sunması gerektiğini gösterir.
- **Boyutlar ve zamanlar.** Sunucu şifreli boyutları, bitiş sürelerini ve istekleri görür. Boyut, içeriğin uzunluğu hakkında ipucu verebilir.
- **Cihazlarınız.** Kötü amaçlı yazılımlar veya ele geçirilmiş tarayıcılar sizin gördüklerinizi görebilir.
- **Locker dışındaki kayıtlar.** Ağınız, barındırıcınız ve satın aldığınız site kendi kayıtlarını tutabilir.
- **Ağda anonimlik.** Anonim yükleme token'ları bir yüklemenin hangi erişimden geldiğini gizler, nereden bağlandığınızı değil. Hizmeti veya ağınızı izleyen biri istekleri zamanlamadan eşleştirebilir. Adresinizi gizlemek için Tor kullanın.

Bkz. [Tehdit modeli](threat-model.html).
