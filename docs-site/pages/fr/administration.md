<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Administration
description: Gérez invitations, accès, forfaits, limites et nettoyage avec l’outil d’administration via SSH.

Il n’y a pas d’interface d’administration web. Connectez-vous en SSH et lancez l’outil d’administration avec le compte du service :

```bash
privacysafe-locker-admin COMMAND [options]
```

Les commandes d’accès communiquent avec le serveur en cours d’exécution. Elles demandent le code d’accès au lieu de l’accepter sur la ligne de commande. La commande `revoke` demande une confirmation. Les commandes de suppression affichent un aperçu tant que vous n’ajoutez pas `--execute`. N’utilisez `--offline` que lorsque le serveur est arrêté. Les commandes modifient l’état actuel sans journaliser ni garder d’historique.

## Invitations et accès

| Commande | Ce qu’elle fait |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Crée une invitation à usage unique. Affichée une fois ; seul son hash est conservé. L’accès qui en résulte n’expire pas. |
| `invite-cancel` | Annule une invitation inutilisée |
| `access-status` | Indique s’il existe et quel est son forfait |
| `tier-set --tier T` | Change le forfait sans réinitialiser l’utilisation |
| `revoke` | Met fin définitivement à l’accès et supprime ses données. Tapez REVOKE pour confirmer après avoir vérifié l’achat. |
| `maintenance` | Nettoie les invitations expirées et les opérations interrompues |

## Limites

| Commande | Ce qu’elle fait |
|---|---|
| `limits-policy` | Affiche les quatre forfaits et les limites du serveur |
| `limits-show` | Limites en vigueur et ce qu’il reste |
| `limits-set --uploads N --bytes N --max-file N` | Limites personnalisées pour un accès |
| `limits-clear` | Retour aux limites du forfait |
| `allowance-reset` | Rend tout le quota immédiatement |

## Lockers et signalements

Locker supprime automatiquement les éléments expirés. Utilisez l’outil pour supprimer les Lockers plus anciens qu’un nombre de jours donné. Vous pouvez aussi retirer un Locker signalé (`disable` avec son code). L’outil ne peut pas savoir qui l’a créé, car cette information n’est pas conservée.

## L’extension WordPress

Utilisez `provision-token` pour créer le jeton de l’[extension WordPress](wordpress-plugin.html). Locker l’affiche une fois. Les requêtes ne sont acceptées que pendant quelques minutes et ne sont pas conservées.

## Prix du marché pour Crypto et paiements

Les conversions de devises des cartes de contact utilisent des prix publics. L’installateur met en place un service de prix séparé. Il est désactivé par défaut. Pour l’activer :

1. Enregistrez votre clé d’API CoinGecko dans `/etc/privacysafe-locker/coingecko.key`, lisible uniquement par root. Créez ce fichier avec `sudo install -m 0400 /dev/null`, puis modifiez-le avec `sudoedit`. La clé reste ainsi hors de l’historique de votre shell.
2. Lancez une fois : `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Il vérifie votre forfait, vos crédits et les informations publiques des jetons CIA et AUDD.
3. Définissez `MD_TRANSPORT=subscription` dans `/etc/privacysafe-locker/market-data.env`. N’ajoutez `MD_PUBLISH_CONFIRMED=yes` que si CoinGecko vous a confirmé par écrit que vous pouvez publier ce flux. Lancez ensuite `sudo systemctl enable --now privacysafe-locker-market-data`.

Le service interroge une liste fixe d’actifs selon un calendrier fixe, environ 108 000 requêtes par mois. Un budget mensuel strict limite l’utilisation. Il n’envoie à CoinGecko aucune information sur vos membres. Toutes les autres fonctions de Locker marchent sans lui. Voir `tools/market-data/README.md` pour les détails.

## Maintenance et vérifications

| Commande | Ce qu’elle fait |
|---|---|
| `doctor` | Vérifications en lecture seule des droits des dossiers, des index et des fichiers d’historique ; aucune donnée client |
| `privacy-audit` | Vérification en lecture seule des réglages de confidentialité. Ne vérifie ni votre hébergeur, ni votre proxy, ni vos sauvegardes. |
| `defense-audit` | Affiche les limites de débit et l’espace libre pour les envois |
| `temp-cleanup` | Supprime les envois inachevés de plus de 24 heures |
| `purge-older DAYS` | Montre quels Lockers de plus de DAYS seraient supprimés ; ajoutez `--execute --confirm-all` pour les supprimer |

Lancez `privacysafe-locker-admin help` pour la liste complète des commandes et options.
