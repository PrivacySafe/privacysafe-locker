<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Usimamizi
description: Simamia mialiko, ufikiaji, mipango, vikomo na usafishaji kwa zana ya usimamizi kupitia SSH.

Hakuna kiolesura cha usimamizi cha wavuti. Unganisha kwa SSH na uendeshe zana ya usimamizi kama akaunti ya huduma:

```bash
privacysafe-locker-admin COMMAND [options]
```

Amri za ufikiaji huwasiliana na seva inayoendeshwa. Zinakuomba uweke msimbo wa ufikiaji badala ya kuupokea kwenye mstari wa amri. `revoke` huomba uthibitisho. Amri za kufuta huonyesha onyesho la kukagua tu hadi uongeze `--execute`. Tumia `--offline` tu seva ikiwa imesimamishwa. Amri hubadilisha hali ya sasa bila kuandika kumbukumbu wala kuhifadhi historia.

## Mialiko na ufikiaji

| Amri | Inachofanya |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Huunda mwaliko wa matumizi mara moja. Huonyeshwa mara moja na hashi yake tu ndiyo huhifadhiwa. Ufikiaji unaotokana hauishi. |
| `invite-cancel` | Hughairi mwaliko ambao haujatumika |
| `access-status` | Kama upo na mpango wake |
| `tier-set --tier T` | Hubadilisha mpango bila kuweka upya matumizi |
| `revoke` | Hukomesha ufikiaji kwa kudumu na kufuta rekodi zake. Andika REVOKE kuthibitisha baada ya kukagua ununuzi. |
| `maintenance` | Husafisha mialiko iliyoisha na shughuli zilizokwama |

## Vikomo

| Amri | Inachofanya |
|---|---|
| `limits-policy` | Huonyesha mipango minne na vikomo vya seva |
| `limits-show` | Vikomo vinavyotumika na kilichobaki |
| `limits-set --uploads N --bytes N --max-file N` | Vikomo maalum kwa ufikiaji mmoja |
| `limits-clear` | Hurudi kwenye vikomo vya mpango |
| `allowance-reset` | Hujaza kiwango chote mara moja |

## Locker na ripoti

Locker hufuta vipengee vilivyoisha muda kiotomatiki. Tumia zana kufuta Locker zilizo za zamani kuliko idadi fulani ya siku. Unaweza pia kusimamisha Locker iliyoripotiwa (`disable` pamoja na msimbo wake). Zana haiwezi kujua nani aliiunda kwa sababu taarifa hiyo haihifadhiwi.

## Programu-jalizi ya WordPress

Tumia `provision-token` kuunda tokeni ya [programu-jalizi ya WordPress](wordpress-plugin.html). Locker huionyesha mara moja. Maombi hukubaliwa kwa dakika chache tu na hayahifadhiwi.

## Bei za soko la kripto na malipo

Ubadilishaji wa sarafu katika kadi za mawasiliano hutumia bei za umma. Kisakinishi huweka huduma tofauti ya bei, iliyozimwa kwa chaguomsingi. Ili kuiwasha:

1. Hifadhi ufunguo wako wa API wa CoinGecko katika `/etc/privacysafe-locker/coingecko.key` ukiruhusu root pekee kusoma. Tumia `sudo install -m 0400 /dev/null` kuunda faili, kisha `sudoedit` kuihariri. Hii huweka ufunguo nje ya historia ya shell yako.
2. Endesha hii mara moja: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Hukagua mpango wako, salio, na taarifa za umma za tokeni za CIA na AUDD.
3. Weka `MD_TRANSPORT=subscription` katika `/etc/privacysafe-locker/market-data.env`. Ongeza `MD_PUBLISH_CONFIRMED=yes` tu ikiwa CoinGecko imethibitisha kwa maandishi kwamba unaweza kuchapisha mlisho huu. Kisha endesha `sudo systemctl enable --now privacysafe-locker-market-data`.

Huduma huomba orodha thabiti ya mali kwa ratiba thabiti, takriban maombi 108,000 kwa mwezi. Bajeti kali ya kila mwezi hupunguza matumizi. Haitumi CoinGecko taarifa yoyote kuhusu wanachama wako. Vipengele vingine vyote vya Locker hufanya kazi bila huduma hii. Tazama `tools/market-data/README.md` kwa maelezo.

## Matengenezo na ukaguzi

| Amri | Inachofanya |
|---|---|
| `doctor` | Ukaguzi wa kusoma tu wa ruhusa za folda, faharasa na faili za kumbukumbu; bila data ya wateja |
| `privacy-audit` | Ukaguzi wa kusoma tu wa mipangilio ya faragha. Haukagui mwenyeji, proksi wala nakala rudufu. |
| `defense-audit` | Huonyesha vikomo vya kasi na nafasi tupu kwa upakiaji |
| `temp-cleanup` | Hufuta upakiaji ambao haujakamilika ulio wa zamani kuliko saa 24 |
| `purge-older DAYS` | Huonyesha onyesho la kufuta kila Locker iliyo ya zamani kuliko DAYS; ongeza `--execute --confirm-all` ili kufuta |

Endesha `privacysafe-locker-admin help` kwa orodha kamili ya amri na chaguo.
