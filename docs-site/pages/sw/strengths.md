<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Nguvu za mbinu ya Locker
description: Jinsi muundo wa Locker unavyolinda faili kadiri uwezo wa kompyuta na mashambulizi ya kriptografia yanavyoimarika.

Locker imeundwa kulinda faili zilizohifadhiwa dhidi ya maendeleo ya kompyuta, pamoja na ujifunzaji wa mashine na kompyuta za kwantamu za siku zijazo.

## Funguo zako zinabaki nawe

Locker husimba fiche faili na memo kwenye kifaa chako kabla ya kupakia. Katika viungo vya kawaida, ufunguo huja baada ya `#` na haufiki kamwe kwenye seva. Seva haiwezi kusimbua maudhui yaliyohifadhiwa, hata mtu akipata nakala yake. Tazama [Kile seva huhifadhi](what-the-server-keeps.html).

## Hakuna cha kuvunjwa kwa kuchanganua vigawo

Mashambulizi dhidi ya RSA yanazidi kuwa ya haraka. Mnamo Septemba 2026, msaidizi wa AI aliongoza hadi GPU 2,048 kugawanya kwa vigawo RSA-896, nambari ya changamoto yenye tarakimu 270. Hii ilitokea siku 16 baada ya rekodi iliyotangulia, iliyomaliza pengo la miaka sita. Hakuna tokeo lolote linalotishia funguo za biti 2048 wala kutumia algoriti mpya. Lakini yanaonyesha jinsi AI inavyoweza kupunguza gharama ya mashambulizi yaliyopo.

Locker haitumii RSA kwa usimbaji fiche wa faili. Faili, memo na ulinzi wa ufikiaji hutumia AES-256-GCM, HKDF, PBKDF2 na SHA-2. Kugawanya kwa vigawo kwa kasi zaidi hakuvunji moja kwa moja ulinzi huu linganifu.

## Tayari kwa kompyuta za kwantamu

- **Algoriti ya Shor** inaweza kuvunja RSA na mikunjo ya duaradufu. Locker haitumii yoyote kati ya hizo kwa funguo za faili.
- **Algoriti ya Grover** hupunguza nguvu halisi ya funguo linganifu kwa takriban nusu. Ufunguo wa biti 256 hubaki na takriban biti 128, mbali zaidi ya mashambulizi ya kivitendo.
- **Miunganisho** hutumia HTTPS. AES-256-GCM husimba fiche faili kwenye kifaa chako kabla hazijasafiri. Ulinzi wa maudhui yake hautegemei ubadilishanaji wa funguo wa muunganisho.

Tazama [Ustahimilivu wa kwantamu](quantum.html) kwa maelezo. Kama sehemu nyingine ya wavuti, Locker bado hutumia vyeti na saini za programu zinazotegemea RSA au mikunjo ya duaradufu hadi matoleo yanayostahimili kwantamu yapatikane. Kisakinishi huvisasisha. Inastahimili kwantamu, si kwamba kwantamu haiwezi kuigusa kabisa.
