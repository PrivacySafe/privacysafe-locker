<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Locker nasıl çalışır
description: Locker'ın içeriğinizi nasıl şifrelediğini, teslim ettiğini ve sildiğini, hizmetin her bölümünün neleri görebildiğini öğrenin.

| Parça | Nerede | Ne yapar | Asla görmez |
|---|---|---|---|
| **Tarayıcınız** (veya uzantı) | Cihazınız | Anahtarı üretir, şifreler, çözer, fotoğraf ayrıntılarını kaldırır | Hiçbir şey şifrelenmeden çıkmaz |
| **Yetkilendirme hizmeti** (erişim gerektiğinde) | Hizmet | Erişim kodlarını ve kotayı denetler, körleştirilmiş yükleme token'larını imzalar | Locker'larınız, anahtarlar, içerik, imzaladığı token'lar |
| **Depolama hizmeti** | Hizmet | Anonim token'lı yüklemeleri kabul eder, şifreli Locker'ları saklar, açılışları sayar, onları siler | Erişim kodunuz, anahtarlar, parolalar, dosya adları, içerik |
| **Piyasa verisi hizmeti** (isteğe bağlı) | Hizmet | Herkes için aynı herkese açık fiyatları sabit bir takvimle alır | Sizinle veya ödemelerinizle ilgili hiçbir şey |
| **Alıcı** | Kendi cihazı | Bağlantıyı açar ve çözer | Göndermediğiniz hiçbir şey |

## Bir Locker'ın yaşamı

### 1. Neyi paylaşacağınızı seçersiniz

Bir dosya, fotoğraf, not, kayıt veya kişi kartı seçin. Önce, cihazınızda, Locker konum gibi desteklenen gizli fotoğraf ayrıntılarını kaldırır. Kaldırma başarısız olursa orijinali göndermeden önce size sorar.

### 2. Cihazınız bir anahtar üretir

Locker her Locker için **yeni, rastgele 256 bitlik bir sır** oluşturur. Bu sır sizin veya erişim kodunuz hakkında hiçbir şey içermez.

### 3. Cihazınız şifreler

Sır, bir **herkese açık kimlik** (Locker'ın sunucudaki adı) ve bir **dosya anahtarı** üretir. Locker dosyanın tam boyutunu gizlemek için onu doldurur ve adı ve türüyle birlikte AES-256-GCM ile şifreler. Bkz. [Şifreleme nasıl çalışır](encryption.html).

### 4. Yalnızca şifreli veri yüklenir

Locker yalnızca kimliği, şifreli verileri ve bitiş, açılma ve kısa bağlantı ayarlarını yükler. Sunucu anahtar, parola ifadesi veya dosya adı içeren her yüklemeyi reddeder. Erişim gereken yerlerde cihazınız önce yetkilendirme hizmetinden anonim bir yükleme token'ı alır ve erişim kodunuz yerine onunla yükler.

### 5. Bağlantıyı paylaşırsınız

Standart bağlantıda anahtar `#` işaretinden sonra gelir. Tarayıcılar bu bölümü sunucuya göndermez. Yalnızca parola ifadeli veya ayrı anahtarlı Locker'lar diğer sırrı da gerektirir.

### 6. Açarlar

Alıcının tarayıcısı şifreli verileri indirir, kontrol eder ve kendi cihazında şifresini çözer.

### 7. Silinir

Locker, süre dolduğunda veya izin verilen son açılıştan sonra verileri siler. Uygulama içinde çöp kutusu veya yedek yoktur.

## Bir sunucu işletmecisinin yapabilecekleri

İşletmeci şifreli Locker'ları, yuvarlanmış boyutlarını ve bitiş sürelerini görebilir ve bunları silebilir. İçeriği okuyamaz veya bunları kimin oluşturduğuna ya da hangi erişim kodunun kullanıldığına dair saklanan bir kayıt bulamaz. Bkz. [Sözlerimiz](promises.html) ve [Tehdit modeli](threat-model.html).
