<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Confidentialité
description: Ce que le serveur conserve, ce que votre navigateur garde et comment Locker aide à protéger votre écran.

Locker est **éphémère** : chaque Locker expire et est supprimé. Il est aussi **à connaissance nulle** : le serveur détient des données chiffrées sans les clés pour les lire.

## Ce que conserve le serveur

- **Les Lockers chiffrés** jusqu’à leur expiration, sous des identifiants aléatoires. Le serveur conserve leur taille, leur expiration et les ouvertures restantes. Les identifiants incluent le jour de l’envoi. Les Lockers supprimés laissent un marqueur vide jusqu’au nettoyage de ce jour-là.
- **Par code d’accès** (lorsqu’il est requis) : un identifiant aléatoire, le forfait, les Mots ou Emojis d’accès scellés, le solde d’envoi et des empreintes à sens unique avec clé de l’éventuelle phrase de récupération et du code de révocation. Pas de date d’expiration, pas d’historique et aucune trace reliant un accès à un Locker. Un accès terminé est entièrement supprimé.
- **En mémoire seulement :** des compteurs de débit temporaires par adresse, avec des empreintes qui changent toutes les heures.
- **Les liens courts** (activés par défaut) : une correspondance entre un code court et l’identifiant d’un Locker, jamais sa clé.

Certains horodatages du système de fichiers peuvent subsister.

## Ce qu’il ne conserve jamais

L’application ne conserve ni noms, ni données de paiement, ni adresses IP, ni détails du navigateur, ni historiques d’envoi ou de téléchargement, ni correspondances entre codes d’accès et Lockers. L’application prise en charge n’envoie jamais de noms de fichiers, de contenus ni de clés. Le serveur voit les détails des requêtes pendant qu’il gère les connexions. Vous devez tout de même faire confiance aux pratiques de votre hébergeur et au code que le serveur fournit. Pour protéger le service, une source qui le submerge peut être bloquée pendant un temps : cette trace reste uniquement en mémoire, prend fin en 24 heures au plus et n’est jamais conservée comme journal. Les administrateurs peuvent aussi bloquer eux-mêmes des adresses, des réseaux et des opérateurs de réseau (ASN).

## Ce que garde votre navigateur

Votre navigateur garde une clé de suppression pour les Lockers créés sur cet appareil. Elle ne peut pas les ouvrir. Il garde aussi la langue et les réglages, ainsi que votre code d’accès si vous choisissez de le mémoriser. Votre session dure le temps de l’onglet. Locker ne stocke ni contenus, ni clés de fichier, ni phrases secrètes. L’extension garde brièvement les liens terminés dans le stockage de session. Les navigateurs et les systèmes d’exploitation peuvent conserver leurs propres données.

## Votre entourage

Locker masque les clés, les codes QR et les phrases secrètes jusqu’à ce que vous sélectionniez **Afficher**. Il les masque de nouveau quand vous changez d’app. Copiez-les sans les afficher. **{{ui:ssLabel}}** masque tout quand vous changez d’app. Voir [Assistants IA et capture d’écran](ai-assistants.html).

## En dehors de l’application

Votre réseau, votre hébergeur, les proxys et les sauvegardes sont hors de Locker. Les réglages nginx fournis désactivent les journaux d’accès et le cache du proxy. Tor ou un VPN peuvent réduire l’exposition sur le réseau, mais pas supprimer l’analyse du trafic. Nearby n’est pas un transport Tor ou I2P. La boutique d’Ivy Cyber tient ses propres registres de facturation. Pour protéger votre vie privée, l’accès et la facturation sont gérés séparément. Révoquer l’accès n’annule pas la facturation. Contactez le support pour annuler la facturation ou demander un accès de remplacement. Locker ne signale jamais au support ni à la facturation qu’un accès a pris fin. Voir [Demandes de données](data-requests.html).
