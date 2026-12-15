<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Jinsi usimbaji fiche unavyofanya kazi
menu: Jinsi usimbaji fiche unavyofanya kazi
description: Jifunze kuhusu usimbaji fiche wa Locker, siri za kiungo, utoaji wa funguo, muundo wa PLK3, kujaza na kaulisiri.

Huhitaji maelezo haya ili kutumia Locker. Yapo kwa wale wanaotaka kuthibitisha jinsi inavyofanya kazi. Msimbo wa usimbaji fiche uko katika `client/js/encryption.js`. Kiendelezi hutumia nakala inayofanana kabisa, na jaribio huthibitisha hilo. AES-256-GCM, HKDF na SHA-2 hutumia **Web Crypto** ya kivinjari chako. Locker hutekeleza scrypt (RFC 7914) kwa sababu Web Crypto haiitoi. Hakuna maktaba ya kriptografia ya mtu wa tatu inayotumika.

## Siri ya kiungo

Locker huunda **siri mpya ya biti 256** kwa kutumia jenereta salama ya nambari nasibu ya mfumo. Hutumia thamani ya base64url ya herufi 43 baada ya `#` na kiambishi awali cha nafasi ya majina cha kila siku kwa UTC:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Vivinjari havitumi sehemu iliyo baada ya `#` katika maombi ya wavuti, kwa hiyo haifiki kwenye seva wala kumbukumbu zake. Lakini historia ya kivinjari, viendelezi, ubao wa kunakili na programu unazobandika ndani yake zinaweza kuihifadhi. Locker huiondoa kwenye upau wa anwani wakati wa kufungua. Nakala zilizo mahali pengine hubaki.

## Thamani mbili kutoka siri moja

**HKDF-SHA-512**, chumvi ikiwa "PrivacySafe Locker PLK3 key derivation" pamoja na NUL na nafasi ya majina, na lebo tofauti kwa kila tokeo:

| Tokeo | Lebo | Ukubwa | Matumizi |
|---|---|---|---|
| Kitambulisho cha hifadhi cha umma | "public storage identifier" | biti 128 | Kuipa Locker jina kwenye seva |
| Ufunguo wa faili | "file-encryption AES-256-GCM" | biti 256 | Kusimba na kufungua usimbaji |

Kitambulisho hakifichui ufunguo.

## Muundo wa faili (PLK3)

1. **Kichwa cha baiti 24**: `PLK3`, ukubwa wa rekodi (MB 1), urefu wa metadata, **kiambishi cha nonce** cha nasibu cha baiti 8, na idadi ya rekodi.
2. **Metadata iliyosimbwa**: jina, aina, ukubwa halisi, ukubwa uliojazwa.
3. **Rekodi zilizosimbwa**: faili iliyojazwa katika vipande vya MB 1.

Kila kimoja husimbwa kwa **AES-256-GCM**:

- **Nonce:** kiambishi cha baiti 8 pamoja na namba ya rekodi. Funguo ni za kipekee kwa kila Locker, kwa hiyo nonce hairudiwi kamwe chini ya ufunguo mmoja.
- **Data iliyothibitishwa:** kichwa pamoja na namba ya rekodi. Kubadilisha, kupanga upya, kuondoa au kuongeza rekodi, au kuhariri kichwa, hufanya ufunguaji ushindwe.
- **Lebo ya uthibitisho:** biti 128 kwa kila rekodi.

Rekodi zinaauni utiririshaji wa faili kubwa na hugundua uharibifu kwenye rekodi ya kwanza isiyo halali. Tazama CRYPTOGRAPHY.md katika msimbo chanzi kwa maelezo kamili, yaliyothibitishwa na kisimbuzi huru.

## Kuficha ukubwa

