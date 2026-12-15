<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Résistance quantique
description: Pourquoi le chiffrement des fichiers stockés résiste aux attaques quantiques, en quoi les connexions diffèrent et comment choisir une phrase secrète.

Locker utilise un chiffrement **résistant au quantique** pour les fichiers stockés. Les clés de fichier ne dépendent jamais de la cryptographie à clé publique que les ordinateurs quantiques pourraient casser.

## Vos fichiers : uniquement des clés symétriques

Chaque Locker utilise AES-256-GCM. Locker dérive ses clés de chiffrement avec HKDF-SHA-512 à partir d’un secret aléatoire de 256 bits créé sur votre appareil. Ce secret n’utilise jamais d’échange de clés publiques. Dans un partage standard, il voyage après `#` dans le lien et n’atteint jamais le serveur.

- **L’algorithme de Grover** accélère la recherche de clés symétriques et divise à peu près par deux leur robustesse effective. Une clé de 256 bits conserve environ 128 bits, bien au-delà des attaques réalistes.
- **L’algorithme de Shor** casse RSA et l’échange de clés sur courbes elliptiques. Locker n’utilise ni l’un ni l’autre pour les clés de fichier : les Lockers stockés ne dépendent donc pas de ces algorithmes.

## Connexions : échange de clés hybride si possible

HTTPS protège la connexion au serveur. Les certificats web prouvent l’identité du serveur, mais ne sont pas encore post-quantiques. Locker ne s’appuie pas sur la cryptographie à base de réseaux euclidiens pour protéger les fichiers, en raison de tentatives récentes de la casser ou de l’affaiblir. Comme le dit [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) : « the new post-quantum lattice-based algorithms are easier targets. » AES-256-GCM protège vos fichiers avec une clé qui ne traverse jamais la connexion au serveur.

Voir [Les atouts de l’approche de Locker](strengths.html) pour savoir comment sa conception fait face à des attaques de plus en plus efficaces, y compris une factorisation plus rapide.

## Là où vous comptez : les phrases secrètes

La longueur de la phrase secrète compte, avec ou sans ordinateurs quantiques. Quiconque a un lien avec phrase secrète seule peut essayer de deviner une phrase courte hors ligne. Pour les fichiers sensibles, utilisez le lien et une phrase secrète, ou choisissez une phrase générée plus longue.

Résistant au quantique, pas à l’épreuve du quantique. Personne ne peut prévoir toutes les avancées de la recherche.
