<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: WordPress eklentisi
description: Locker erişimini WordPress'te yönetin. Kurulum e-postaları gönderin, seviyeleri değiştirin ve erişimi sonlandırın veya değiştirin. Ödeme yok, dosya erişimi yok.

WordPress için PrivacySafe Locker eklentisi, sitelerin üyelerine Locker erişimi vermesini sağlar. Kimin hak kazanacağına site karar verir. Eklenti erişimi kurar ve davet e-postasını gönderir. E-ticaret eklentisi olmadan her WordPress sitesinde çalışır. Ödemeler ayrı kalır.

## Ne yapar

- **Erişim oluşturma:** Tek kullanımlık bir davet oluşturur ve bir kurulum bağlantısını (`#invite=…`) e-postayla gönderir. Bağlantıyı açmak yalnızca daveti doldurur; **{{ui:agContinue}}** seçeneğini seçmek onu kullanır. Locker yalnızca davetin karmasını ve seviyeyi alır; ad, e-posta veya WordPress kimliği almaz. E-posta üyenin WordPress dilini kullanır.
- Her kullanıcının profilindeki **destek işlemleri** (*manage_privacysafe_locker* yetkisine sahip kullanıcılar için): kurulum e-postalarını yeniden gönderme, kullanılmamış davetleri iptal etme, seviyeleri değiştirme ve **erişimi sonlandırma** veya eski erişimi sonlandırdıktan sonra yeni bir davetle **erişimi değiştirme**. Erişimi sonlandırmak kalıcıdır ve onay gerektirir.
- **Mevcut durum**, destek bir profili açtığında görünür: bekleyen davet, kurulum sürüyor, etkin, kurulum gerekli veya doğrulanamıyor. Biri kendi erişimini iptal ettiyse durum artık var olmadığını yansıtır. WordPress nedeni almaz.

Site kodunda `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );` ile erişim verin. Yeni kayıtlar için otomatik erişim varsayılan olarak kapalıdır ve yalnızca site `PSL_LOCKER_AUTO_PROVISION_TIER` ayarlarsa uygulanır.

## Sınırlar

- Eklenti tokenı davet oluşturabilir ve oluşturduğu erişimi kontrol edebilir, seviyesini değiştirebilir veya sonlandırabilir. Locker yükleyemez, açamaz, listeleyemez veya silemez, bağlantıları veya anahtarları göremez, erişimleri listeleyemez ya da yönetim aracıyla oluşturulan erişimi göremez.
- Locker yalnızca tokenın ve referansların anahtarlı parmak izlerini tutar. WordPress her kullanıcının mevcut referansını tutar, seviyeyi saklamadan Locker'dan okur ve davet sırrını yalnızca e-posta gönderilene kadar tutar. Hiçbir taraf istekleri günlüğe kaydetmez veya önceki erişimin geçmişini tutmaz.
- İstekler sertifika doğrulamalı ve yönlendirmesiz HTTPS kullanır. Başarısız veya hiç yanıtlanmayan istekler asla sonlandırılmış erişim sayılmaz. Geç gelen bir yanıt daha yeni bir erişimi kaldıramaz.

## Kurulum

1. Locker sunucusunda `privacysafe-locker-admin provision-token` komutunu çalıştırın. Yazdırılan satırı `server.conf` dosyasına ekleyin ve yeniden başlatın.
2. `wp-config.php` içinde `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` ve `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`) ayarlayın.
3. Eklentiyi etkinleştirin. Yöneticiler yetkiyi alır. Gerektiğinde destek personeline verin.

Kaldırma işlemi eklentinin bağlantılarını ve yetkisini kaldırır. Mevcut erişim Locker'da sonlandırılana kadar etkin kalır.
