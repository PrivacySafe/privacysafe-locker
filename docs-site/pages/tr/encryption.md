<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Şifreleme nasıl çalışır
menu: Şifreleme nasıl çalışır
description: Locker'ın şifrelemesi, bağlantı sırları, anahtar türetme, PLK3 biçimi, dolgu ve parola ifadeleri hakkında bilgi edinin.

Locker'ı kullanmak için bu ayrıntılara ihtiyacınız yoktur. Nasıl çalıştığını doğrulamak isteyenler içindir. Şifreleme kodu `client/js/encryption.js` içindedir. Uzantı birebir aynı kopyayı kullanır ve bir test bunu doğrular. AES-256-GCM, HKDF ve SHA-2 tarayıcınızın **Web Crypto** özelliğini kullanır. Web Crypto scrypt sunmadığı için Locker scrypt'i (RFC 7914) kendisi uygular. Üçüncü taraf kriptografi kütüphanesi kullanılmaz.

## Bağlantı sırrı

Locker, sistemin güvenli rastgele sayı üretecini kullanarak **yeni bir 256 bitlik sır** oluşturur. `#` işaretinden sonra 43 karakterlik bir base64url değeri ve UTC'ye göre günlük bir ad alanı öneki kullanır:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Tarayıcılar `#` işaretinden sonraki bölümü web isteklerinde göndermez, bu yüzden sunucuya veya günlüklerine ulaşmaz. Ancak tarayıcı geçmişi, uzantılar, pano ve yapıştırdığınız uygulamalar bunu saklayabilir. Locker açılışta bunu adres çubuğundan kaldırır. Başka yerlerdeki kopyalar kalır.

## Bir sırdan iki değer

**HKDF-SHA-512**, tuz olarak "PrivacySafe Locker PLK3 key derivation" ardından bir NUL ve ad alanı, her çıktı için farklı bir etiketle:

| Çıktı | Etiket | Boyut | Kullanım |
|---|---|---|---|
| Genel depolama tanımlayıcısı | "public storage identifier" | 128 bit | Locker'ı sunucuda adlandırmak |
| Dosya anahtarı | "file-encryption AES-256-GCM" | 256 bit | Şifreleme ve çözme |

Kimlik anahtarı açığa çıkarmaz.

## Dosya biçimi (PLK3)

1. **24 baytlık bir başlık**: `PLK3`, kayıt boyutu (1 MB), üst veri uzunluğu, 8 baytlık rastgele bir **nonce öneki** ve kayıt sayısı.
2. **Şifreli üst veri**: ad, tür, gerçek boyut, dolgulu boyut.
3. **Şifreli kayıtlar**: dolgulu dosya, 1 MB'lık parçalar hâlinde.

Her biri **AES-256-GCM** ile şifrelenir:

- **Nonce:** 8 baytlık önek artı kayıt numarası. Anahtarlar her Locker'a özgüdür, bu yüzden bir anahtar altında nonce asla tekrarlanmaz.
- **Kimliği doğrulanmış veri:** başlık artı kayıt numarası. Kayıtları değiştirmek, sırasını bozmak, çıkarmak veya eklemek ya da başlığı düzenlemek şifre çözmeyi başarısız kılar.
- **Etiket:** kayıt başına 128 bit.

Kayıtlar büyük dosyaların akışını destekler ve bozulmayı ilk geçersiz kayıtta tespit eder. Bağımsız bir şifre çözücüyle doğrulanmış tam belirtim için kaynak koddaki CRYPTOGRAPHY.md dosyasına bakın.

## Boyutları gizleme

**Dosya boyutu:** Locker dosyaları sıfırlarla en az 256 KiB'a, ardından her ikiye katlamada sekiz boyut sınıfından birine kadar doldurur (en fazla yüzde 12,5 fazla). Dolgu şifreli ve doğrulanmıştır, bir limite sığdırmak için asla kırpılmaz. **Meta veri:** Şifrelemeden önce her zaman 4.096 bayt. Veri kayıtları 1 MiB'lık parçalar kullanır.

## Parolalar

**scrypt** ile güçlendirilir (N = 2^17, r = 8, p = 1; deneme başına 128 MB).

- **Bağlantı ve parola ifadesi:** Bağlantı sırrı scrypt tuzunu sağlar (etiket "passphrase salt"). Locker anahtarı iki sırrın birleşiminden türetir (etiket "file-encryption AES-256-GCM with passphrase"). Alıcı indirmeden önce parola ifadesini girer.
- **Yalnızca parola ifadesi:** Bağlantı rastgele bir konum belirteci ve tuz içerir, ama anahtar içermez. Koruma tamamen parola ifadesine bağlıdır. Tek başına dört kelime veya emoji, çevrim dışı tahmine karşı zayıf koruma sağlar. Bu modu kullanmak için bu riski kabul etmeniz gerekir. Bağlantı ve parola ifadesi tercih edilir.

Locker parola ifadelerinde büyük veya küçük harfi, boşlukları ve noktalama işaretlerini yok sayar. Bunları asla saklamaz veya göndermez.

## Anahtarı ayrı göndermek

Bağlantıyı sırrı olmadan paylaşın ve 43 karakterlik sırrı ayrı paylaşın. Alıcının tarayıcısı indirmeden önce anahtarın Locker ile eşleştiğini kontrol eder.

## Kısa bağlantılar

Kısa kod herkese açık kimliği gösterir. `#` işaretinden sonraki sır yönlendirme boyunca korunur ve asla sunucuya ulaşmaz.

## Alıcı tarafında

Alıcının tarayıcısı anahtarı türetir, Locker'ı indirir ve başlığı ve her kaydı kontrol eder. Dosyayı yalnızca tüm kontroller geçtikten sonra gösterir veya kaydeder. Kod çalıştırabilen dosyalar yalnızca indirilebilir ve asla sayfada açılmaz.

## Neden kuantum bilgisayarlara dayanır

Saklanan Locker'ları yalnızca simetrik kriptografi (AES-256-GCM, HKDF-SHA-512, scrypt ve SHA-2) korur. Dosya anahtarları asla kuantum bilgisayarların kırabileceği açık anahtar değişimini kullanmaz. Grover algoritması AES-256'ya yaklaşık 128 bitlik güç bırakır. Bu, saklanan dosyaları "şimdi topla, sonra çöz" saldırılarına karşı korur. HTTPS veya Tor bağlantıyı ayrıca korur. Zayıf bir parola ifadesi zayıf kalır.

## Yerel aktarım

**Nearby (beta):** WebRTC (DTLS) ve her yönde, özel eşleştirme kodlarından türetilen anahtarlarla AES-256-GCM kayıtları kullanır. İki taraf, dosyalarla ilgili herhangi bir bilgi gönderilmeden önce sekiz emojinin eşleştiğini doğrular. Ağ adresleri görünebilir. **Kamera kodları:** AES-256-GCM, kelimelerden (varsayılan dört, en fazla 24) PBKDF2-SHA-256 (600.000 tur) ile türetilen bir anahtar kullanır. Kaydedilen kodlar çevrim dışı tahmine olanak tanır. Güçlendirilmiş mod, özel bir 256 bitlik anahtar için ayrı bir QR kodu kullanır. Bkz. [Yerel aktarım](local-transfer.html).
