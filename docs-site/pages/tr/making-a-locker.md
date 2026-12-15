<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Adım adım Locker oluşturma
menu: Locker oluşturma
description: Ana ekranı, kilitleme adımını ve tamamlanma ekranını inceleyin.

Her ekranı ve seçeneklerini inceleyin. Hızlı bir giriş için [Başlarken](get-started.html) sayfasına bakın.

## Ana ekran

| Düğme | Ne yapar |
|---|---|
| **{{ui:tileMemo}}** | Bir not yazın veya yapıştırın ya da bir dosya bırakın, sonra **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | **{{ui:settings}}** içindeki boyuta kadar herhangi bir dosya |
| **{{ui:recStart}}** | **{{ui:capVideo}}** veya **{{ui:capVoice}}** (desteklenen yerlerde **{{ui:capPhoto}}**) |
| **{{ui:tileContact}}** | Bir kişi kartı |
| **{{ui:tileSecret}}** | Parolalar, parola ifadeleri, kodlar ve sağlama toplamları ([Araçlar](tools.html)) |
| **{{ui:ltTitle}}** | Yanınızdaki bir cihaza gönderin ([Yerel aktarım](local-transfer.html)) |

Bir dosyayı sayfaya bırakabilir veya **{{ui:paste}}** seçeneğini seçebilirsiniz. Başlıklar, listeler ve önizleme için **{{ui:formattedMemo}}** kullanın. Locker taslak kaydetmez. Tarayıcınız gönderilmemiş çalışmadan ayrılmadan önce sorar. Sunucu erişim kodu istiyorsa erişiminizi açmanız istenir ([Erişim](access.html)).

## Sesli notlar ve videolar

Tarayıcınızda sesli veya görüntülü not kaydetmek için **{{ui:recStart}}** kullanın. Kayıt sırasında bir ses seçin. **{{ui:vcLower}}**, **{{ui:vcHigher}}** ve **{{ui:vcRobot}}** sesinizi gizler. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** ve **{{ui:vcCave}}** eğlence içindir. Locker yalnızca değiştirilmiş sesi kaydeder. Ses gizleme başlatılamazsa hiçbir şey kaydedilmez. Ses gizleme tanınmayı zorlaştırır ama imkânsız kılmaz. Uygulama değiştirdiğinizde kayıt durur.

## Kilitleme adımı

Seçtiğiniz içeriği ve kısa bir özeti görürsünüz. Tüm seçenekler için **{{ui:change}}** seçeneğini seçin.

### Son kullanma

Bir süre seçin veya tam bir tarih ve saat için **{{ui:loChoose}}** seçeneğini seçin (**{{ui:loZone}}** ile). Sunucunun üst sınırı geçerlidir.

### Kaç kez açılabileceği

Sınırsız açılmaya izin verin veya sunucunun üst sınırı içinde bir sayı belirleyin. Kullanılamayan bir Locker'ın süresi dolmuş, limitine ulaşmış veya silinmiş olabilir. Locker onu kimin açtığını asla açığa çıkarmaz.

### Tek görüntüleme

**{{ui:loViewOnce}}** bir kez açılır, ardından kendini siler. 2, 3, 5 veya 10 açılış da seçebilirsiniz.

### Kısa bağlantı

**{{ui:loShort}}** daha kısa bir bağlantı oluşturur. Anahtar `#` işaretinden sonra kalır. Bkz. [Paylaşma](sharing.html#short-links).

### Gizli fotoğraf ve dosya ayrıntıları

**{{ui:loMetaPhoto}}** varsayılan olarak açıktır. Desteklenen fotoğraflardan konum ve kamera ayrıntılarını kaldırır. Bu mümkün değilse Locker, orijinali olduğu gibi şifreli göndermeden önce sorar. Görünür görüntüyü de kontrol edin.

### Parola ekleyin

**{{ui:ppAdd}}** ile alıcıların bağlantıya *ve* parola ifadesine ihtiyacı olur. **{{ui:ppNewWords}}** veya **{{ui:ppEmoji}}** ile bir tane oluşturun. Şunlardan birini seçin:

- **{{ui:ppModeBoth}}** (en güçlü) veya
- **{{ui:ppModeOnly}}** (bağlantıda anahtar yoktur; çevrim dışı tahmine direnmek için uzun bir parola ifadesi kullanın).

Parola ifadesini ayrı paylaşın. Locker onu kurtaramaz.

**{{ui:lockIt}}** seçeneğini seçin. Cihazınız içeriği şifreler ve yalnızca şifreli verileri yükler.

## Bitti ekranı

- **Bağlantı**, siz **{{ui:spShow}}** seçeneğini seçene kadar gizlidir. Göstermeden kopyalamak için **{{ui:copy}}** seçeneğini seçin.
- **{{ui:sendIt}}** telefonunuzun paylaşım menüsünü açar.
- **{{ui:shMoreWays}}**: **{{ui:qrBtn}}**, bağlantıyı ve anahtarı farklı uygulamalarla paylaşmak için **{{ui:spSeparately}}** ve bağlantıyı bir görüntüde gizleme seçeneği.
- **{{ui:more}}**: **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** ve diğer seçenekler.
- Bitiş süresi ve kalan açılışlar.

Uygulama değiştirdiğinizde Locker sırları yeniden gizler.

## Ayrıldıktan sonra

Bu cihaz, daha sonra **{{ui:deleteNow}}** kullanabilmeniz için yalnızca silmeye yarayan bir anahtar tutar. Bu kaydı kaldırmak için **{{ui:vwForgetBtn}}** seçeneğini seçin. Locker hiçbir bağlantı, şifre çözme anahtarı veya içerik tutmaz.
