<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Les atouts de l’approche de Locker
description: Comment la conception de Locker protège les fichiers à mesure que la puissance de calcul et les attaques cryptographiques progressent.

Locker est conçu pour protéger les fichiers stockés face aux progrès de l’informatique, y compris l’apprentissage automatique et les futurs ordinateurs quantiques.

## Vos clés restent chez vous

Locker chiffre les fichiers et les notes sur votre appareil avant l’envoi. Dans les liens standard, la clé suit `#` et n’atteint jamais le serveur. Le serveur ne peut pas déchiffrer le contenu stocké, même si quelqu’un obtient sa copie. Voir [Ce que le serveur conserve](what-the-server-keeps.html).

## Rien à casser par la factorisation

Les attaques contre RSA s’accélèrent. En septembre 2026, un assistant IA a piloté jusqu’à 2 048 GPU pour factoriser RSA-896, un nombre défi de 270 chiffres. C’était 16 jours après le record précédent, qui mettait fin à six ans sans progrès. Aucun de ces résultats ne menace les clés de 2048 bits ni n’utilise un nouvel algorithme. Ils montrent comment l’IA peut réduire le coût d’attaques existantes.

Locker n’utilise pas RSA pour chiffrer les fichiers. Les fichiers, les notes et la protection de l’accès utilisent AES-256-GCM, HKDF, PBKDF2 et SHA-2. Une factorisation plus rapide ne casse pas directement ces protections symétriques.

## Prêt pour les ordinateurs quantiques

- **L’algorithme de Shor** casserait RSA et les courbes elliptiques. Locker n’utilise ni l’un ni l’autre pour les clés de fichier.
- **L’algorithme de Grover** divise à peu près par deux la robustesse effective des clés symétriques. Une clé de 256 bits conserve environ 128 bits, bien au-delà des attaques réalistes.
- **Les connexions** utilisent HTTPS. AES-256-GCM chiffre les fichiers sur votre appareil avant leur transfert. La protection de leur contenu ne dépend pas de l’échange de clés de la connexion.

Voir [Résistance quantique](quantum.html) pour les détails. Comme le reste du web, Locker utilise encore des certificats et des signatures logicielles basés sur RSA ou les courbes elliptiques, en attendant des versions post-quantiques. L’installateur les tient à jour. Résistant au quantique, pas à l’épreuve du quantique.
