<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Créer un Locker, écran par écran
menu: Créer un Locker
description: L’écran d’accueil, l’étape Verrouiller et l’écran final en détail.

Découvrez chaque écran et ses options. Pour une introduction rapide, voir [Bien démarrer](get-started.html).

## L’écran d’accueil

| Bouton | Ce qu’il fait |
|---|---|
| **{{ui:tileMemo}}** | Tapez ou collez une note, ou déposez un fichier, puis **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | N’importe quel fichier, jusqu’à la taille indiquée dans **{{ui:settings}}** |
| **{{ui:recStart}}** | **{{ui:capVideo}}** ou **{{ui:capVoice}}** (et **{{ui:capPhoto}}** si pris en charge) |
| **{{ui:tileContact}}** | Une fiche contact |
| **{{ui:tileSecret}}** | Mots de passe, phrases secrètes, codes et sommes de contrôle ([Outils](tools.html)) |
| **{{ui:ltTitle}}** | Envoyer à un appareil à côté de vous ([Transfert local](local-transfer.html)) |

Vous pouvez aussi déposer un fichier sur la page ou sélectionner **{{ui:paste}}**. Utilisez **{{ui:formattedMemo}}** pour les titres, les listes et un aperçu. Locker n’enregistre pas de brouillons. Votre navigateur demande confirmation avant que vous quittiez un travail non envoyé. Si le serveur exige un code d’accès, on vous demandera d’ouvrir votre accès ([Accès](access.html)).

## Notes vocales et vidéos

Utilisez **{{ui:recStart}}** pour enregistrer une note vocale ou une vidéo dans votre navigateur. Choisissez une voix pendant l’enregistrement. **{{ui:vcLower}}**, **{{ui:vcHigher}}** et **{{ui:vcRobot}}** déguisent votre voix. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** et **{{ui:vcCave}}** sont pour s’amuser. Locker n’enregistre que la voix modifiée. Si le déguisement ne démarre pas, rien n’est enregistré. Les déguisements rendent la reconnaissance plus difficile, pas impossible. L’enregistrement s’arrête quand vous changez d’app.

## L’étape de verrouillage

Vous voyez le contenu sélectionné et un bref résumé. Sélectionnez **{{ui:change}}** pour toutes les options.

### Expiration

Choisissez une durée ou sélectionnez **{{ui:loChoose}}** pour une date et une heure précises (avec **{{ui:loZone}}**). Le maximum du serveur s’applique.

### Nombre d’ouvertures

Autorisez un nombre illimité d’ouvertures ou fixez une limite dans le maximum du serveur. Un Locker indisponible a peut-être expiré, atteint sa limite ou été supprimé. Il n’indique jamais qui l’a ouvert.

### Voir une fois

**{{ui:loViewOnce}}** s’ouvre une fois puis se supprime. Vous pouvez aussi choisir 2, 3, 5 ou 10 ouvertures.

### Lien court

**{{ui:loShort}}** crée un lien plus court. La clé suit toujours `#`. Voir [Partage](sharing.html#short-links).

### Détails des photos et fichiers masqués

**{{ui:loMetaPhoto}}** est activé par défaut. Il retire la position et les détails de l’appareil photo des photos prises en charge. S’il n’y parvient pas, Locker demande avant d’envoyer l’original, toujours chiffré. Vérifiez aussi l’image visible.

### Ajouter une phrase secrète

Avec **{{ui:ppAdd}}**, les destinataires ont besoin du lien *et* de la phrase secrète. Générez-en une avec **{{ui:ppNewWords}}** ou **{{ui:ppEmoji}}**. Choisissez :

- **{{ui:ppModeBoth}}** (le plus sûr), ou
- **{{ui:ppModeOnly}}** (le lien ne contient pas de clé ; utilisez une longue phrase secrète pour résister aux tentatives hors ligne).

Partagez la phrase secrète séparément. Locker ne peut pas la récupérer.

Sélectionnez **{{ui:lockIt}}**. Votre appareil chiffre le contenu et n’envoie que des données chiffrées.

## L’écran final

- **Le lien,** masqué jusqu’à ce que vous sélectionniez **{{ui:spShow}}**. Sélectionnez **{{ui:copy}}** pour le copier sans l’afficher.
- **{{ui:sendIt}}** ouvre le menu de partage de votre téléphone.
- **{{ui:shMoreWays}}** : **{{ui:qrBtn}}**, **{{ui:spSeparately}}** pour partager le lien et la clé par des apps différentes, et une option pour cacher le lien dans une photo.
- **{{ui:more}}** : **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** et d’autres options.
- L’heure d’expiration et les ouvertures restantes.

Locker masque de nouveau les secrets quand vous changez d’app.

## Après votre départ

Cet appareil garde la clé de suppression pour que vous puissiez utiliser **{{ui:deleteNow}}** plus tard. Sélectionnez **{{ui:vwForgetBtn}}** pour retirer cette trace. Locker ne garde ni lien, ni clé de déchiffrement, ni contenu.
