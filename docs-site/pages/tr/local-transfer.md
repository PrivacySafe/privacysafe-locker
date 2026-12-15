<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Yerel aktarım
description: Yakındaki bir cihaza doğrudan gönderin veya ağ olmadan kamera kodlarını kullanın.

Yanınızdaki bir cihaza doğrudan gönderin. Hiçbir şey Locker sunucusundan geçmez. Yerel aktarım, gizli fotoğraf ayrıntıları dahil orijinal dosyayı gönderir. Desteklenen meta verileri önce kaldırmak için bir Locker oluşturun.

## Nearby

Nearby (beta), sunucu sunduğunda varsayılan olarak açıktır. İsterseniz yerel aktarımda kapatabilirsiniz. QR okuyucusu olan bir tarayıcıya ve aynı yerel ağdaki iki cihaza ihtiyacınız vardır.

1. Gönderen: **{{ui:ltSend}}** seçeneğini seçin ve en fazla 16 dosya seçin (toplam 500 MB). Eşleştirme kodları oluşturun ve yalnızca alıcıya gösterin.
2. Alıcı: **{{ui:ltReceive}}** seçeneğini seçin. Her eşleştirme kodunu tarayın ve yanıt kodlarını gönderene gösterin.
3. Gönderen: Yanıtları tarayın. Sekiz emojinin tamamını yüz yüze karşılaştırın. Yalnızca eşleşiyorlarsa iki cihazda da onaylayın.
4. Her dosyayı kabul edin veya reddedin. Kabul edilen dosyaları **{{ui:ltSave}}** ile veya seçtiğiniz bir klasöre kaydedin.

Hiçbir aktarma, sinyal, STUN veya TURN sunucusu kullanılmaz. Eşleştirme kodlarını gizli tutun, paylaşmayın veya kaydetmeyin. Cihazlar ve ağlar bağlantı ayrıntılarını görebilir ve VPN bunları kapsamayabilir. Nearby onion adresleri üzerinden kullanılamaz. Locker aktarım geçmişi tutmaz. Klasör seçilmezse oturum başına en fazla 32 MB'ı bellekte tutar. Dosyaları yalnızca doğrulamadan geçtikten sonra kaydeder.

## Kamera kodları

Ağ gerekmez. Bir ekran QR kodlarını gösterir, diğer cihaz bunları tarar. Locker iki cihazda da açık olmalıdır.

1. Gönderen: **{{ui:ltSend}}** seçeneğini seçin, bir dosya seçin (en fazla 1 MB) veya metin yazın, ardından **{{ui:ltStart}}** seçeneğini seçin.
2. **Dört kelimeyi** gizlice paylaşın. Bunlar asla kodlara eklenmez.
3. Alıcı: Her kodu tarayın, kelimeleri girin ve kaydedin.

Her kod şifrelidir. Bir kaydın açılması için gizli kelimeler gerekir. Dört kelime yaklaşık 44 bitlik güç sağlar; bu nedenle çevrim dışı tahmin pahalı ama mümkündür. Daha güçlü koruma için güçlendirilmiş güvenliği kullanın ve rastgele anahtarının QR kodunu ayrı paylaşın. İkisini de kaydeden biri dosyayı açabilir. Kodları taramak, Android'deki Chrome gibi QR okuyucusu olan bir tarayıcı gerektirir.
