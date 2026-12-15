<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ustahimilivu wa kwantamu
description: Kwa nini usimbaji fiche wa faili zilizohifadhiwa unastahimili mashambulizi ya kwantamu, miunganisho inatofautianaje, na jinsi ya kuchagua kaulisiri.

Locker hutumia usimbaji fiche **unaostahimili kwantamu** kwa faili zilizohifadhiwa. Funguo za faili hazitegemei kamwe kriptografia ya funguo za umma ambayo kompyuta za kwantamu zinaweza kuivunja.

## Faili zako: funguo linganifu pekee

Kila Locker hutumia AES-256-GCM. Locker hutoa funguo za usimbaji fiche kwa HKDF-SHA-512 kutoka kwa siri ya nasibu ya biti 256 iliyoundwa kwenye kifaa chako. Siri hii haitumii kamwe ubadilishanaji wa funguo za umma. Katika kushiriki kwa kawaida, husafiri baada ya `#` katika kiungo na haifiki kamwe kwenye seva.

- **Algoriti ya Grover** huongeza kasi ya kubahatisha funguo linganifu, ikipunguza nguvu zao halisi kwa takriban nusu. Ufunguo wa biti 256 hubaki na takriban biti 128, mbali zaidi ya mashambulizi ya kivitendo.
- **Algoriti ya Shor** huvunja RSA na ubadilishanaji wa funguo za mikunjo ya duaradufu. Locker haitumii yoyote kati ya hizo kwa funguo za faili, kwa hiyo Locker zilizohifadhiwa hazitegemei algoriti hizi.

## Miunganisho: ubadilishanaji wa funguo mseto inapotumika

HTTPS hulinda muunganisho na seva. Vyeti vya wavuti huthibitisha utambulisho wa seva, lakini bado havistahimili kwantamu. Locker haitegemei kriptografia ya kimiani kulinda faili, kwa sababu ya majaribio ya hivi karibuni ya kuivunja au kuidhoofisha. Kama [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) anavyosema: "the new post-quantum lattice-based algorithms are easier targets." AES-256-GCM hulinda faili zako kwa ufunguo ambao haupiti kamwe kwenye muunganisho wa seva.

Tazama [Nguvu za mbinu ya Locker](strengths.html) kwa jinsi muundo wake unavyokabiliana na mashambulizi yanayoendelea kubadilika, pamoja na kugawanya kwa vigawo kwa kasi zaidi.

## Pale ulipo muhimu: manenosiri

Urefu wa kaulisiri ni muhimu, kukiwa na kompyuta za kwantamu au bila. Yeyote aliye na kiungo cha kaulisiri pekee anaweza kujaribu kubahatisha kaulisiri fupi nje ya mtandao. Kwa faili nyeti, tumia kiungo na kaulisiri pamoja, au chagua kaulisiri ndefu zaidi iliyoundwa kiotomatiki.

Inastahimili kwantamu, si kwamba kwantamu haiwezi kuigusa kabisa. Hakuna anayeweza kutabiri kila mafanikio ya utafiti ya siku zijazo.
