<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ce en quoi vous devez avoir confiance
description: Ce que protège le chiffrement, pourquoi les applications web demandent de la confiance et comment la réduire.

## Ce que protège le chiffrement

Locker chiffre les fichiers sur votre appareil avant l’envoi. Les liens standard portent la clé après `#`, et les navigateurs n’envoient pas cette partie dans les requêtes web. D’autres modes exigent une clé séparée ou une phrase secrète. Quelqu’un qui copie les données chiffrées stockées ne peut toujours pas les lire sans le secret requis.

## La seule chose en laquelle vous avez encore confiance

Le chiffrement ne peut pas vous protéger du code qui l’effectue. Votre navigateur télécharge le code du site depuis le serveur chaque fois que vous ouvrez Locker. Un serveur compromis ou contraint pourrait envoyer à un seul visiteur un code modifié qui expose sa clé, sans que personne d’autre ne le remarque. Cela vaut pour tous les outils de chiffrement qui fonctionnent comme des sites web ordinaires, pas seulement pour Locker.

## Comment réduire cette confiance

- **Utilisez l’extension de navigateur.** Le code installé ne change pas quand le site change. Un serveur ne peut pas le remplacer pour une seule visite. Voir [Extension de navigateur](extension.html).
- **Faites tourner votre propre Locker.** Vous contrôlez le serveur. Voir [Auto-hébergement](self-hosting.html).
- **Vérifiez le code.** Locker est un logiciel 100 % libre et open source (FLOSS), sous licence GNU AGPL v3 ou ultérieure. Chacun peut comparer le code source public avec le code fourni par un serveur. Chaque version est accompagnée des sommes de contrôle SHA-256 de ses paquets.
- **Utilisez l’adresse onion** quand elle existe. Elle évite les requêtes DNS publiques et les autorités de certification pour cette adresse. Votre fournisseur réseau transporte un trafic chiffré, mais ne peut pas voir quel serveur Locker vous utilisez.

## Ce que fait Locker

Une politique de sécurité stricte protège chaque page. Elle n’exécute que les scripts propres à Locker, ne charge rien depuis d’autres sites et n’a pas de code en ligne. Cela empêche de nombreuses attaques par injection de code, mais pas qu’un serveur modifie délibérément ses propres scripts. Voir [Le modèle de menace](threat-model.html).
