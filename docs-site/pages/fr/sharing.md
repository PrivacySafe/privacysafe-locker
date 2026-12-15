<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Partager un Locker
menu: Partage
description: Choisissez comment partager un Locker : liens, liens courts, codes QR, phrases secrètes, clés séparées et Voir une fois.

## Partager un lien de Locker

Un lien standard ressemble à `https://your-locker/#key`. La partie après `#` est la clé. Les navigateurs ne l’envoient pas au serveur. Locker la retire de la barre d’adresse à l’ouverture. **Toute personne qui a le lien complet peut ouvrir ce Locker,** alors ne le partagez qu’avec le destinataire prévu. Les liens avec phrase secrète seule ne contiennent pas de clé.

## Liens courts

Les liens courts sont activés par défaut, sauf si votre opérateur les a désactivés. Vous pouvez les décocher pour n’importe quel Locker. Un lien court ne contient que la clé après `#` et fait environ la moitié d’un lien complet. Le serveur garde l’identifiant aléatoire du Locker et une valeur dérivée de la clé qui ne permet pas de la retrouver. Avec **{{ui:spSeparately}}**, le lien sans la clé devient une adresse courte `/s/`.

## Codes QR

Sur l’écran final, sélectionnez **{{ui:shMoreWays}}** › **{{ui:qrBtn}}** pour afficher le lien sous forme de code QR. Il reste flou jusqu’à ce que vous le touchiez.

## Ajouter une phrase secrète

Ajoutez un deuxième secret et envoyez-le séparément, en personne ou par une autre app. À l’étape Verrouiller, ouvrez **{{ui:more}}** et choisissez :

- **Lien et phrase secrète :** Les deux sont nécessaires.
- **Phrase secrète seule :** Le lien ne contient pas de clé. Quiconque l’a peut télécharger le Locker chiffré et deviner la phrase secrète hors ligne. Utilisez de 12 à 24 mots générés, ou le lien et la phrase secrète ensemble pour les fichiers sensibles.

Locker utilise scrypt pour ralentir chaque tentative. Il ne peut pas récupérer votre phrase secrète.

## Envoyer la clé à part

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** vous donne un lien sans la clé et la clé à part. Envoyez-les par des canaux différents. Aucun des deux n’ouvre le Locker seul.

## Favoris

Choisissez **{{ui:bmAdd}}** pour garder un Locker sous la main dans cet onglet et le repartager, avec Copier, Partager, code QR et Retirer. Les favoris ne sont jamais enregistrés et disparaissent quand vous fermez ou rechargez l’onglet. Pour les garder, ouvrez la liste des favoris et choisissez **{{ui:bmExport}}** : un fichier chiffré protégé par une phrase secrète, ou du texte en clair que toute personne qui obtient le fichier peut utiliser. **{{ui:bmImport}}** les ramène. Tout se passe uniquement sur votre appareil ; rien n’est envoyé.

## Voir une fois et limites d’ouverture

Choisissez **{{ui:loViewOnce}}** ou une autre limite d’ouvertures. Un Locker indisponible a peut-être expiré, atteint sa limite ou été supprimé. Locker ne révèle pas qui l’a ouvert. À la dernière ouverture, il invite le destinataire à enregistrer une copie.

## Supprimer un Locker plus tôt

Ouvrez le Locker sur l’appareil qui l’a créé. Sélectionnez **{{ui:vwDelete}}** dans **{{ui:more}}**. Choisissez **{{ui:vwForgetBtn}}** pour retirer seulement la trace de suppression.

## Fiches de contact

Partagez votre nom, votre photo et vos coordonnées dans un Locker chiffré. Les exports (code QR, vCard, PDF et image) **ne sont pas chiffrés**. L’exception est **{{ui:exEnc}}** : il est protégé par une phrase secrète, créé sur votre appareil et se rouvre avec Importer.
