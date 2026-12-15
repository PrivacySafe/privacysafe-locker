<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Yönetim
description: Davetleri, erişimi, planları, limitleri ve temizliği SSH üzerinden yönetim aracıyla yönetin.

Web tabanlı yönetim arayüzü yoktur. SSH ile bağlanın ve yönetim aracını hizmet hesabıyla çalıştırın:

```bash
privacysafe-locker-admin COMMAND [options]
```

Erişim komutları çalışan sunucuyla iletişim kurar. Erişim kodunu komut satırında kabul etmek yerine girmenizi isterler. `revoke` onay ister. Silme komutları siz `--execute` ekleyene kadar yalnızca önizleme gösterir. `--offline` seçeneğini yalnızca sunucu durdurulmuşken kullanın. Komutlar günlük veya geçmiş tutmadan mevcut durumu değiştirir.

## Davetler ve erişim

| Komut | Ne yapar |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Tek kullanımlık bir davet oluşturur. Bir kez gösterilir ve yalnızca karması saklanır. Oluşan erişimin süresi dolmaz. |
| `invite-cancel` | Kullanılmamış bir daveti iptal eder |
| `access-status` | Var olup olmadığı ve planı |
| `tier-set --tier T` | Kullanımı sıfırlamadan planı değiştirir |
| `revoke` | Erişimi kalıcı olarak sonlandırır ve kayıtlarını siler. Satın almayı doğruladıktan sonra onaylamak için REVOKE yazın. |
| `maintenance` | Süresi dolmuş davetleri ve takılı işlemleri temizler |

## Limitler

| Komut | Ne yapar |
|---|---|
| `limits-policy` | Dört planı ve sunucu limitlerini gösterir |
| `limits-show` | Geçerli limitler ve kalan miktar |
| `limits-set --uploads N --bytes N --max-file N` | Tek bir erişim için özel limitler |
| `limits-clear` | Plan limitlerine döner |
| `allowance-reset` | Kotayı hemen tamamen doldurur |

## Locker'lar ve bildirimler

Locker süresi dolan öğeleri otomatik olarak siler. Belirli bir gün sayısından eski Locker'ları silmek için aracı kullanın. Bildirilen bir Locker'ı da durdurabilirsiniz (kodu ile `disable`). Araç onu kimin oluşturduğunu bilemez, çünkü bu bilgi saklanmaz.

## WordPress eklentisi

[WordPress eklentisi](wordpress-plugin.html) için token oluşturmak üzere `provision-token` komutunu kullanın. Locker bunu bir kez gösterir. İstekler yalnızca birkaç dakika kabul edilir ve saklanmaz.

## Kripto piyasa fiyatları ve ödemeler

Kişi kartlarındaki para birimi dönüştürmeleri herkese açık fiyatları kullanır. Yükleyici, varsayılan olarak kapalı olan ayrı bir fiyat hizmeti kurar. Etkinleştirmek için:

1. CoinGecko API anahtarınızı yalnızca root'un okuyabileceği şekilde `/etc/privacysafe-locker/coingecko.key` içinde saklayın. Dosyayı oluşturmak için `sudo install -m 0400 /dev/null`, düzenlemek için `sudoedit` kullanın. Böylece anahtar kabuk geçmişinize girmez.
2. Şunu bir kez çalıştırın: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Planınızı, bakiyenizi ve CIA ile AUDD tokenlarının herkese açık bilgilerini kontrol eder.
3. `/etc/privacysafe-locker/market-data.env` içinde `MD_TRANSPORT=subscription` ayarlayın. `MD_PUBLISH_CONFIRMED=yes` satırını yalnızca CoinGecko bu akışı yayımlayabileceğinizi yazılı olarak onayladıysa ekleyin. Ardından `sudo systemctl enable --now privacysafe-locker-market-data` komutunu çalıştırın.

Hizmet, sabit bir varlık listesini sabit bir programla ister; ayda yaklaşık 108.000 istek. Katı bir aylık bütçe kullanımı sınırlar. CoinGecko'ya üyeleriniz hakkında hiçbir bilgi göndermez. Locker'ın diğer tüm özellikleri onsuz çalışır. Ayrıntılar için `tools/market-data/README.md` dosyasına bakın.

## Bakım ve kontroller

| Komut | Ne yapar |
|---|---|
| `doctor` | Klasör izinleri, dizinler ve günlük dosyaları için salt okunur kontroller; müşteri verisi olmadan |
| `privacy-audit` | Gizlilik ayarlarının salt okunur kontrolü. Barındırıcıyı, proxy'yi veya yedekleri kontrol etmez. |
| `defense-audit` | Hız limitlerini ve yüklemeler için boş alanı gösterir |
| `temp-cleanup` | 24 saatten eski tamamlanmamış yüklemeleri siler |
| `purge-older DAYS` | DAYS'ten eski tüm Locker'ların silinmesini önizler; silmek için `--execute --confirm-all` ekleyin |

Komutların ve seçeneklerin tam listesi için `privacysafe-locker-admin help` komutunu çalıştırın.
