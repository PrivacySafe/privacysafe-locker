<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Auto-hébergement
description: Installez et faites tourner votre propre Locker avec nginx ou Apache, avec ou sans Tor.

PrivacySafe Locker est un logiciel 100 % libre et open source (FLOSS), sous licence GNU AGPL v3 ou ultérieure. Faites tourner votre propre serveur.

## Prérequis

Il vous faut un serveur neuf sous Ubuntu 24.04 ou 26.04 LTS, Debian 13 ou Debian unstable, ou Trisquel 12. Créez les enregistrements DNS de votre domaine et de son alias `www.`. Ouvrez les ports 80 et 443 et assurez-vous d’avoir un accès SSH. Docker est aussi pris en charge.

## Installation

```bash
sudo ./install.sh
```

Saisissez votre domaine principal (par exemple `privacysafe.example`). Choisissez de servir ou non l’alias `www.`, qui redirige vers le domaine principal. Saisissez une adresse e-mail pour les avis de certificats. L’installateur vérifie le serveur avant toute modification et s’arrête si une vérification échoue. Il installe et vérifie tout, puis affiche l’adresse onion. Voir `deploy/FRESH_OS_INSTALL.md` dans les sources pour l’installation sans surveillance et les autres options. La configuration guidée compte neuf étapes courtes : déploiement, forfaits du service, adresse du site et serveur web, HTTPS, Tor, coordonnées publiques, protection contre les abus, mises à jour de sécurité, et un récapitulatif de chaque changement avant toute installation. Les liens courts sont activés par défaut. À l’étape 3, vous pouvez indiquer un domaine court qui vous appartient pour des liens encore plus courts ; il ne fait que rediriger vers votre Locker, et les visiteurs onion reçoivent toujours des liens onion. Les prix du marché sont facultatifs et se règlent dans les paramètres avancés. À la fin, il vérifie que tout fonctionne, et pas seulement que tout tourne.

Les nouvelles installations sont un déploiement **TEST** gratuit, ouvert à tous : 25 Mo par Locker, conservés jusqu’à 3 jours. Choisissez **PRODUCTION** (`--production`) pour l’accès sur invitation, les formules et l’autorisation anonyme des envois.

## Ce qu’il met en place

- **Locker** tourne sous un compte de service. Il stocke les Lockers chiffrés dans un dossier privé au nom aléatoire, dans le répertoire de données (par défaut `/var/lib/privacysafe-locker` ; utilisez `--data-dir` pour le changer et `--prefix` pour l’emplacement de l’application). L’installateur crée le dossier une fois. Il n’est jamais renommé.
- **nginx ou Apache**, durci avec TLS 1.3 uniquement, HSTS, des en-têtes de sécurité stricts et **les journaux d’accès désactivés**. Les noms d’hôte inconnus et l’adresse IP seule sont refusés.
- **Un site onion Tor** pour l’ensemble de Locker, annoncé au Tor Browser.
- **Des certificats** Let’s Encrypt, renouvelés automatiquement.
- **Mises à jour** : l’installateur met d’abord à jour tous les paquets. nginx et tor proviennent de leurs propres projets. Les mises à jour de sécurité s’installent automatiquement, y compris celles de Node.js.
- **Le nettoyage** des Lockers expirés.
- **Protection contre les abus** : blocages courts et automatiques des sources qui submergent le site (uniquement en mémoire, jamais journalisés) et blocages que vous définissez vous-même. Voir `docs/ABUSE_PROTECTION.md` dans les sources.

## Configuration

Réglez la rétention, la taille des fichiers, les limites de débit, les liens courts, l’accès, les forfaits et la connexion WordPress dans `server.conf`. Ce fichier définit aussi l’adresse des guides d’aide et les adresses onion des sites liés pour les visiteurs Tor. Voir `docs/CONFIGURATION.md` dans les sources.

Gérez le serveur en SSH avec `privacysafe-locker-admin`. Voir [Administration](administration.html).

## Obtenir le code source

Obtenez le code source sur [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), sous licence GNU AGPL v3 ou ultérieure.

## Nearby (expérimental)

Nearby est en bêta et activé par défaut. Pour le désactiver, définissez `"nearby": {"enabled": false}` dans la configuration du serveur et redémarrez-le. Chacun peut aussi le désactiver dans Transfert local. Les services onion ne proposent jamais Nearby.
