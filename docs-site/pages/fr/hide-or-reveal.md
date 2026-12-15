<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cacher ou révéler
menu: Cacher ou révéler
description: Cacher un message chiffré dans une photo ou un texte, le révéler, ou inspecter un contenu caché. Bêta ; tout se passe sur votre appareil.

**{{ui:hrTitle}}** cache de courts messages chiffrés dans des photos ou du texte ordinaire. C’est une fonction bêta, dans **{{ui:makeSecret}}**, marquée **{{ui:hrBeta}}**, sauf si l’opérateur la désactive. Rien ne quitte votre appareil.

Locker chiffre le message avant de le cacher. Quiconque trouve les données cachées a encore besoin de la phrase secrète ou de la clé.

## Cacher un message dans une photo

Choisissez une photo PNG ou JPEG. Locker refuse les autres formats, les fichiers endommagés et les PNG avec une couleur transparente, avant même de les décoder. Écrivez votre message, choisissez la protection et sélectionnez **{{ui:hrHideBtn}}**. Locker vérifie le résultat avant que vous sélectionniez **{{ui:hrSave}}**. Le nouveau PNG ne contient ni détails de l’appareil photo ni métadonnées de position. Votre original reste inchangé.

Raccourcis : **{{ui:hrShortcutLink}}** (écran final), **{{ui:hrShortcutPhoto}}** (une photo que vous envoyez), **{{ui:hrShortcutSecret}}** (un secret généré, dans **{{ui:more}}**), **{{ui:hrHideText}}** (sous une note).

Envoyez la photo **en tant que fichier**. La convertir, la redimensionner, la retoucher, en faire une capture ou la publier sur la plupart des réseaux sociaux détruit le message caché.

## Choisir la protection

- **{{ui:hrPassMode}} :** Quatre mots par défaut. Quelqu’un peut essayer de les deviner hors ligne : réservez ce mode aux messages peu sensibles.
- **{{ui:hrKeyMode}} :** Une clé aléatoire de 256 bits. Envoyez la clé séparément, jamais avec la photo ou le texte.

## Révéler un message caché

Choisissez **{{ui:hrReveal}}** et sélectionnez la photo ou le texte. Saisissez la phrase secrète ou la clé. Locker affiche les liens en texte brut, pas en liens cliquables. En cas de problème, il indique seulement que rien n’a été trouvé.

## Cacher un message dans un texte

Saisissez le texte visible et le message caché. Sélectionnez **{{ui:hrHideBtn}}**. Locker ajoute des caractères invisibles sans modifier le texte visible. Certaines applications suppriment ces caractères et détruisent le message.

## Inspecter une photo ou un texte

**{{ui:hrInspect}}** recherche des caractères invisibles dans le texte et des détails cachés ou des données en trop dans les photos. Un résultat vide ne prouve pas que rien n’est caché.

## Ce que ce n’est pas

- **Pas indétectable.** L’analyse peut souvent détecter des données cachées. Le chiffrement garde le message privé.
- **Pas plus solide que son secret.** Choisissez **{{ui:hrKeyMode}}** pour les messages sensibles.
- **Pas pour les fichiers.** Les photos contiennent jusqu’à 16 337 octets, moins pour les petites images. Le texte contient jusqu’à 465 octets. Les lettres hors de l’alphabet latin de base utilisent chacune plus d’un octet. Utilisez un Locker pour les fichiers.
- **L’inspection n’est pas une garantie.** Locker signale tout ce qu’il n’a pas pu vérifier à cause de la taille ou du format. Un résultat vide ne prouve jamais que rien n’est caché. L’inspection ne supprime pas le contenu caché.

Développeurs : voir STEGANOGRAPHY_FORMAT.md.
