<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Demandes de données
description: Ce qu’un opérateur de Locker peut dire face à des demandes de données, et quels autres registres vérifier.

Ceci est une fiche technique, pas un avis juridique. Vérifiez tous les registres que vous contrôlez avant de répondre à une demande. Ne supprimez jamais ce que la loi vous oblige à conserver.

## Une déclaration à adapter

Confrontez cette déclaration à votre installation avant de l’utiliser. Elle décrit les registres de l’application. Votre serveur web, votre hébergeur, vos sauvegardes et votre boutique peuvent détenir d’autres registres.

> PrivacySafe Locker chiffre le contenu des fichiers dans le navigateur de l’expéditeur. Dans un lien standard, le secret de déchiffrement suit `#`. Les navigateurs n’envoient pas cette partie dans les requêtes web. D’autres modes exigent une clé séparée ou une phrase secrète. Le serveur ne reçoit jamais ces secrets et ne peut pas déchiffrer les fichiers stockés. Locker n’a pas de comptes. Il ne collecte ni ne conserve de noms, d’adresses e-mail, de numéros de téléphone, de noms d’utilisateur, de mots de passe ou de données de paiement. Lorsqu’un accès est requis pour créer des Lockers, une invitation à usage unique le configure. Des Mots ou Emojis d’accès l’ouvrent. Nous ne conservons qu’un identifiant aléatoire, le forfait, des éléments de vérification scellés et le solde d’envoi. L’accès n’expire pas, et un accès terminé est entièrement supprimé. L’application ne garde aucune trace reliant un fichier stocké à l’accès qui l’a créé. Elle ne conserve ni adresses IP ni historique d’envoi. Les fichiers chiffrés sont supprimés automatiquement à leur expiration.

## Ce qui peut exister

- Des Lockers chiffrés pas encore expirés, avec leur taille, leur expiration et les ouvertures restantes.
- Des données par accès (voir [Confidentialité](privacy.html)) et les empreintes d’invitations non utilisées.
- Si le plugin WordPress est utilisé : des empreintes avec clé des références de gestion, supprimées avec chaque accès ; les requêtes du plugin ne sont jamais conservées (voir [Ce que garde le serveur](what-the-server-keeps.html)).

## Cherchez aussi ailleurs

Vérifiez aussi les journaux du serveur web et du proxy (désactivés dans les modèles fournis), les registres de l’hébergeur, les sauvegardes, l’historique du shell et votre correspondance. Vous avez peut-être, par exemple, une trace de la façon dont vous avez transmis une invitation. Un site qui attribue des accès, par exemple avec l’extension WordPress, tient ses propres registres de qui a un accès en cours. Locker ne détient aucun de ces registres.
