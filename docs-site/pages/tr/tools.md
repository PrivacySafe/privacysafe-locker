<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Notlar, fotoğraflar, kayıtlar ve sırlar
menu: Araçlar
description: Cihazınızda biçimli notlar yazın, fotoğraf düzenleyin, ses ve video kaydedin ve sırlar oluşturun.

## Notlar

Ana ekranda bir not yazın veya başlıklar, listeler, bağlantılar ve önizleme için **{{ui:formattedMemo}}** seçeneğini seçin. Locker notları dosyalar gibi şifreler ve alıcıya biçimli olarak gösterir.

## Fotoğraflar

Bir fotoğraf çekin veya seçin. Kilitlemeden önce **{{ui:peEdit}}** ile şunları yapın:

- **Gizleyin:** Bir alanı bulanıklaştırmak (varsayılan), pikselleştirmek veya doldurmak için fırça ya da kutu kullanın. Tarayıcınız yüz algılamayı destekliyorsa **{{ui:peFaces}}** görünür. Hassas metni gizlemek için **{{ui:peFill}}** kullanın. Bulanıklaştırma ve pikselleştirme bazen geri alınabilir.
- Altı renkle **{{ui:peDraw}}**, **{{ui:peText}}** ekleyin veya **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** ve **{{ui:peFlip}}** kullanın.

Locker düzenlemelerinizi yeni bir görüntüye uygular. Varsayılan olarak açık olan **{{ui:loMetaPhoto}}** ile JPEG, PNG ve WebP'den desteklenen meta verileri kaldırmayı dener. Şifrelemeden önce MP4, MOV, M4A ve 3GP kayıtlarından desteklenen konum meta verilerini de kaldırmayı dener. Her biçimden her ayrıntıyı kaldıramaz. Kaldırma başarısız olursa veya biçim desteklenmiyorsa Locker orijinali göndermeden önce sorar. Görünür içeriği de kimlik belirleyici ayrıntılar için kontrol edin.

## Ses ve video

Sesli notları ve videoları doğrudan tarayıcıda kaydedin. Kamera ve mikrofon yalnızca kayıt aracı açıkken çalışır. Yüksek frekans koruması, bazı izleme işaretçilerinin kullandığı 17,8 kHz üzerindeki gizli tonları izler. Bir ton algılarsa kaydı durdurur, ama kaynağını belirleyemez. Algılama izlemeyi kanıtlamaz. Koruma, kaydedilen dosyalardan tonları kaldırmak yerine kaydı durdurur.

## Sırlar

Cihazınızda parolalar, parola ifadeleri, doğrulama kodları, kelime anahtarları ve sağlama toplamları oluşturmak için **{{ui:makeSecret}}** kullanın. PrivacySafe piksel kodunu da okuyabilir. Bir Locker'da paylaşmadıkça hiçbir şey cihazınızdan çıkmaz. Sonuçlar dokunana kadar bulanık kalır.

Bir sır türü seçin. Listeye dönmek için **{{ui:back}}** seçeneğini seçin. Sonucunuz önce görünür; gösterme, gizleme veya daha fazla oluşturma seçenekleriyle birlikte. Sırrı **{{ui:settings}}** altında ayarlayın.

Parola ifadeleri ve kelime anahtarları [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist) listesini kullanır. 2.048 dostça, iş ortamına uygun kelime içerir. Sır araçları [PrivacySafe Bot](https://privacysafe.bot)'tan esinlenmiştir.

Doğrulama kodu, bir Locker'ın hedeflenen alıcıya ulaştığını onaylamaya yardımcı olur. Kodu bir Locker'da paylaşın ve bir arama sırasında karşılaştırın. Kişiyi yalnızca sesini veya yüzünü zaten tanıyorsanız tanımlamaya yardımcı olur. Mevcut olduğunda, şifreli bir mesajı görüntüde veya metinde gizlemek için **{{ui:hrTitle}}** kullanın (bkz. [Gizle veya göster](hide-or-reveal.html)).
