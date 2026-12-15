<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Comment fonctionne Locker
description: Comment Locker chiffre, livre et supprime votre contenu, et ce que chaque partie du service peut voir.

| Élément | Où | Fait | Ne voit jamais |
|---|---|---|---|
| **Votre navigateur** (ou l’extension) | Votre appareil | Crée la clé, chiffre, déchiffre, retire les détails des photos | Rien n’en sort sans être chiffré |
| **Le service d’autorisation** (quand un accès est requis) | Le service | Vérifie les codes d’accès et le quota, signe des jetons d’envoi aveuglés | Vos Lockers, clés, contenus, les jetons qu’il a signés |
| **Le service de stockage** | Le service | Accepte les envois munis d’un jeton anonyme, conserve les Lockers chiffrés, compte les ouvertures, les supprime | Votre code d’accès, les clés, phrases secrètes, noms de fichiers, contenus |
| **Le service de données de marché** (facultatif) | Le service | Récupère les mêmes prix publics pour tous, selon un horaire fixe | Rien sur vous ni sur vos paiements |
| **Le destinataire** | Son appareil | Ouvre le lien et déchiffre | Rien que vous n’ayez envoyé |

## La vie d’un Locker

### 1. Vous choisissez quoi partager

Choisissez un fichier, une photo, une note, un enregistrement ou une carte de contact. Locker retire d’abord, sur votre appareil, les détails cachés pris en charge des photos, comme la position. S’il n’y parvient pas, il vous demande avant d’envoyer l’original.

### 2. Votre appareil crée une clé

Locker crée un nouveau **secret aléatoire de 256 bits** pour chaque Locker. Il ne contient rien sur vous ni sur votre code d’accès.

### 3. Votre appareil chiffre

Le secret produit un **identifiant public** (le nom du Locker côté serveur) et une **clé de fichier**. Locker complète le fichier pour masquer sa taille exacte et le chiffre avec AES-256-GCM, nom et type compris. Voir [Comment fonctionne le chiffrement](encryption.html).

### 4. Seules des données chiffrées sont envoyées

Locker n’envoie que l’identifiant, les données chiffrées et les réglages d’expiration, d’ouvertures et de liens courts. Le serveur refuse les envois qui contiennent une clé, une phrase secrète ou un nom de fichier. Là où un accès est requis, votre appareil obtient d’abord un jeton d’envoi anonyme auprès du service d’autorisation et envoie avec lui, au lieu de votre code d’accès.

### 5. Vous partagez le lien

Dans un lien standard, la clé suit `#`. Les navigateurs n’envoient pas cette partie au serveur. Les Lockers avec phrase secrète seule ou clé séparée exigent aussi l’autre secret.

### 6. Ils l’ouvrent

Le navigateur du destinataire télécharge les données chiffrées, les vérifie et les déchiffre sur son appareil.

### 7. Il est supprimé

Locker supprime les données à l’expiration ou après la dernière ouverture autorisée. Pas de corbeille ni de sauvegarde dans l’application.

## Ce que peut faire l’opérateur d’un serveur

L’opérateur voit les Lockers chiffrés, leurs tailles arrondies et leurs heures d’expiration, et peut les supprimer. Il ne peut ni lire le contenu ni trouver de trace stockée de qui les a créés ou quel code d’accès a servi. Voir [Nos promesses](promises.html) et [Le modèle de menace](threat-model.html).
