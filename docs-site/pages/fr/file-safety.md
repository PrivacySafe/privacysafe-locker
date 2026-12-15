<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Sécurité des fichiers
description: Aperçus, fichiers en téléchargement seul et avertissements pour les programmes, les fichiers déguisés et les macros.

Locker accepte tous les types de fichiers. Comme l’expéditeur choisit le nom et le type, le navigateur du destinataire les vérifie au lieu de leur faire confiance. Toutes les vérifications ci-dessous ont lieu sur l’appareil du destinataire après le déchiffrement. Rien n’est envoyé, et le serveur n’apprend rien de nouveau.

## Affichage et téléchargement

- **{{ui:download}}** enregistre le fichier comme de simples octets. Il ne peut pas s’ouvrir comme une page avec les droits de Locker.
- **L’affichage dans la page** est limité aux photos (pas SVG), à l’audio, à la vidéo et au texte brut.
- **Téléchargement seul :** SVG, pages web, PDF, documents et tous les autres types de fichiers. Locker n’affiche jamais d’aperçu des PDF.

## Noms de fichiers

Locker retire les caractères invisibles et les contrôles de direction qui pourraient déguiser un nom de fichier. Il retire aussi les caractères de contrôle, les séparateurs de dossiers et les noms de périphériques réservés. Un nom qui semble finir par `photo.jpg` mais finit en réalité par `.exe` s’affiche tel quel. Locker indique le type de fichier séparément.

## Avertissements

- **Les programmes et scripts** sont en téléchargement seul, avec un avertissement. Cela couvre les programmes et installateurs Windows, macOS, GNU/Linux et Android, les scripts shell et PowerShell, les macros Office, les extensions de navigateur et de LibreOffice, ainsi que les pages web enregistrées qui exécutent des scripts depuis le disque.
- **Les contenus qui ne correspondent pas au nom** affichent un avertissement. Locker compare les premiers octets du fichier à son nom. Il repère les déguisements courants, mais pas tous. Il peut par exemple identifier un `.jpg` qui est en réalité un programme Windows, ou un `.png` qui est en réalité une page web.
- **Les documents avec macros** affichent un avertissement. Locker examine la table des matières du fichier à la recherche de scripts OpenDocument et de macros Office, sans les ouvrir ni les exécuter. Ces fichiers peuvent porter des noms de documents ordinaires : le nom seul ne suffit donc pas.

N’ouvrez de tels fichiers que si vous faites confiance à l’expéditeur.

## Formats ouverts

Locker vérifie aussi les formats ouverts et libres : OpenDocument (textes, tableurs, présentations, dessins et plus), EPUB, Ogg, FLAC, WebM et Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster, ainsi que les fichiers Krita, GIMP et Blender. Les aperçus audio et vidéo dépendent du navigateur. **{{ui:download}}** permet d’enregistrer n’importe lequel de ces formats.

## Signaler un Locker

**{{ui:reportTitle}}** ouvre la page de signalement d’abus de l’opérateur dans un nouvel onglet (https://ivycyber.com/abuse pour le Locker d’Ivy Cyber). Elle affiche le code du Locker à inclure dans votre signalement. Le code ne peut pas ouvrir le Locker. Locker lui-même n’envoie ni ne conserve aucun signalement. L’opérateur peut utiliser le code pour retirer le Locker.
