<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: Présentation
description: Partagez fichiers, notes et cartes de contact avec un chiffrement effectué directement sur votre appareil.

Partagez fichiers, notes et cartes de contact avec PrivacySafe Locker. Tout est **chiffré sur votre appareil** avant de partir. Partagez un lien complet, ou exigez en plus une clé séparée, une phrase secrète ou les deux. Le serveur ne peut pas lire les données chiffrées et les supprime quand le Locker expire.

Locker sert au **partage temporaire, pas au stockage**. Gardez votre propre copie de tout ce que vous voulez conserver.

## Commencer ici

| Je veux | Lire |
|---|---|
| Comprendre comment fonctionne Locker et ce qu’il promet | [Comment fonctionne Locker](how-it-works.html), [Nos engagements](promises.html) |
| Voir la présentation de la confidentialité et de la sécurité, et la FAQ | [Confidentialité et sécurité](privacy-and-security.html) |
| Vérifier exactement comment il chiffre | [Comment fonctionne le chiffrement](encryption.html) et [Le modèle de menace](threat-model.html) |
| Envoyer un fichier, une note ou une photo | [Bien démarrer](get-started.html) |
| Ajouter une phrase secrète, n’autoriser qu’une ouverture ou envoyer la clé à part | [Partager un Locker](sharing.html) |
| Envoyer quelque chose à un téléphone ou un ordinateur à côté de moi | [Transfert local](local-transfer.html) |
| Configurer, récupérer ou mettre fin à mon accès | [Accès](access.html) |
| Savoir ce que le service peut voir ou non | [Confidentialité](privacy.html) et [Sécurité](security.html) |
| Héberger mon propre Locker | [Auto-hébergement](self-hosting.html) |

## Ce qui distingue Locker

- **Chiffré sur votre appareil.** Locker utilise AES-256-GCM dans votre navigateur. Dans un lien standard, la clé suit `#`, et les navigateurs n’envoient pas cette partie au serveur. Les autres modes de partage gardent le secret à part.
- **Aucune inscription.** Ouvrir un Locker ne demande jamais de compte. Là où créer des Lockers exige un accès, utilisez une invitation à usage unique et quatre Mots ou Emojis d’accès. Ni e-mail ni mot de passe.
- **Éphémère.** Chaque Locker expire. Choisissez quand, ou limitez-le à une seule ouverture.
- **Simple sur téléphone.** Locker est conçu pour les écrans tactiles, les claviers et les lecteurs d’écran. Choisissez parmi 17 langues.
- **Logiciel libre.** Locker est un logiciel 100 % libre et open source (FLOSS), sous licence GNU AGPL v3 ou ultérieure. Chacun peut inspecter, exécuter et vérifier le code.

## L’accès n’est pas l’accès aux fichiers

Votre accès vous permet de **créer** des Lockers. Il n’ouvre jamais de fichiers. Chaque Locker s’ouvre avec son propre lien et la clé séparée ou la phrase secrète que vous exigez. Voir [Sécurité](security.html#access-is-not-file-access).
