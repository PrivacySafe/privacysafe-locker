<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Sécurité
description: Comment Locker chiffre vos données, ce qu’un accès permet et où s’arrête la sécurité d’une application web.

## Chiffrement

- **Sur votre appareil :** Locker découpe les fichiers en blocs et chiffre chacun avec **AES-256-GCM**. Les liens standard dérivent les clés d’un secret neuf de 256 bits avec **HKDF-SHA-512**. Les autres modes dérivent les clés des secrets qu’ils exigent. Locker détecte toute altération d’un bloc.
- **Les phrases secrètes** utilisent **scrypt** (128 Mo par tentative) sur votre appareil.
- **Tailles :** Le remplissage masque la taille exacte des petits fichiers.
- Le serveur vérifie que les données envoyées ont le format attendu d’un Locker chiffré. Il ne peut pas lire ce qu’elles contiennent, car il n’a pas de clé.

## Couches de protection

Plusieurs couches indépendantes protègent vos fichiers, de la clé aléatoire sur votre appareil jusqu’à la connexion réseau. Le schéma ci-dessous utilise le vert pour la protection des fichiers, le bleu pour les registres limités du serveur et l’orange pour les transferts et les connexions.

## L’accès n’est pas l’accès aux fichiers

Ces quatre parties restent séparées :

| Élément | Peut | Ne peut jamais |
|---|---|---|
| Le plugin WordPress | Créer des invitations ; consulter, changer l’offre ou mettre fin aux accès qu’il a créés | Envoyer, ouvrir, lister ou supprimer des Lockers, voir des liens ou des clés, ou voir d’autres accès |
| Le service d’autorisation | Vérifier l’accès et les quotas, signer des jetons d’envoi aveuglés | Voir les envois, les Lockers ou les jetons qu’il a signés |
| Le service de stockage | Accepter les envois munis d’un jeton anonyme, conserver les données chiffrées | Recevoir des codes d’accès ; recevoir, créer ou garder des clés de fichiers ; relier l’accès aux fichiers |
| Votre navigateur | Créer les clés, chiffrer et déchiffrer | Utiliser l’accès ou les invitations comme clés |

Toute personne qui a l’adresse d’un Locker peut télécharger ses données **chiffrées**. Pour l’ouvrir, il faut les secrets de son mode de partage : la clé du lien, une clé séparée ou une phrase secrète. Des tests tentent d’ouvrir un Locker avec un jeton de provisionnement volé, des Mots d’accès, des invitations, des codes de révocation et les clés d’autres Lockers. Aucun n’y parvient.

## Résistance quantique

Voir [Résistance quantique](quantum.html) pour les détails. Locker utilise une cryptographie symétrique pour les fichiers stockés (AES-256, HKDF, scrypt, SHA-2). Les clés de fichier n’utilisent jamais d’échange de clés publiques. Cette conception aide à résister aux attaques du type « collecter maintenant, déchiffrer plus tard » par de futurs ordinateurs quantiques.

## Ce qu’aucune application web ne peut promettre

- **Le code fourni.** L’opérateur du serveur contrôle le JavaScript qu’il fournit et pourrait le modifier pour capturer ce que vous tapez lors de visites futures. Le code source public peut être vérifié. L’[extension de navigateur](extension.html) exécute son propre code embarqué.
- **Les destinataires** peuvent garder des copies de votre contenu ou des liens de partage.
- **Votre appareil :** Les logiciels malveillants ou les navigateurs compromis voient ce que vous voyez.

## Signaler un problème

Utilisez la clé GPG publiée pour signaler en privé les problèmes de sécurité à security@privacysafe.net.
