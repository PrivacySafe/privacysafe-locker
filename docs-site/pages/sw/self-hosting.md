<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Kujiendeshea
description: Sakinisha na uendeshe Locker yako mwenyewe kwa nginx au Apache, ukiwa na Tor au bila.

PrivacySafe Locker ni programu huria na chanzo huria kwa asilimia 100 (FLOSS), chini ya GNU AGPL toleo la 3 au la baadaye. Endesha seva yako mwenyewe.

## Mahitaji

Unahitaji seva mpya inayoendesha Ubuntu 24.04 au 26.04 LTS, Debian 13, Debian unstable au Trisquel 12. Weka rekodi za DNS za kikoa chako na lakabu yake ya `www.`. Fungua milango 80 na 443 na uhakikishe SSH inafikika. Docker pia inaauniwa.

## Kusakinisha

```bash
sudo ./install.sh
```

Weka kikoa chako kikuu (kwa mfano `privacysafe.example`). Chagua kama utatoa lakabu ya `www.`, inayoelekeza upya kwenye kikoa kikuu. Weka anwani ya barua pepe kwa arifa za vyeti. Kisakinishi hukagua seva kabla ya kubadilisha chochote na husimama ukaguzi wowote ukishindwa. Kisha husakinisha kila kitu, huthibitisha, na huonyesha anwani ya onion. Tazama `deploy/FRESH_OS_INSTALL.md` katika msimbo chanzi kwa usakinishaji usiosimamiwa na chaguo nyingine. Usanidi unaoongozwa una hatua tisa fupi: aina ya usambazaji, mipango ya huduma, anwani ya tovuti na seva ya wavuti, HTTPS, Tor, taarifa za mawasiliano za umma, ulinzi dhidi ya matumizi mabaya, masasisho ya usalama, na mapitio ya kila badiliko kabla ya kusakinisha chochote. Viungo vifupi vimewashwa kwa chaguo-msingi. Katika hatua ya 3 unaweza kuweka kikoa kifupi chako mwenyewe kwa viungo vifupi zaidi; kinaelekeza tu kwenye Locker yako, na wanaotembelea kupitia onion hupata viungo vya onion kila wakati. Bei za soko ni za hiari na huwekwa katika mipangilio ya kina. Mwishoni kinakagua kwamba kila kitu kinafanya kazi kweli, si kwamba kinaendesha tu.

Usakinishaji mpya ni utumiaji wa **TEST** wa bure, ulio wazi kwa kila mtu: MB 25 kwa kila Locker, huhifadhiwa hadi siku 3. Chagua **PRODUCTION** (`--production`) kwa ufikiaji kwa mwaliko, viwango na idhini ya upakiaji isiyojulikana.

## Kinachosanidi

- **Locker** huendeshwa kama akaunti ya huduma. Huhifadhi Locker zilizosimbwa fiche katika folda ya faragha yenye jina la nasibu ndani ya saraka ya data (chaguomsingi `/var/lib/privacysafe-locker`; tumia `--data-dir` kuibadilisha na `--prefix` kwa mahali pa programu). Kisakinishi huunda folda mara moja, na haibadilishwi jina kamwe.
- **nginx au Apache**, zilizoimarishwa kwa TLS 1.3 pekee, HSTS, vichwa vikali vya usalama na **kumbukumbu za ufikiaji zilizozimwa**. Majina ya wapangishi yasiyojulikana na anwani ya IP pekee hukataliwa.
- **Tovuti ya onion ya Tor** kwa Locker nzima, inayotangazwa kwa Tor Browser.
- **Vyeti** kutoka Let's Encrypt, vinavyosasishwa kiotomatiki.
- **Masasisho**: Kisakinishi husasisha vifurushi vyote kwanza. nginx na tor hutoka kwenye miradi yao. Masasisho ya usalama husakinishwa kiotomatiki, pamoja na masasisho ya Node.js.
- **Usafishaji** wa Locker zilizoisha muda.
- **Ulinzi dhidi ya matumizi mabaya**: vizuizi vifupi vya kiotomatiki kwa vyanzo vinavyojaza tovuti kwa maombi (kwenye kumbukumbu tu, kamwe havirekodiwi) na vizuizi unavyoweka mwenyewe. Angalia `docs/ABUSE_PROTECTION.md` kwenye msimbo chanzo.

## Mipangilio

Weka muda wa kuhifadhi, ukubwa wa faili, vikomo vya kasi, viungo vifupi, ufikiaji, mipango na muunganisho wa WordPress katika `server.conf`. Faili hii pia huweka anwani ya miongozo ya usaidizi na anwani za onion za tovuti zilizounganishwa kwa wageni wa Tor. Tazama `docs/CONFIGURATION.md` katika msimbo chanzi.

Simamia seva kupitia SSH kwa `privacysafe-locker-admin`. Tazama [Usimamizi](administration.html).

## Pata msimbo chanzo

Pata msimbo chanzi kutoka [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), uliopewa leseni chini ya GNU AGPL toleo la 3 au la baadaye.

## Nearby (ya majaribio)

Nearby iko katika beta na imewashwa kwa chaguomsingi. Ili kuizima, weka `"nearby": {"enabled": false}` katika mipangilio ya seva na uanzishe upya seva. Watu binafsi wanaweza pia kuizima katika Uhamisho wa karibu. Huduma za onion hazitoi kamwe Nearby.
