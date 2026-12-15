<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ce que le serveur conserve
description: Quels registres Locker conserve, combien de temps, et ce qu’il ne journalise jamais.

La première règle de Locker est simple : **une information jamais collectée ne peut être ni perdue, ni volée, ni remise à quiconque.** Plutôt que d’anonymiser ou de chiffrer des registres inutiles vous concernant, Locker évite de les créer. Vos fichiers sont chiffrés sur votre appareil. Le serveur ne garde que ce dont il a besoin pour les livrer et les supprimer.

## Jamais reçu, ou jamais gardé

Le serveur ne reçoit jamais les noms de fichiers en clair, le contenu des fichiers, les clés de fichier ni les phrases secrètes. Ils sont chiffrés ou restent après `#` dans le lien, et les navigateurs n’envoient pas cette partie au serveur. Locker ne demande ni noms, ni adresses e-mail, ni numéros de téléphone. Il n’a ni comptes ni profils et ne garde aucun historique d’envoi ou de téléchargement. Il ne stocke ni adresses IP ni détails du navigateur. Il ne garde aucune trace reliant les codes d’accès aux Lockers qu’ils ont créés.

## Gardé, et combien de temps

- **Le Locker chiffré**, jusqu’à son expiration (14 jours au maximum) ou sa dernière ouverture autorisée. Locker le supprime ensuite. Le remplissage masque la taille originale exacte.
- **Son expiration et son nombre d’ouvertures**, supprimés avec le Locker.
- **Un marqueur anti-réutilisation** pour chaque identifiant, jusqu’à la fin du jour de l’envoi.
- **Des compteurs de débit**, gardés uniquement en mémoire sous forme d’empreintes avec clé qui changent toutes les heures. Jamais écrits sur le disque.
- **Registres d’accès**, uniquement là où un accès est exigé : un identifiant aléatoire, la formule, le solde d’envoi actuel (pas un historique des envois) et les données de vérification scellées de vos Mots ou Emojis d’accès. Supprimés quand l’accès prend fin. Rien n’y vous nomme ni ne les relie à vos Lockers.
- **Les données de provisionnement** (pour les accès créés via l’extension WordPress) : une empreinte avec clé de la référence de gestion de l’accès, supprimée quand l’accès prend fin. Les requêtes ne sont acceptées que pendant quelques minutes et ne sont jamais écrites sur le disque.
- **Les empreintes de révocation et de récupération :** des empreintes à sens unique avec clé, qui ne peuvent pas être reconverties en vos codes. Supprimées quand l’accès prend fin.

## Aucun journal de requêtes

Le serveur ne journalise ni adresses des requêtes, ni identifiants, ni jetons, ni détails du navigateur. Les configurations nginx fournies désactivent les journaux d’accès, le cache et la mise en tampon du proxy. L’unité de service rejette la sortie du serveur et désactive les vidages mémoire et le swap pour le service. Les commandes d’administration ne modifient que l’état actuel. Elles ne gardent aucun historique.

## Ce qui est hors de Locker

Le serveur voit les connexions pendant qu’il traite les requêtes. Votre réseau, votre hébergeur, les sauvegardes, les instantanés, le DNS et les observateurs du réseau sont hors de Locker. Tor ou un VPN de confiance peuvent réduire l’exposition sur le réseau. Les heures de création et de modification des fichiers peuvent rester sur le disque du serveur.

Pour une liste détaillée des registres et des connexions, voir l’[inventaire des données](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) et l’[inventaire des connexions réseau](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md).
