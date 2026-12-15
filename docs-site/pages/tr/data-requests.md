<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Veri talepleri
description: Bir Locker işletmecisinin veri talepleri hakkında ne söyleyebileceği ve başka hangi kayıtların kontrol edilmesi gerektiği.

Bu teknik bir bilgi notudur, hukuki tavsiye değildir. Bir talebe yanıt vermeden önce kontrolünüzdeki tüm kayıtları kontrol edin. Yasal olarak saklamanız gereken hiçbir şeyi asla silmeyin.

## Uyarlayabileceğiniz bir açıklama

Bu beyanı kullanmadan önce kendi kurulumunuzla karşılaştırın. Uygulamanın kayıtlarını açıklar. Web sunucusu, barındırıcı, yedekler ve mağaza başka kayıtlar tutabilir.

> PrivacySafe Locker dosya içeriğini gönderenin tarayıcısında şifreler. Standart bağlantıda şifre çözme sırrı `#` işaretinden sonra gelir. Tarayıcılar bu bölümü web isteklerinde göndermez. Diğer modlar ayrı bir anahtar veya parola ifadesi gerektirir. Sunucu bu sırları asla almaz ve saklanan dosyaların şifresini çözemez. Locker'da hesap yoktur. Ad, e-posta adresi, telefon numarası, kullanıcı adı, parola veya ödeme bilgisi toplamaz ya da saklamaz. Locker oluşturmak için erişim gereken yerlerde tek kullanımlık bir davet bunu kurar ve erişim kelimeleri veya emojileri bunu açar. Yalnızca rastgele bir kimlik, plan, mühürlü doğrulama verisi ve yükleme bakiyesi saklarız. Erişimin süresi dolmaz ve sonlandırılan erişim tamamen silinir. Uygulama, saklanan bir dosyayı onu oluşturan erişimle ilişkilendiren hiçbir kayıt tutmaz. IP adreslerini veya yükleme günlüklerini saklamaz. Şifreli dosyalar süreleri dolduğunda otomatik olarak silinir.

## Neler var olabilir

- Henüz süresi dolmamış şifreli Locker'lar; boyutları, son kullanma zamanları ve kalan açılışlarıyla.
- Erişim başına kayıtlar (bkz. [Gizlilik](privacy.html)) ve kullanılmamış davetlerin özetleri.
- WordPress eklentisi kullanılıyorsa: yönetim referanslarının anahtarlı parmak izleri, her erişimle birlikte silinir; eklentinin istekleri asla saklanmaz (bkz. [Sunucunun sakladıkları](what-the-server-keeps.html)).

## Başka yerlere de bakın

Web sunucusu ve proxy günlüklerini (birlikte gelen şablonlarda kapalı), barındırma kayıtlarını, yedekleri, kabuk geçmişini ve yazışmalarınızı da kontrol edin. Örneğin bir daveti nasıl paylaştığınıza dair bir kaydınız olabilir. WordPress eklentisi kullanan bir site gibi erişim veren bir site, şu anda kimin erişimi olduğuna dair kendi kayıtlarını tutar. Locker bu kayıtların hiçbirini tutmaz.
