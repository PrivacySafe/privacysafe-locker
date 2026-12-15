<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Usalama
description: Jifunze jinsi Locker inavyosimba fiche data yako, ufikiaji unaweza kufanya nini, na usalama wa programu za wavuti unaishia wapi.

## Usimbaji

- **Kwenye kifaa chako:** Locker hugawa faili katika vipande na husimba fiche kila kipande kwa **AES-256-GCM**. Viungo vya kawaida hutoa funguo kutoka kwa siri mpya ya biti 256 kwa kutumia **HKDF-SHA-512**. Hali nyingine hutoa funguo kutoka kwa siri zinazohitaji. Locker hugundua uchezewaji wa kipande chochote.
- **Kaulisiri** hutumia **scrypt** (MB 128 kwa kila jaribio la kubahatisha) kwenye kifaa chako.
- **Ukubwa:** Ujazaji huficha ukubwa kamili wa faili ndogo.
- Seva hukagua kwamba data iliyopakiwa ina muundo unaotarajiwa wa Locker iliyosimbwa fiche. Haiwezi kusoma kilicho ndani kwa sababu haina ufunguo.

## Tabaka za ulinzi

Tabaka kadhaa huru hulinda faili zako, kuanzia ufunguo wa nasibu kwenye kifaa chako hadi muunganisho wa mtandao. Mchoro ulio hapa chini hutumia kijani kwa ulinzi wa faili, buluu kwa rekodi chache za seva, na rangi ya chungwa kwa usafirishaji na miunganisho.

## Ufikiaji si ufikiaji wa faili

Sehemu hizi nne hubaki tofauti:

| Sehemu | Inaweza | Haiwezi kamwe |
|---|---|---|
| Programu-jalizi ya WordPress | Kuunda mialiko; kukagua, kubadilisha kiwango au kumaliza ufikiaji iliouunda | Kupakia, kufungua, kuorodhesha au kufuta Locker, kuona viungo au funguo, au kuona ufikiaji mwingine |
| Huduma ya uidhinishaji | Kukagua ufikiaji na viwango, kutia sahihi tokeni za upakiaji zilizofichwa | Kuona upakiaji, Lockers au tokeni ilizotia sahihi |
| Huduma ya hifadhi | Kupokea upakiaji wenye tokeni isiyojulikana, kuhifadhi data iliyosimbwa | Kupokea misimbo ya ufikiaji; kupokea, kuunda au kushika funguo za faili; kuunganisha ufikiaji na faili |
| Kivinjari chako | Kutengeneza funguo, kusimba na kufungua usimbaji | Kutumia ufikiaji au mialiko kama funguo |

Yeyote aliye na anwani ya Locker anaweza kupakua data yake **iliyosimbwa fiche**. Lakini kuifungua kunahitaji siri za njia yake ya kushiriki: ufunguo wa kiungo, ufunguo tofauti au kaulisiri. Majaribio hujaribu kufungua Locker kwa tokeni ya utoaji iliyoibiwa, maneno ya ufikiaji, mialiko, misimbo ya kubatilisha na funguo za Locker nyingine. Hakuna kinachofanya kazi.

## Ustahimilivu wa kwantamu

Tazama [Ustahimilivu wa kwantamu](quantum.html) kwa maelezo. Locker hutumia kriptografia linganifu kwa faili zilizohifadhiwa (AES-256, HKDF, scrypt na SHA-2). Funguo za faili hazitumii kamwe ubadilishanaji wa funguo za umma. Muundo huu husaidia kustahimili mashambulizi ya "kusanya sasa, simbua baadaye" kutoka kwa kompyuta za kwantamu za siku zijazo.

## Kile ambacho hakuna programu ya wavuti inaweza kuahidi

- **Msimbo unaotolewa.** Mwendeshaji wa seva hudhibiti JavaScript anayotoa, na anaweza kuibadilisha ili kunasa unachoandika katika ziara za baadaye. Msimbo chanzi wa umma unaweza kukaguliwa. [Kiendelezi cha kivinjari](extension.html) huendesha msimbo wake uliojumuishwa.
- **Wapokeaji** wanaweza kuhifadhi nakala za maudhui yako au viungo vya kushiriki.
- **Kifaa chako:** Programu hasidi au vivinjari vilivyoingiliwa vinaweza kuona unachokiona.

## Ripoti tatizo

Tumia ufunguo wa GPG uliochapishwa kuripoti kwa faragha masuala ya usalama kwa security@privacysafe.net.
