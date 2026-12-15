<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Notes, photos, enregistrements et secrets
menu: Outils
description: Rédigez des notes mises en forme, retouchez des photos, enregistrez voix et vidéo, et générez des secrets sur votre appareil.

## Notes

Écrivez une note sur l’écran d’accueil ou choisissez **{{ui:formattedMemo}}** pour les titres, les listes, les liens et un aperçu. Locker chiffre les notes comme les fichiers et les affiche mises en forme au destinataire.

## Photos

Prenez une photo ou choisissez-en une. Avant de la verrouiller, utilisez **{{ui:peEdit}}** pour :

- **Masquer :** Utilisez un pinceau ou un cadre pour flouter (par défaut), pixelliser ou remplir une zone. **{{ui:peFaces}}** apparaît si votre navigateur prend en charge la détection de visages. Utilisez **{{ui:peFill}}** pour masquer un texte sensible. Le flou et la pixellisation peuvent parfois être inversés.
- **{{ui:peDraw}}** en six couleurs, ajouter **{{ui:peText}}**, ou utiliser **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** et **{{ui:peFlip}}**.

Locker applique vos retouches à une nouvelle image. Avec **{{ui:loMetaPhoto}}**, activé par défaut, il essaie de retirer les métadonnées prises en charge des photos JPEG, PNG et WebP. Il essaie aussi de retirer les métadonnées de position prises en charge des enregistrements MP4, MOV, M4A et 3GP avant le chiffrement. Il ne peut pas retirer tous les détails de tous les formats. Si le retrait échoue ou si le format n’est pas pris en charge, Locker demande avant d’envoyer l’original. Vérifiez aussi le contenu visible pour repérer les détails identifiants.

## Voix et vidéo

Enregistrez des notes vocales et des vidéos directement dans le navigateur. La caméra et le micro ne fonctionnent que tant que l’enregistreur est ouvert. La protection haute fréquence guette les sons cachés au-dessus de 17,8 kHz, utilisés par certaines balises de pistage. Elle arrête l’enregistrement si elle détecte un son, mais ne peut pas en identifier la source. Une détection ne prouve pas un pistage. La protection arrête l’enregistrement plutôt que de retirer les sons des fichiers enregistrés.

## Secrets

Utilisez **{{ui:makeSecret}}** pour créer sur votre appareil des mots de passe, des phrases secrètes, des codes de vérification, des clés en mots et des sommes de contrôle. Il peut aussi lire un code pixel art PrivacySafe. Rien ne quitte votre appareil, sauf si vous le partagez dans un Locker. Les résultats restent flous jusqu’à ce que vous les touchiez.

Choisissez un type de secret. Sélectionnez **{{ui:back}}** pour revenir à la liste. Votre résultat apparaît en premier, avec des options pour l’afficher, le masquer ou en générer un autre. Réglez le secret dans **{{ui:settings}}**.

Les phrases secrètes et les clés en mots utilisent la [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist). Elle contient 2 048 mots sympathiques et convenables au travail. [PrivacySafe Bot](https://privacysafe.bot) a inspiré les outils Secrets.

Un code de vérification aide à confirmer qu’un Locker est parvenu au bon destinataire. Partagez le code dans un Locker et comparez-le lors d’un appel. Il n’aide à identifier la personne que si vous connaissez déjà sa voix ou son visage. Lorsque c’est disponible, utilisez **{{ui:hrTitle}}** pour cacher un message chiffré dans une photo ou un texte (voir [Cacher ou révéler](hide-or-reveal.html)).
