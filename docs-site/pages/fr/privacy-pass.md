<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Autorisation anonyme des envois
description: Comment Locker autorise les envois sans que vos identifiants d’accès accompagnent jamais vos fichiers chiffrés.

Là où créer des Lockers demande un accès, Locker utilise l’autorisation anonyme des envois. Vos identifiants d’accès n’accompagnent jamais vos fichiers chiffrés : un service vérifie votre accès, et un service distinct conserve vos Lockers.

## Comment ça marche

- **Obtenir un jeton :** Votre appareil prouve votre accès au service d’autorisation, qui vérifie votre quota, le débite et signe un jeton pour un envoi. La signature est aveugle : le service d’autorisation ne voit jamais le jeton qu’il a signé.
- **Envoyer :** Votre appareil envoie le Locker chiffré avec ce jeton. Le service de stockage vérifie le jeton et ne l’accepte qu’une fois. Votre code d’accès, votre session et vos autres données d’accès ne lui parviennent jamais.
- **Tous pareils :** Tout le monde reçoit des jetons des mêmes quelques classes de taille, signés avec les mêmes clés, qui changent toutes les cinq minutes. Un jeton ne dit pas à qui il appartient.
- **Rien pour les relier :** Locker ne garde aucune trace du jeton remis à chacun ni de l’envoi qui l’a utilisé. Les jetons dépensés ne sont gardés qu’en mémoire, jusqu’à la fin de leurs cinq minutes.

## Ce qu’elle protège, et ce qu’elle ne protège pas

- **Elle protège l’accès d’où vient un envoi.** Le service qui conserve vos Lockers ne peut pas le savoir, et rien de ce qu’il garde ne relie votre accès à vos fichiers.
- **Elle ne cache ni votre adresse réseau ni l’heure.** Les serveurs voient toujours les connexions. Quelqu’un qui observe le service ou votre réseau peut rapprocher un envoi d’un jeton émis juste avant. Utilisez Tor pour cacher votre adresse.
- **Les jetons déjà émis ne peuvent pas être annulés un par un.** Mettre fin à l’accès arrête aussitôt les nouveaux jetons. Ceux déjà émis expirent en cinq minutes. Les Lockers que vous avez partagés ne sont pas touchés.
- **Elle autorise les envois ; elle ne chiffre pas vos fichiers.** Le chiffrement des fichiers est distinct et utilise des clés créées sur votre appareil. Les signatures des jetons utilisent RSA 4096 bits, qu’un grand ordinateur quantique pourrait casser. Cela permettrait seulement d’envoyer plus que son quota, jamais de lire vos fichiers. Voir [Résistance quantique](quantum.html).

## Quand elle est utilisée

Là où créer des Lockers demande un accès, chaque envoi l’utilise. Aucune solution de repli n’envoie votre accès avec un envoi : si Locker ne peut pas obtenir de jeton, l’envoi s’arrête. Les serveurs qui ne demandent pas d’accès n’ont rien à autoriser.

## Détails techniques

Locker met en œuvre l’autorisation anonyme des envois avec les normes Privacy Pass de l’IETF (RFC 9576, RFC 9577 et RFC 9578, avec les signatures RSA aveugles de la RFC 9474), avec des clés de 4096 bits et une implémentation intégrée à Locker. À cause de ces clés plus longues, ses jetons ne fonctionnent pas avec d’autres logiciels Privacy Pass. Voir aussi [Ce que le serveur conserve](what-the-server-keeps.html).
