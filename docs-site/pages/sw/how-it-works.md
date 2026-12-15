<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Jinsi Locker inavyofanya kazi
description: Jifunze jinsi Locker inavyosimba fiche, kuwasilisha na kufuta maudhui yako, na kila sehemu ya huduma inaweza kuona nini.

| Sehemu | Wapi | Hufanya nini | Haioni kamwe |
|---|---|---|---|
| **Kivinjari chako** (au kiendelezi) | Kifaa chako | Hutengeneza ufunguo, husimba, hufungua usimbaji, huondoa maelezo ya picha | Hakuna kinachotoka bila kusimbwa |
| **Huduma ya uidhinishaji** (ufikiaji unapohitajika) | Huduma | Hukagua misimbo ya ufikiaji na kiwango, hutia sahihi tokeni za upakiaji zilizofichwa | Lockers zako, funguo, maudhui, tokeni ilizotia sahihi |
| **Huduma ya hifadhi** | Huduma | Hupokea upakiaji wenye tokeni isiyojulikana, huhifadhi Lockers zilizosimbwa, huhesabu ufunguaji, huzifuta | Msimbo wako wa ufikiaji, funguo, kaulisiri, majina ya faili, maudhui |
| **Huduma ya data ya soko** (si lazima) | Huduma | Huleta bei zilezile za umma kwa wote kwa ratiba maalum | Chochote kukuhusu wewe au malipo yako |
| **Mpokeaji** | Kifaa chake | Hufungua kiungo na kufungua usimbaji | Chochote ambacho hukutuma |

## Maisha ya Locker

### 1. Unachagua cha kushiriki

Chagua faili, picha, memo, rekodi au kadi ya mawasiliano. Kwanza, kwenye kifaa chako, Locker huondoa maelezo ya picha yaliyofichwa yanayoauniwa, kama mahali. Ikishindwa kuyaondoa, hukuuliza kabla ya kutuma asili.

### 2. Kifaa chako hutengeneza ufunguo

Locker huunda **siri mpya ya nasibu ya biti 256** kwa kila Locker. Haina chochote kukuhusu wewe wala msimbo wako wa ufikiaji.

### 3. Kifaa chako husimba

Siri hutoa **kitambulisho cha umma** (jina la Locker kwenye seva) na **ufunguo wa faili**. Locker hujaza faili ili kuficha ukubwa wake kamili na huisimba fiche kwa AES-256-GCM, pamoja na jina na aina yake. Tazama [Jinsi usimbaji fiche unavyofanya kazi](encryption.html).

### 4. Data iliyosimbwa pekee ndiyo hupakiwa

Locker hupakia tu kitambulisho, data iliyosimbwa fiche, na mipangilio ya kuisha muda, kufungua na viungo vifupi. Seva hukataa upakiaji wowote ulio na ufunguo, kaulisiri au jina la faili. Mahali ambapo ufikiaji unahitajika, kifaa chako kwanza hupata tokeni ya upakiaji isiyojulikana kutoka kwa huduma ya uidhinishaji na hupakia kwa tokeni hiyo badala ya msimbo wako wa ufikiaji.

### 5. Unashiriki kiungo

Katika kiungo cha kawaida, ufunguo huja baada ya `#`. Vivinjari havitumi sehemu hii kwa seva. Locker za kaulisiri pekee au za ufunguo tofauti zinahitaji pia siri nyingine.

### 6. Wanaifungua

Kivinjari cha mpokeaji hupakua data iliyosimbwa fiche, huikagua na kuisimbua kwenye kifaa chake.

### 7. Inafutwa

Locker hufuta data muda ukiisha au baada ya ufunguaji wa mwisho unaoruhusiwa. Hakuna pipa la taka wala nakala rudufu ndani ya programu.

## Mwendeshaji wa seva anaweza kufanya nini

Mwendeshaji anaweza kuona Locker zilizosimbwa fiche, ukubwa wake uliokadiriwa na nyakati za kuisha, na anaweza kuzifuta. Hawezi kusoma maudhui wala kupata rekodi iliyohifadhiwa ya nani aliziunda au msimbo upi wa ufikiaji ulitumika. Tazama [Ahadi zetu](promises.html) na [Muundo wa vitisho](threat-model.html).
