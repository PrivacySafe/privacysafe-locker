<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Locker paylaşma
menu: Paylaşma
description: Bir Locker'ı nasıl paylaşacağınızı seçin: bağlantılar, kısa bağlantılar, QR kodları, parola ifadeleri, ayrı anahtarlar ve tek seferlik görüntüleme.

## Locker bağlantısı paylaşın

Standart bir paylaşım bağlantısı şöyle görünür: `https://your-locker/#key`. `#` işaretinden sonraki bölüm anahtardır. Tarayıcılar bunu sunucuya göndermez. Locker açılışta bunu adres çubuğundan kaldırır. **Tam bağlantıya sahip olan herkes o Locker'ı açabilir,** bu yüzden yalnızca hedeflenen alıcıyla paylaşın. Yalnızca parola ifadeli bağlantılar anahtar içermez.

## Kısa bağlantılar

Kısa bağlantılar, işletmeciniz kapatmadıysa varsayılan olarak açıktır; herhangi bir Locker için kapatabilirsiniz. Kısa bağlantı `#` işaretinden sonra yalnızca anahtarı taşır ve tam bağlantının yaklaşık yarısı uzunluğundadır. Sunucu Locker'ın rastgele tanımlayıcısını ve anahtardan türetilmiş, anahtara geri çevrilemeyen bir değeri saklar. **{{ui:spSeparately}}** ile anahtarsız bağlantı kısa bir `/s/` adresi olur.

## QR kodları

Tamamlanma ekranında bağlantıyı QR kodu olarak göstermek için **{{ui:shMoreWays}}** › **{{ui:qrBtn}}** seçeneğini seçin. Dokunana kadar bulanık kalır.

## Parola ifadesi ekleyin

İkinci bir sır ekleyin ve yüz yüze ya da başka bir uygulamayla ayrı gönderin. Kilitleme adımında **{{ui:more}}** bölümünü açın ve seçin:

- **Bağlantı ve parola ifadesi:** İkisi de gereklidir.
- **Yalnızca parola ifadesi:** Bağlantıda anahtar yoktur. Bağlantıya sahip olan herkes şifreli Locker'ı indirip parola ifadesini çevrim dışı tahmin edebilir. 12 ila 24 oluşturulmuş kelime kullanın veya hassas dosyalar için bağlantı ve parola ifadesini kullanın.

Locker her tahmini yavaşlatmak için scrypt kullanır. Parola ifadesini kurtaramaz.

## Anahtarı ayrı gönderin

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** size anahtarsız bir bağlantı ve tek başına anahtarı verir. Bunları iki farklı kanaldan gönderin. Hiçbiri tek başına Locker'ı açmaz.

## Yer imleri

Bir Locker'ı bu sekmede yeniden paylaşmak üzere elinizin altında tutmak için **{{ui:bmAdd}}** seçeneğini kullanın: Kopyala, Paylaş, QR kodu ve Kaldır. Yer imleri hiçbir yere kaydedilmez ve sekmeyi kapattığınızda ya da yeniden yüklediğinizde kaybolur. Saklamak için yer imi listesini açın ve **{{ui:bmExport}}** seçeneğini kullanın: parola ifadesiyle korunan şifreli bir dosya ya da dosyayı ele geçiren herkesin kullanabileceği düz metin. **{{ui:bmImport}}** onları geri getirir. İkisi de yalnızca cihazınızda gerçekleşir; hiçbir şey yüklenmez.

## Bir kez görüntüle ve açılış sınırları

**{{ui:loViewOnce}}** veya başka bir açılma limiti seçin. Kullanılamayan bir Locker'ın süresi dolmuş, limitine ulaşmış veya silinmiş olabilir. Locker onu kimin açtığını açığa çıkarmaz. Son açılışta alıcıyı bir kopya kaydetmeye davet eder.

## Bir Locker’ı erken silin

Locker'ı oluşturan cihazda açın. **{{ui:more}}** altında **{{ui:vwDelete}}** seçeneğini seçin. Yalnızca silme kaydını kaldırmak için **{{ui:vwForgetBtn}}** seçeneğini seçin.

## Kişi kartları

Adınızı, fotoğrafınızı ve iletişim bilgilerinizi şifreli bir Locker'da paylaşın. Dışa aktarma dosyaları (QR kodu, vCard, PDF ve görüntü) **şifreli değildir**. İstisnası **{{ui:exEnc}}**: parola ifadesiyle korunur, cihazınızda oluşturulur ve İçe aktar ile yeniden açılır.
