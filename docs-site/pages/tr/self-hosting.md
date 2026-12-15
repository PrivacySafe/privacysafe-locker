<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Kendi sunucunuzda barındırma
description: Kendi Locker'ınızı nginx veya Apache ile, Tor ile ya da Tor olmadan kurup çalıştırın.

PrivacySafe Locker, GNU AGPL sürüm 3 veya sonrası kapsamında yüzde 100 özgür ve açık kaynaklı bir yazılımdır (FLOSS). Kendi sunucunuzu çalıştırın.

## Gereksinimler

Ubuntu 24.04 veya 26.04 LTS, Debian 13, Debian unstable ya da Trisquel 12 çalıştıran yeni bir sunucuya ihtiyacınız var. Alan adınız ve `www.` takma adı için DNS kayıtlarını ayarlayın. 80 ve 443 numaralı bağlantı noktalarını açın ve SSH'nin erişilebilir olduğundan emin olun. Docker da desteklenir.

## Kurulum

```bash
sudo ./install.sh
```

Ana alan adınızı girin (örneğin `privacysafe.example`). Ana alan adına yönlendiren `www.` takma adının sunulup sunulmayacağını seçin. Sertifika bildirimleri için bir e-posta adresi girin. Yükleyici herhangi bir şeyi değiştirmeden önce sunucuyu kontrol eder ve herhangi bir kontrol başarısız olursa durur. Ardından her şeyi kurar, doğrular ve onion adresini gösterir. Gözetimsiz kurulumlar ve diğer seçenekler için kaynak koddaki `deploy/FRESH_OS_INSTALL.md` dosyasına bakın. Rehberli kurulum dokuz kısa adımdan oluşur: dağıtım, hizmet planları, site adresi ve web sunucusu, HTTPS, Tor, herkese açık iletişim bilgileri, kötüye kullanıma karşı koruma, güvenlik güncellemeleri ve herhangi bir şey kurulmadan önce her değişikliğin gözden geçirilmesi. Kısa bağlantılar varsayılan olarak açıktır. 3. adımda daha da kısa bağlantılar için size ait kısa bir alan adı girebilirsiniz; bu alan adı yalnızca Locker’ınıza yönlendirir ve onion ziyaretçileri her zaman onion bağlantıları alır. Piyasa fiyatları isteğe bağlıdır ve gelişmiş ayarlardan yapılır. Sonunda her şeyin yalnızca çalıştığını değil, gerçekten işlediğini denetler.

Yeni kurulumlar herkese açık, ücretsiz bir **TEST** dağıtımıdır: Locker başına 25 MB, en fazla 3 gün saklanır. Davetle erişim, paketler ve anonim yükleme yetkilendirmesi için **PRODUCTION** (`--production`) seçin.

## Neleri kurar

- **Locker** bir hizmet hesabıyla çalışır. Şifreli Locker'ları veri dizininin içindeki rastgele adlı özel bir klasörde saklar (varsayılan `/var/lib/privacysafe-locker`; değiştirmek için `--data-dir`, uygulama konumu için `--prefix` kullanın). Yükleyici klasörü bir kez oluşturur ve klasör asla yeniden adlandırılmaz.
- Yalnızca TLS 1.3, HSTS, katı güvenlik başlıkları ve **kapalı erişim günlükleri** dahil sıkılaştırılmış **nginx veya Apache**. Bilinmeyen ana bilgisayar adları ve çıplak IP adresi reddedilir.
- Tor Browser'a duyurulan, tüm Locker için **bir Tor onion sitesi**.
- Otomatik olarak yenilenen Let's Encrypt **sertifikaları**.
- **Güncellemeler**: Yükleyici önce tüm paketleri günceller. nginx ve tor kendi projelerinden gelir. Node.js güncellemeleri dahil güvenlik güncellemeleri otomatik olarak kurulur.
- Süresi dolan Locker'ların **temizliği**.
- **Kötüye kullanım koruması**: siteyi isteklerle boğan kaynakların kısa, otomatik engellenmesi (yalnızca bellekte, hiçbir zaman günlüğe yazılmaz) ve sizin koyduğunuz engeller. Kaynak koddaki `docs/ABUSE_PROTECTION.md` dosyasına bakın.

## Yapılandırma

Saklama süresini, dosya boyutlarını, hız limitlerini, kısa bağlantıları, erişimi, planları ve WordPress bağlantısını `server.conf` içinde ayarlayın. Bu dosya ayrıca yardım kılavuzlarının adresini ve Tor ziyaretçileri için bağlantılı sitelerin onion adreslerini belirler. Kaynak koddaki `docs/CONFIGURATION.md` dosyasına bakın.

Sunucuyu SSH üzerinden `privacysafe-locker-admin` ile yönetin. Bkz. [Yönetim](administration.html).

## Kaynak kodu edinin

Kaynak kodu GNU AGPL sürüm 3 veya sonrası ile lisanslanmış olarak [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker) adresinden edinin.

## Nearby (deneysel)

Nearby beta aşamasındadır ve varsayılan olarak açıktır. Kapatmak için sunucu ayarlarında `"nearby": {"enabled": false}` ayarlayın ve sunucuyu yeniden başlatın. Kişiler yerel aktarımda da kapatabilir. Onion hizmetleri asla Nearby sunmaz.
