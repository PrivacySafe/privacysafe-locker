<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Dépannage
description: Des solutions rapides aux messages et problèmes courants de Locker.

| Message | Que faire |
|---|---|
| **{{ui:cantOpen}}** | Demandez un nouveau lien. Locker utilise le même message pour les liens expirés, supprimés ou incomplets : il ne révèle donc rien du Locker indisponible. |
| **{{ui:ppWrong}}** | Vérifiez la phrase secrète avec l’expéditeur. Les majuscules, les espaces et les tirets n’ont pas d’importance. |
| **{{ui:spKeyWrong}}** | Collez la clé entière ou le lien complet. |
| **{{ui:svSignIn}}** | Saisissez votre code d’accès et vos Mots ou Emojis d’accès. Ou configurez l’accès avec votre invitation ou votre lien de configuration. Voir [Accès](access.html). |
| **{{ui:agInviteBad}}** | Une invitation fonctionne une fois. Si elle a expiré ou si la configuration s’est arrêtée trop tôt, demandez-en une nouvelle au site émetteur ou au support. |
| Code d’accès ou Mots ou Emojis d’accès perdus | Utilisez votre phrase de récupération (**{{ui:rcUse}}**) si vous en avez enregistré une. Sinon, demandez un nouvel accès au support. |
| Le lien de configuration ne fonctionne pas | Il fonctionne une fois et expire s’il n’est pas utilisé (7 jours par défaut). Demandez un nouveau lien. |
| **{{ui:agNoMatch}}** | Après cinq tentatives, l’accès est mis en pause. Les tentatives répétées entraînent des pauses plus longues. |
| **{{ui:rvNoMatch}}** | Vérifiez le code. Si l’accès a déjà pris fin, il n’y a plus rien à révoquer. Demandez un nouvel accès au support si besoin. |
| **{{ui:svPaused}}** | Votre quota se recharge sur 24 heures. Voir [Forfaits](plans.html). |
| **{{ui:upOffline}}** | Rien n’a été envoyé. Reconnectez-vous et sélectionnez de nouveau **{{ui:lockIt}}**. Votre fichier et vos réglages sont toujours là. |
| **{{ui:hmTooBig}}** | Choisissez un fichier plus petit ou découpez-le en plusieurs parties. |
| **{{ui:nbFailed}}** | Nearby est en bêta et ne fonctionne que sur un réseau local, comme le Wi-Fi de la maison ou du bureau. Des restrictions du réseau ou du navigateur peuvent bloquer la connexion. Utilisez plutôt les codes caméra. |
| **{{ui:ltNoReader}}** | Utilisez un navigateur capable de scanner les codes caméra, ou essayez la bêta facultative de Nearby. |
| **{{ui:ltNoCamera}}** | Autorisez l’accès à la caméra pour ce site dans les réglages de votre navigateur. |

## Toujours bloqué ?

[Signaler un bogue](https://psafe.ly/bugs). N’incluez jamais le lien, la clé ou la phrase secrète d’un Locker dans un signalement.