**Ukubwa wa faili:** Locker hujaza faili kwa sifuri hadi angalau KiB 256, kisha hadi mojawapo ya madaraja manane ya ukubwa kwa kila mara mbili (hadi asilimia 12.5 juu ya kiwango cha chini). Ujazaji umesimbwa fiche na kuthibitishwa, na haupunguzwi kamwe ili kutoshea kikomo. **Metadata:** daima baiti 4,096 kabla ya usimbaji fiche. Rekodi za data hutumia vipande vya MiB 1.

## Manenosiri ya maneno

Huimarishwa kwa **scrypt** (N = 2^17, r = 8, p = 1; MB 128 kwa kila kisio).

- **Kiungo na kaulisiri:** Siri ya kiungo hutoa chumvi ya scrypt (lebo "passphrase salt"). Locker hutoa ufunguo kutoka kwa siri zote mbili pamoja (lebo "file-encryption AES-256-GCM with passphrase"). Mpokeaji huweka kaulisiri kabla ya kupakua.
- **Kaulisiri pekee:** Kiungo kina kitambulishi cha mahali cha nasibu na chumvi, lakini hakina ufunguo. Ulinzi unategemea kaulisiri kabisa. Maneno au emoji nne peke yake hutoa ulinzi dhaifu dhidi ya kubahatisha nje ya mtandao. Lazima ukubali hatari hii ili kutumia hali hii. Kiungo na kaulisiri ni bora zaidi.

Locker hupuuza herufi kubwa au ndogo, nafasi na alama za uakifishaji katika kaulisiri. Haiwezi kamwe kuzihifadhi wala kuzituma.

## Kutuma ufunguo kando

Shiriki kiungo bila siri yake, na ushiriki siri ya herufi 43 kando. Kivinjari cha mpokeaji hukagua kabla ya kupakua kwamba ufunguo unalingana na Locker.

## Viungo vifupi

Msimbo mfupi huelekeza kwenye kitambulisho cha umma. Siri iliyo baada ya `#` hubaki wakati wa kuelekezwa upya na haifiki kamwe kwenye seva.

## Upande wa mpokeaji

Kivinjari cha mpokeaji hutoa ufunguo, hupakua Locker, na hukagua kichwa na kila rekodi. Huonyesha au kuhifadhi faili tu baada ya ukaguzi wote kupita. Faili zinazoweza kuendesha msimbo ni za kupakua tu na hazifunguliwi kamwe ndani ya ukurasa.

## Kwa nini inastahimili kompyuta za kwantamu

Kriptografia linganifu pekee (AES-256-GCM, HKDF-SHA-512, scrypt na SHA-2) ndiyo hulinda Locker zilizohifadhiwa. Funguo za faili hazitumii kamwe ubadilishanaji wa funguo za umma, ambao kompyuta za kwantamu zinaweza kuuvunja. Algoriti ya Grover huiachia AES-256 takriban biti 128 za nguvu. Hii hulinda faili zilizohifadhiwa dhidi ya mashambulizi ya "kusanya sasa, simbua baadaye". HTTPS au Tor hulinda muunganisho kando. Kaulisiri dhaifu hubaki dhaifu.

## Uhamisho wa karibu

**Nearby (beta):** Hutumia WebRTC (DTLS) na rekodi za AES-256-GCM katika kila upande, kwa funguo zinazotolewa kutoka misimbo ya faragha ya kuoanisha. Pande zote mbili huthibitisha kwamba emoji nane zinalingana kabla maelezo yoyote ya faili kutumwa. Anwani za mtandao zinaweza kuonekana. **Misimbo ya kamera:** AES-256-GCM hutumia ufunguo unaotolewa kutoka kwa maneno (manne kwa chaguomsingi, hadi 24) kwa kutumia PBKDF2-SHA-256 (mizunguko 600,000). Misimbo iliyorekodiwa huruhusu kubahatisha nje ya mtandao. Hali iliyoimarishwa hutumia msimbo tofauti wa QR kwa ufunguo binafsi wa biti 256. Tazama [Uhamisho wa karibu](local-transfer.html).
