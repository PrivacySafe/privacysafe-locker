<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Programu-jalizi ya WordPress
description: Simamia ufikiaji wa Locker ndani ya WordPress. Tuma barua pepe za kusanidi, badilisha viwango na komesha au badilisha ufikiaji. Hakuna malipo wala ufikiaji wa faili.

Programu-jalizi ya PrivacySafe Locker kwa WordPress huwezesha tovuti kuwapa wanachama wao ufikiaji wa Locker. Tovuti huamua nani anastahili. Programu-jalizi husanidi ufikiaji na hutuma barua pepe ya mwaliko. Hufanya kazi kwenye tovuti yoyote ya WordPress bila programu-jalizi ya biashara mtandaoni. Malipo hubaki tofauti.

## Inachofanya

- **Kuunda ufikiaji:** Huunda mwaliko wa matumizi mara moja na hutuma kwa barua pepe kiungo cha kusanidi (`#invite=…`). Kufungua kiungo hujaza mwaliko tu, na kuchagua **{{ui:agContinue}}** ndiko huutumia. Locker hupokea hashi ya mwaliko na kiwango tu, bila jina, barua pepe wala kitambulisho cha WordPress. Barua pepe hutumia lugha ya WordPress ya mwanachama.
- **Vitendo vya usaidizi** katika wasifu wa kila mtumiaji (kwa watumiaji wenye ruhusa ya *manage_privacysafe_locker*): tuma tena barua pepe za kusanidi, ghairi mialiko ambayo haijatumika, badilisha viwango, na **komesha ufikiaji** au **badilisha ufikiaji** kwa mwaliko mpya baada ya kukomesha ufikiaji wa zamani. Kukomesha ufikiaji ni kwa kudumu na kunahitaji uthibitisho.
- **Hali ya sasa** huonyeshwa usaidizi unapofungua wasifu: mwaliko unasubiri, usanidi unaendelea, hai, usanidi unahitajika au haiwezi kuthibitishwa. Ikiwa mtu alibatilisha ufikiaji wake mwenyewe, hali huonyesha kuwa haupo tena. WordPress haipokei sababu.

Toa ufikiaji katika msimbo wa tovuti kwa `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. Ufikiaji wa kiotomatiki kwa wanaojisajili wapya umezimwa kwa chaguomsingi, na hutumika tu ikiwa tovuti inaweka `PSL_LOCKER_AUTO_PROVISION_TIER`.

## Mipaka

- Tokeni ya programu-jalizi inaweza kuunda mialiko, na kukagua, kubadilisha kiwango au kukomesha ufikiaji iliouunda. Haiwezi kupakia, kufungua, kuorodhesha wala kufuta Locker, kuona viungo au funguo, kuorodhesha ufikiaji, wala kuona ufikiaji ulioundwa kwa zana ya usimamizi.
- Locker huhifadhi alama za kidole zenye ufunguo za tokeni na marejeleo pekee. WordPress huhifadhi marejeleo ya sasa ya kila mtumiaji, husoma kiwango kutoka Locker bila kukihifadhi, na huhifadhi siri ya mwaliko hadi barua pepe itumwe tu. Hakuna upande unaoandika kumbukumbu za maombi wala kuhifadhi historia ya ufikiaji wa awali.
- Maombi hutumia HTTPS pamoja na uthibitishaji wa vyeti na bila kuelekezwa upya. Maombi yaliyoshindwa au ambayo hayakujibiwa kamwe hayahesabiwi kamwe kama ufikiaji uliokomeshwa. Jibu lililochelewa haliwezi kuondoa ufikiaji mpya zaidi.

## Kusanidi

1. Kwenye seva ya Locker, endesha `privacysafe-locker-admin provision-token`. Weka mstari uliochapishwa katika `server.conf` na uanzishe upya.
2. Katika `wp-config.php`, weka `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` na `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Washa programu-jalizi. Wasimamizi hupata ruhusa. Ipe wafanyakazi wa usaidizi inapohitajika.

Kuondoa usakinishaji huondoa viungo na ruhusa ya programu-jalizi. Ufikiaji uliopo hubaki hai hadi ukomeshwe katika Locker.
