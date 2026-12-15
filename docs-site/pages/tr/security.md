<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Güvenlik
description: Locker'ın verilerinizi nasıl şifrelediğini, erişimin neler yapabildiğini ve web uygulaması güvenliğinin nerede bittiğini öğrenin.

## Şifreleme

- **Cihazınızda:** Locker dosyaları parçalara ayırır ve her parçayı **AES-256-GCM** ile şifreler. Standart bağlantılar anahtarları yeni bir 256 bitlik sırdan **HKDF-SHA-512** ile türetir. Diğer modlar anahtarları gerektirdikleri sırlardan türetir. Locker herhangi bir parçada kurcalamayı tespit eder.
- **Parola ifadeleri** cihazınızda **scrypt** (tahmin başına 128 MB) kullanır.
- **Boyutlar:** Dolgu küçük dosyaların tam boyutunu gizler.
- Sunucu, yüklenen verilerin beklenen şifreli Locker biçiminde olduğunu kontrol eder. Anahtarı olmadığı için içindekini okuyamaz.

## Koruma katmanları

Cihazınızdaki rastgele anahtardan ağ bağlantısına kadar birkaç bağımsız katman dosyalarınızı korur. Aşağıdaki diyagram dosya koruması için yeşil, sınırlı sunucu kayıtları için mavi, taşıma ve bağlantılar için turuncu kullanır.

## Erişim, dosya erişimi değildir

Bu dört parça ayrı kalır:

| Parça | Yapabilir | Asla yapamaz |
|---|---|---|
| WordPress eklentisi | Davet oluşturmak; kendi oluşturduğu erişimi denetlemek, planını değiştirmek veya sonlandırmak | Locker yüklemek, açmak, listelemek veya silmek, bağlantı ya da anahtar görmek, başka erişimleri görmek |
| Yetkilendirme hizmeti | Erişimi ve kotaları denetlemek, körleştirilmiş yükleme token'larını imzalamak | Yüklemeleri, Locker'ları veya imzaladığı token'ları görmek |
| Depolama hizmeti | Anonim token'lı yüklemeleri kabul etmek, şifreli verileri saklamak | Erişim kodu almak; dosya anahtarı almak, oluşturmak veya tutmak; erişimi dosyalarla ilişkilendirmek |
| Tarayıcınız | Anahtar üretmek, şifrelemek ve çözmek | Erişimi veya davetleri anahtar olarak kullanmak |

Bir Locker'ın adresine sahip olan herkes onun **şifreli** verilerini indirebilir. Ancak açmak için paylaşım yönteminin sırları gerekir: bağlantı anahtarı, ayrı bir anahtar veya bir parola ifadesi. Testler çalınmış bir sağlama tokenı, erişim kelimeleri, davetler, iptal kodları ve diğer Locker'ların anahtarlarıyla Locker açmayı dener. Hiçbiri işe yaramaz.

## Kuantum direnci

Ayrıntılar için [Kuantum direnci](quantum.html) sayfasına bakın. Locker saklanan dosyalar için simetrik kriptografi (AES-256, HKDF, scrypt ve SHA-2) kullanır. Dosya anahtarları asla açık anahtar değişimi kullanmaz. Bu tasarım, gelecekteki kuantum bilgisayarların "şimdi topla, sonra çöz" saldırılarına direnmeye yardımcı olur.

## Hiçbir web uygulamasının söz veremeyecekleri

- **Sunulan kod.** Sunucu işletmecisi sunduğu JavaScript'i kontrol eder ve sonraki ziyaretlerde yazdıklarınızı yakalamak için değiştirebilir. Herkese açık kaynak kod incelenebilir. [Tarayıcı uzantısı](extension.html) kendi paketlenmiş kodunu çalıştırır.
- **Alıcılar** içeriğinizin veya paylaşım bağlantılarının kopyalarını saklayabilir.
- **Cihazınız:** Kötü amaçlı yazılımlar veya ele geçirilmiş tarayıcılar sizin gördüklerinizi görebilir.

## Sorun bildirin

Güvenlik sorunlarını security@privacysafe.net adresine gizlice bildirmek için yayımlanan GPG anahtarını kullanın.
