<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Gizle veya göster
menu: Gizle veya göster
description: Şifreli bir mesajı bir fotoğrafa veya metne gizleyin, ortaya çıkarın ya da gizli içerik olup olmadığını inceleyin. Beta; hepsi cihazınızda.

**{{ui:hrTitle}}**, kısa şifreli mesajları görüntülerin veya düz metnin içine gizler. İşletmeci kapatmadıysa, **{{ui:makeSecret}}** altında **{{ui:hrBeta}}** etiketli bir beta özelliğidir. Hiçbir şey cihazınızdan çıkmaz.

Locker mesajı gizlemeden önce şifreler. Gizli verileri bulan biri yine de parola ifadesine veya anahtara ihtiyaç duyar.

## Bir fotoğrafa mesaj gizleme

Bir PNG veya JPEG görüntüsü seçin. Locker diğer biçimleri, hasarlı dosyaları ve saydam renkli PNG'leri kodlarını çözmeden önce reddeder. Mesajınızı yazın, korumayı seçin, ardından **{{ui:hrHideBtn}}** seçeneğini seçin. Siz **{{ui:hrSave}}** seçeneğini seçmeden önce Locker sonucu kontrol eder. Yeni PNG'de kamera ayrıntıları veya konum meta verisi yoktur. Orijinal görüntünüz değişmez.

Kısayollar: **{{ui:hrShortcutLink}}** (bitti ekranı), **{{ui:hrShortcutPhoto}}** (gönderdiğiniz bir fotoğraf), **{{ui:hrShortcutSecret}}** (üretilmiş bir sır, **{{ui:more}}** altında), **{{ui:hrHideText}}** (bir notun altında).

Görüntüyü **dosya olarak** gönderin. Dönüştürme, yeniden boyutlandırma, düzenleme, ekran görüntüsü alma veya çoğu sosyal ağda paylaşma gizli mesajı yok eder.

## Korumayı seçin

- **{{ui:hrPassMode}}:** Varsayılan olarak dört kelime. Biri bunları çevrim dışı tahmin etmeye çalışabilir, bu yüzden bu modu düşük riskli mesajlar için kullanın.
- **{{ui:hrKeyMode}}:** 256 bitlik rastgele bir anahtar. Anahtarı ayrı gönderin, asla görüntü veya metinle birlikte göndermeyin.

## Gizli bir mesajı ortaya çıkarma

**{{ui:hrReveal}}** seçeneğini seçin, ardından görüntüyü veya metni seçin. Parola ifadesini veya anahtarı girin. Locker bağlantıları tıklanabilir bağlantı yerine düz metin olarak gösterir. Bir sorun varsa yalnızca hiçbir şey bulunamadığını söyler.

## Bir metne mesaj gizleme

Görünür metni ve gizli mesajı girin. **{{ui:hrHideBtn}}** seçeneğini seçin. Locker görünür metni değiştirmeden görünmez karakterler ekler. Bazı uygulamalar bu karakterleri kaldırır ve mesajı yok eder.

## Bir fotoğrafı veya metni inceleme

**{{ui:hrInspect}}**, metinde görünmez karakterleri, görüntülerde ise gizli ayrıntıları veya fazladan verileri arar. Boş bir sonuç hiçbir şeyin gizlenmediğini kanıtlamaz.

## Ne olmadığı

- **Fark edilemez değildir.** Analiz çoğu zaman gizli verileri ortaya çıkarır. Şifreleme mesajı gizli tutar.
- **Sırrından daha güçlü değildir.** Hassas mesajlar için **{{ui:hrKeyMode}}** seçin.
- **Dosyalar için değildir.** Görüntüler en fazla 16.337 bayt taşır, küçük görüntüler daha az. Metin en fazla 465 bayt taşır. Temel Latin alfabesi dışındaki karakterler karakter başına birden fazla bayt kullanır. Dosyalar için Locker kullanın.
- **İnceleme bir güvence değildir.** Locker boyut veya biçim nedeniyle kontrol edemediği her şeyi bildirir. Boş bir sonuç hiçbir şeyin gizlenmediğini asla kanıtlamaz. İnceleme gizli içeriği kaldırmaz.

Geliştiriciler: STEGANOGRAPHY_FORMAT.md dosyasına bakın.
