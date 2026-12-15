<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Comment fonctionne le chiffrement
menu: Comment fonctionne le chiffrement
description: Le chiffrement de Locker en détail : secrets du lien, dérivation de clés, format PLK3, remplissage et phrases secrètes.

Vous n’avez pas besoin de ces détails pour utiliser Locker. Ils sont là pour qui veut vérifier son fonctionnement. Le code de chiffrement se trouve dans `client/js/encryption.js`. L’extension en utilise une copie identique, vérifiée par un test. AES-256-GCM, HKDF et SHA-2 utilisent la **Web Crypto** de votre navigateur. Locker implémente scrypt (RFC 7914), que Web Crypto ne fournit pas. Aucune bibliothèque cryptographique tierce n’est utilisée.

## Le secret du lien

Locker crée un **secret de 256 bits** neuf avec le générateur aléatoire sécurisé du système. Il utilise une valeur base64url de 43 caractères après `#` et un préfixe d’espace de noms pour le jour UTC :

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Les navigateurs n’envoient pas la partie après `#` dans les requêtes web : elle n’atteint donc ni le serveur ni ses journaux. L’historique, les extensions, le presse-papiers et les applications où vous la collez peuvent toutefois la conserver. Locker la retire de la barre d’adresse à l’ouverture. Les copies ailleurs restent.

## Deux valeurs tirées d’un secret

**HKDF-SHA-512**, avec le sel "PrivacySafe Locker PLK3 key derivation" suivi d’un NUL et de l’espace de noms, et une étiquette différente pour chaque résultat :

| Résultat | Étiquette | Taille | Usage |
|---|---|---|---|
| Identifiant public de stockage | "public storage identifier" | 128 bits | Nommer le Locker sur le serveur |
| Clé du fichier | "file-encryption AES-256-GCM" | 256 bits | Chiffrer et déchiffrer |

L’identifiant ne révèle pas la clé.

## Le format de fichier (PLK3)

1. Un **en-tête de 24 octets** : `PLK3`, la taille d’enregistrement (1 Mo), la longueur des métadonnées, un **préfixe de nonce** aléatoire de 8 octets et le nombre d’enregistrements.
2. **Les métadonnées chiffrées** : nom, type, taille réelle, taille complétée.
3. **Les enregistrements chiffrés** : le fichier complété, en morceaux de 1 Mo.

Chaque partie est chiffrée avec **AES-256-GCM** :

- **Nonce :** le préfixe de 8 octets plus le numéro d’enregistrement. Les clés sont uniques par Locker : un nonce ne se répète jamais sous une même clé.
- **Données authentifiées :** l’en-tête plus le numéro d’enregistrement. Modifier, réordonner, retirer ou ajouter des enregistrements, ou éditer l’en-tête, fait échouer le déchiffrement.
- **Étiquette :** 128 bits par enregistrement.

Les enregistrements permettent de diffuser de gros fichiers en continu et détectent les dommages dès le premier enregistrement invalide. Voir CRYPTOGRAPHY.md dans les sources pour la spécification complète, vérifiée par un déchiffreur indépendant.

## Masquer les tailles

**Taille du fichier :** Locker complète les fichiers par des zéros jusqu’à au moins 256 Kio, puis jusqu’à l’une des huit classes de taille par doublement (jusqu’à 12,5 % au-dessus du minimum). Le remplissage est chiffré et authentifié. Il n’est jamais réduit pour respecter une limite. **Métadonnées :** toujours 4 096 octets avant chiffrement. Les enregistrements de données utilisent des blocs de 1 Mio.

## Phrases secrètes

Renforcées avec **scrypt** (N = 2^17, r = 8, p = 1 ; 128 Mo par essai).

- **Lien et phrase secrète :** Le secret du lien fournit le sel de scrypt (libellé « passphrase salt »). Locker dérive la clé des deux secrets (libellé « file-encryption AES-256-GCM with passphrase »). Le destinataire saisit la phrase secrète avant le téléchargement.
- **Phrase secrète seule :** Le lien contient un localisateur aléatoire et le sel, mais pas de clé. La protection dépend entièrement de la phrase secrète. Quatre mots ou emojis seuls protègent mal contre les tentatives hors ligne. Vous devez accepter ce risque pour utiliser ce mode. Préférez lien et phrase secrète.

Locker ignore les majuscules, les espaces et la ponctuation dans les phrases secrètes. Il ne les stocke ni ne les envoie jamais.

## Envoyer la clé à part

Partagez un lien sans son secret et, séparément, le secret de 43 caractères. Le navigateur du destinataire vérifie que la clé correspond au Locker avant le téléchargement.

## Liens courts

Un code court pointe vers l’identifiant public. Le secret reste après `#` pendant la redirection et n’atteint jamais le serveur.

## Côté destinataire

Le navigateur du destinataire dérive la clé, télécharge le Locker et vérifie l’en-tête et chaque enregistrement. Il n’affiche ou n’enregistre le fichier qu’une fois toutes les vérifications réussies. Les fichiers qui peuvent exécuter du code sont en téléchargement seul, jamais ouverts dans la page.

## Pourquoi il résiste aux ordinateurs quantiques

Seule la cryptographie symétrique protège les Lockers stockés (AES-256-GCM, HKDF-SHA-512, scrypt, SHA-2). Les clés de fichier n’utilisent jamais d’échange de clés publiques, que les ordinateurs quantiques pourraient casser. L’algorithme de Grover laisse à AES-256 environ 128 bits de robustesse. Cela protège les fichiers stockés contre les attaques du type « enregistrer maintenant, déchiffrer plus tard ». HTTPS ou Tor protège la connexion séparément. Une phrase secrète faible reste faible.

## Transfert local

**Nearby (bêta) :** WebRTC (DTLS) et des enregistrements AES-256-GCM dans chaque sens utilisent des clés dérivées de codes d’appairage privés. Les deux personnes confirment huit emojis identiques avant l’envoi de toute information sur les fichiers. Les adresses réseau peuvent être visibles. **Codes caméra :** AES-256-GCM utilise une clé dérivée des mots (quatre par défaut, jusqu’à 24) avec PBKDF2-SHA-256 (600 000 itérations). Des codes enregistrés permettent de deviner hors ligne. Le mode renforcé utilise un code QR séparé contenant une clé privée de 256 bits. Voir [Transfert local](local-transfer.html).
