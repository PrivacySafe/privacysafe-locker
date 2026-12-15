<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Anonim yükleme yetkilendirmesi
description: Locker'ın, erişim bilgileriniz şifreli dosyalarınıza hiç eşlik etmeden yüklemeleri nasıl yetkilendirdiği.

Locker oluşturmanın erişim gerektirdiği yerlerde Locker anonim yükleme yetkilendirmesi kullanır. Erişim bilgileriniz şifreli dosyalarınıza asla eşlik etmez: bir hizmet erişiminizi denetler, ayrı bir hizmet de Locker'larınızı saklar.

## Nasıl çalışır

- **Token almak:** Cihazınız erişiminizi yetkilendirme hizmetine kanıtlar. Hizmet kotanızı denetler, ondan düşer ve tek bir yükleme için bir token imzalar. İmza kördür: yetkilendirme hizmeti imzaladığı token'ı asla görmez.
- **Yüklemek:** Cihazınız şifreli Locker'ı bu token ile yükler. Depolama hizmeti token'ı denetler ve yalnızca bir kez kabul eder. Erişim kodunuz, oturumunuz ve diğer erişim bilgileriniz ona asla ulaşmaz.
- **Herkes aynı görünür:** Herkes aynı birkaç boyut sınıfında, beş dakikada bir değişen aynı anahtarlarla imzalanmış token'lar alır. Bir token kime ait olduğunu söylemez.
- **Onları bağlayan hiçbir şey yok:** Locker hangi token'ın kime verildiğini ya da hangi yüklemenin onu kullandığını kaydetmez. Kullanılmış token'lar yalnızca bellekte, beş dakikaları dolana kadar tutulur.

## Neyi korur, neyi korumaz

- **Bir yüklemenin hangi erişimden geldiğini korur.** Locker'larınızı saklayan hizmet bunu bilemez ve sakladığı hiçbir şey erişiminizi dosyalarınıza bağlamaz.
- **Ağ adresinizi ya da zamanlamayı gizlemez.** Sunucular bağlantıları yine görür. Hizmeti veya ağınızı izleyen biri, bir yüklemeyi hemen öncesinde verilmiş bir token ile eşleştirebilir. Adresinizi gizlemek için Tor kullanın.
- **Verilmiş token'lar tek tek iptal edilemez.** Erişimi sonlandırmak yeni token'ları hemen durdurur. Verilmiş olanların süresi beş dakika içinde dolar. Paylaştığınız Locker'lar etkilenmez.
- **Yüklemeleri yetkilendirir; dosyalarınızı şifrelemez.** Dosya şifrelemesi ayrıdır ve cihazınızda oluşturulan anahtarları kullanır. Token imzaları 4096 bit RSA kullanır; büyük bir kuantum bilgisayar bunu kırabilir. Bu yalnızca kotadan fazla yüklemeye izin verirdi, dosyalarınızı okumaya asla. Bkz. [Kuantum direnci](quantum.html).

## Ne zaman kullanılır

Locker oluşturmanın erişim gerektirdiği yerlerde her yükleme bunu kullanır. Erişiminizi bir yüklemeyle birlikte gönderen bir yedek yol yoktur: Locker token alamazsa yükleme durur. Erişim gerektirmeyen sunucuların yetkilendirecek bir şeyi yoktur.

## Teknik ayrıntılar

Locker, anonim yükleme yetkilendirmesini IETF'nin Privacy Pass standartlarıyla (RFC 9576, RFC 9577 ve RFC 9578; kör RSA imzaları RFC 9474'ten) 4096 bit anahtarlar ve Locker ile gelen bir uygulama kullanarak gerçekleştirir. Anahtarlar daha uzun olduğu için token'ları başka Privacy Pass yazılımlarıyla çalışmaz. Ayrıca bkz. [Sunucunun tuttukları](what-the-server-keeps.html).
