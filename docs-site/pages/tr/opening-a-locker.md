<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Adım adım Locker açma
menu: Locker açma
description: Locker açmayı, parola ifadesi veya anahtar girmeyi, dosyaları görüntüleyip indirmeyi, dosya uyarılarını ele almayı ve Locker bildirmeyi öğrenin.

Bir Locker bağlantısı mı aldınız? Herhangi bir modern tarayıcıda açın. Hesap veya uygulama gerekmez.

## Bağlantıyı açmak

**{{ui:openBtn}}** düğmesini görmek için bağlantıyı açın. Siz seçene kadar tarayıcınız şifreli dosyayı indirmez. Sohbet önizlemeleri bir açılma hakkı kullanmaz. Ardından tarayıcınız Locker'ı indirir ve cihazınızda şifresini çözer. Locker açıldığında anahtarı adres çubuğundan kaldırır.

## Parola isterse

**{{ui:ppNeeded}}**: Gönderenden parola ifadesini isteyin. Girin ve **{{ui:ppUnlock}}** seçeneğini seçin. Locker bunu cihazınızda kontrol eder (**{{ui:ppChecking}}**). Büyük veya küçük harf, boşluk ve kısa çizgi fark etmez. Şifreli Locker ilk denemenizde bir kez indirilir. Parola ifadesi yanlışsa Locker **{{ui:ppWrong}}** gösterir. Sonraki denemeler yeni bir indirme olmadan cihazınızda yapılır.

## Anahtar isterse

**{{ui:spKeyNeeded}}**, gönderenin anahtarı ayrı paylaştığı anlamına gelir. Anahtarı veya tam bağlantıyı yapıştırın. Locker herhangi bir şey indirmeden önce anahtarın bu Locker'a ait olduğunu kontrol eder.

## İçindekileri görmek

- **Notlar** biçimli görünür. Orijinal metni okumak için **{{ui:more}}** altında **{{ui:vwShowSource}}** seçeneğini seçin.
- **Görüntüler** ekranınıza sığar. **{{ui:vwActual}}** her pikseli gösterir. **{{ui:peRotate}}** görüntüyü çeyrek tur döndürür.
- Daha az hareket tercih ediyorsanız **hareketli görüntüler** durur. Oynatmak için **{{ui:vwPlay}}** seçeneğini seçin.
- Tarayıcınız biçimi destekliyorsa **ses ve video** burada oynatılır.
- **PDF'lerin** şifresi cihazınızda çözülür. Bir PDF okuyucu kullanmak için indirin.
- **Kişi kartları** ad, fotoğraf ve iletişim bilgilerini **{{ui:copy}}** ve **{{ui:cardSave}}** düğmeleriyle gösterir.
- Diğer dosyalar adlarını ve boyutlarını gösterir. Kaydetmek için **{{ui:download}}** seçeneğini seçin.

Şifresi çözülen dosyayı cihazınıza kaydetmek için **{{ui:download}}** seçeneğini seçin.

## Kod çalıştırabilecek dosyalar

Programlar, betikler ve makro içeren belgeler yalnızca indirilebilir ve uyarı gösterir. Bir dosyanın içeriği adıyla eşleşmezse, örneğin görüntü kılığındaki bir program, Locker da uyarır. Bu dosyaları yalnızca gönderene güveniyorsanız açın.

## Son açılış

Bu izin verilen son açılışsa Locker **{{ui:vnGone}}** gösterir.

## Açılamazsa

**{{ui:cantOpen}}** Locker her durumda aynı mesajı kullanır, böylece bağlantı artık var olmayan bir Locker hakkında hiçbir şey açığa çıkarmaz. Gönderenden yeni bir bağlantı isteyin.

## Bir Locker'ı bildirmek

**{{ui:reportTitle}}**, işletmecinin kötüye kullanım bildirim sayfasını yeni bir sekmede açar. Locker kodunu bildiriminize kopyalayın. Locker'ın kendisi hiçbir şey göndermez ve kod onu açamaz. İşletmeci bu kodla Locker'ı devre dışı bırakabilir.
