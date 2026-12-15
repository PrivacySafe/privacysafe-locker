<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ouvrir un Locker, écran par écran
menu: Ouvrir un Locker
description: Ouvrir un Locker, saisir une phrase secrète ou une clé, voir et télécharger des fichiers, gérer les avertissements et signaler un Locker.

Vous avez reçu un lien de Locker ? Ouvrez-le dans n’importe quel navigateur récent. Ni compte ni application nécessaires.

## Ouvrir le lien

Ouvrez le lien pour voir **{{ui:openBtn}}**. Votre navigateur ne télécharge pas le fichier chiffré tant que vous ne l’avez pas sélectionné. Les aperçus dans les messageries ne consomment pas d’ouverture. Votre navigateur télécharge ensuite le Locker et le déchiffre sur votre appareil. Locker retire la clé de la barre d’adresse à l’ouverture.

## S’il demande une phrase secrète

**{{ui:ppNeeded}}** : demandez la phrase secrète à l’expéditeur. Saisissez-la et sélectionnez **{{ui:ppUnlock}}**. Locker la vérifie sur votre appareil (**{{ui:ppChecking}}**). Les majuscules, les espaces et les tirets n’ont pas d’importance. Le Locker chiffré est téléchargé une seule fois, à votre première tentative. Si la phrase secrète est fausse, Locker affiche **{{ui:ppWrong}}**. Les tentatives suivantes se font sur votre appareil, sans nouveau téléchargement.

## S’il demande une clé

**{{ui:spKeyNeeded}}** signifie que l’expéditeur a partagé la clé séparément. Collez la clé ou le lien complet. Locker vérifie que la clé correspond à ce Locker avant de télécharger quoi que ce soit.

## Voir le contenu

- **Les notes** s’affichent mises en forme. Choisissez **{{ui:vwShowSource}}** dans **{{ui:more}}** pour lire le texte original.
- **Les photos** s’adaptent à votre écran. **{{ui:vwActual}}** affiche chaque pixel. **{{ui:peRotate}}** fait pivoter l’image d’un quart de tour.
- **Les animations** se mettent en pause si vous préférez réduire les animations. Sélectionnez **{{ui:vwPlay}}** pour les lancer.
- **L’audio et la vidéo** se lisent ici si votre navigateur prend en charge le format.
- **Les PDF** sont déchiffrés sur votre appareil. Téléchargez-les pour utiliser votre lecteur PDF.
- **Les cartes de contact** affichent le nom, la photo et les coordonnées, avec des boutons **{{ui:copy}}** et **{{ui:cardSave}}**.
- Les autres fichiers affichent leur nom et leur taille. Sélectionnez **{{ui:download}}** pour les enregistrer.

Sélectionnez **{{ui:download}}** pour enregistrer le fichier déchiffré sur votre appareil.

## Fichiers susceptibles d’exécuter du code

Les programmes, scripts et documents avec macros sont en téléchargement seul, avec un avertissement. Locker avertit aussi si le contenu d’un fichier ne correspond pas à son nom, par exemple un programme déguisé en photo. N’ouvrez ces fichiers que si vous faites confiance à l’expéditeur.

## La dernière ouverture

Si c’était la dernière ouverture autorisée, Locker affiche **{{ui:vnGone}}**.

## S’il ne peut pas être ouvert

**{{ui:cantOpen}}** Locker utilise le même message dans tous les cas, pour que le lien ne révèle rien d’un Locker disparu. Demandez un nouveau lien à l’expéditeur.

## Signaler un Locker

**{{ui:reportTitle}}** ouvre la page de signalement d’abus de l’opérateur dans un nouvel onglet. Copiez le code du Locker dans votre signalement. Locker lui-même n’envoie rien, et le code ne peut pas l’ouvrir. L’opérateur peut désactiver le Locker avec ce code.
