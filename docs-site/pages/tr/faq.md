<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Sık sorulan sorular
menu: SSS
description: Erişim, bağlantılar, parola ifadeleri, limitler, telefonlar, Tor ve gizlilik hakkında kısa yanıtlar.

## Locker'ı kullanmak

### Hesap gerekir mi?

Hayır. Herkes hesap olmadan bir Locker açabilir. Locker oluşturmak için erişim gerektiren sunucularda bir erişim kodu ve dört erişim kelimesi veya emojisi kullanın. İsteğe bağlı bir kurtarma ifadesi de kurabilirsiniz. E-posta veya parola gerekmez. Bkz. [Erişim](access.html).

### Nasıl erişim alırım?

**{{ui:agSeePlans}}** seçeneğini seçip bir plan seçin veya Locker işletmecinize sorun. Bir kurulum e-postası alırsınız. Bağlantıyı açıp **{{ui:agContinue}}** seçeneğini seçin ya da **{{ui:agHaveInvite}}** seçeneğini seçip davetinizi yapıştırın. Bkz. [Başlarken](get-started.html#get-access).

### Planımı değiştirebilir miyim?

Evet. **{{ui:settings}}** içinde gösterilen **{{ui:refLabel}}** bilgisini destek ekibine verin. Kod tek başına hiçbir şeyi açmaz, bu yüzden destekle paylaşmak güvenlidir. Bkz. [Planlar](plans.html).

### Erişimimi kendim sonlandırabilir miyim?

Evet, istediğiniz zaman. Kurulum sırasında aldığınız iptal kodunu kullanın. Erişim ekranında **{{ui:rvLink}}** seçeneğini seçin. İptal anında ve kalıcıdır. Paylaşılan dosyalar etkilenmez. Erişimi iptal etmek faturalandırmayı durdurmaz, bunun için destekle iletişime geçin. Bkz. [Erişim](access.html).

### Gönderdiğim bir Locker'ı kim açabilir?

Tam bağlantıya sahip olan herkes. Parola ifadesi veya ayrı anahtar başka bir sır ekler. **{{ui:loViewOnce}}** seçeneğini değerlendirin. Bkz. [Paylaşma](sharing.html).

### Bir Locker ne kadar kalır?

Süresi dolana veya açılma limitine ulaşana kadar. İkisini de **{{ui:lockIt}}** seçeneğini seçtiğinizde ayarlarsınız. Ardından Locker şifreli verileri siler.

### Bir Locker'ı erken silebilir miyim?

Evet. Onu oluşturan cihazda **{{ui:more}}** altında **{{ui:deleteNow}}** seçeneğini seçin.

### Bir dosya ne kadar büyük olabilir?

Varsayılan 100 MB. Limitiniz ana ekranda görünür. Bkz. [Planlar](plans.html).

### Bağlantıyı bir sohbet uygulamasıyla göndermek güvenli mi?

Bağlantı önizlemeleri bir açılma hakkı kullanmaz. Biri **{{ui:openBtn}}** seçeneğini seçene kadar şifreli dosya indirilmez. Ancak bağlantı, sohbeti okuyan herkese görünür. Hassas dosyalar için bir parola ifadesi ekleyin ve ayrı gönderin.

### Bağlantıyı kaybeder veya parolayı unutursam?

Sunucu bağlantı anahtarlarını veya parola ifadelerini asla almaz, bu yüzden kimse bunları sizin için kurtaramaz. Yeni bir Locker oluşturun.

### Telefonumda çalışır mı?

Evet. Hiçbir şey yüklemeden herhangi bir modern telefon tarayıcısını kullanın. Kamera kodlarını taramak, Android'deki Chrome gibi QR okuyucusu olan bir tarayıcı gerektirir.

### Başka bir dilde ya da açık veya koyu temada kullanabilir miyim?

Evet. Başlıktaki küre simgesiyle 17 dil arasından seçim yapın. Locker varsayılan olarak cihazınızın temasını izler. **{{ui:settings}}** içinde **{{ui:thAppearance}}** altında açık veya koyu seçin. Bkz. [Diller ve erişilebilirlik](languages-accessibility.html).

## Gizlilik ve güvenlik

### PrivacySafe veya sunucu dosyalarımı okuyabilir mi?

Hayır. Locker dosyaları cihazınızda şifreler. Standart bağlantıda anahtar `#` işaretinden sonra gelir ve tarayıcılar bu bölümü sunucuya göndermez. Bkz. [Şifreleme nasıl çalışır](encryption.html).

### Sunucu benim hakkımda ne biliyor?

Mümkün olduğunca az. Uygulama ad, e-posta, hesap veya IP adresi tutmaz. Şifreli Locker'ları, yuvarlanmış boyutları ve bitiş sürelerini saklar. Bkz. [Gizlilik](privacy.html).

### Biri bir Locker'ın bağlantısını tahmin edebilir mi?

Standart bağlantı 256 bitlik rastgele bir sır içerir, bu yüzden tahmin edilmesi pratik değildir. Yalnızca parola ifadeli bağlantılar parola ifadesi kadar güçlüdür.

### Locker gelecekteki kuantum bilgisayarlara karşı güvenli mi?

Saklanan dosyalar simetrik şifreleme (AES-256) kullanır ve anahtarları asla açık anahtar değişimi kullanmaz. Bu, kuantum saldırılarına direnmek için tasarlanmıştır. Zayıf bir parola ifadesi zayıf kalır.

### Locker Tor üzerinden çalışır mı?

Evet, onion adresleri dahil. Tor Browser Nearby'yi engeller; kamera kodları ve normal Locker'lar çalışır.

### Erişimim dosyalarımı açar mı?

Hayır. Erişim kodunuz ve erişim kelimeleriniz veya emojileriniz Locker oluşturmanıza izin verir. Bir Locker'ı açmak için bağlantısına ve varsa parola ifadesine ihtiyacınız vardır.

### Biri Erişim Kelimelerimi veya Emojilerimi öğrenirse ne yapmalıyım?

Kurtarma ifadenizle yenilerini seçin, erişiminizi iptal kodunuzla sonlandırın ya da erişim kodunuzla desteğe başvurun. Bunların hiçbiri bir Locker'ı açamaz. Gizliliğiniz için erişim ve faturalandırma ayrı yönetilir. Erişimi iptal etmek faturalandırmayı durdurmaz. Faturalandırmayı durdurmak veya yeni erişim istemek için desteğe başvurun.

## Locker'ı çalıştırmak

### Locker özgür yazılım mı?

Evet. PrivacySafe Locker, GNU AGPL sürüm 3 veya sonrası ile lisanslanmış, yüzde 100 özgür ve açık kaynaklı bir yazılımdır (FLOSS). Bkz. [Lisans](license.html).

### Kendi Locker'ımı çalıştırabilir miyim?

Evet. Bkz. [Kendi sunucunda barındırma](self-hosting.html) ve [Yönetim](administration.html).

### Bir sorunu nereye bildiririm?

Hataları [psafe.ly/bugs](https://psafe.ly/bugs) adresine; güvenlik sorunlarını gizli olarak security@privacysafe.net adresine. Asla bir Locker bağlantısı, anahtarı veya parolası eklemeyin.
