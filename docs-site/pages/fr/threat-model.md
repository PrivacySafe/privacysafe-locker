<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Le modèle de menace
description: De qui Locker vous protège, ce que ces personnes peuvent voir et où s’arrête la protection.

Comprenez de qui Locker vous protège et quelles sont les limites de cette protection.

## Quelqu’un qui observe le réseau

Cela comprend votre fournisseur d’accès, l’opérateur du Wi-Fi ou toute personne qui surveille le réseau. **Ils peuvent voir** que vous utilisez un serveur Locker et, en gros, combien de données circulent. **Ils ne peuvent pas voir** ce que vous partagez, grâce à HTTPS et au chiffrement sur votre appareil. La clé du lien n’atteint jamais le serveur. Tor peut masquer la destination aux observateurs locaux.

## L’opérateur du serveur, ou qui s’y introduit

**Ils peuvent voir** les Lockers chiffrés, leurs tailles chiffrées exactes, leurs heures d’expiration et leurs nombres d’ouvertures. Pendant le traitement des requêtes, ils voient aussi les adresses IP et les heures. Aucun registre sur disque ne relie les codes d’accès aux Lockers. Ils peuvent supprimer des Lockers ou refuser le service, mais pas déchiffrer le contenu sans les clés. **La limite :** L’opérateur contrôle le JavaScript envoyé à votre navigateur et pourrait le modifier lors d’une visite ultérieure. L’extension installée et le code source public aident à réduire ce risque. Aucune application web ne l’élimine complètement.

## Transferts Nearby

Les appareils s’appairent par codes QR plutôt que par un serveur. Après l’appairage, l’autre appareil peut voir votre adresse réseau, les noms et les tailles des fichiers. Les réseaux voient le moment et le volume des échanges. Gardez les codes d’appairage privés. Un VPN ne masque pas forcément toutes les adresses. Nearby n’est pas un transport Tor ou I2P. Utilisez Tor ou les codes caméra si cela compte pour vous.

## L’hébergeur

L’hébergeur voit ce que voit l’opérateur du serveur, plus les registres réseau qu’il conserve. Locker désactive les journaux d’accès dans les réglages de son serveur web. Vérifiez à part les réglages de votre hébergeur.

## Le site qui fournit l’accès

Le site qui attribue les accès, comme la boutique d’Ivy Cyber ou un site utilisant l’extension WordPress, peut créer des invitations. Il ne peut vérifier, changer de niveau ou terminer que les accès qu’il a créés. Il tient ses propres registres. **Il ne peut pas** envoyer, ouvrir, lister ou supprimer des Lockers, ni voir les liens ou les clés. Voir [Extension WordPress](wordpress-plugin.html).

## Quelqu’un qui connaît votre accès

Quelqu’un qui a votre code d’accès et vos Mots ou Emojis d’accès pourrait utiliser votre quota pour créer des Lockers. **Il ne peut** ouvrir aucun Locker avec cet accès. Mettez fin à l’accès avec votre code de révocation, utilisez votre phrase de récupération pour choisir de nouveaux Mots ou Emojis d’accès, ou contactez le support avec votre code d’accès.

## Quelqu’un qui a le lien d’un Locker

**Avec un lien standard, ils peuvent** ouvrir ce Locker, car le lien contient la clé. D’autres modes exigent aussi une phrase secrète ou une clé séparée. Ne partagez les liens qu’avec le destinataire. Pensez à une limite d’ouvertures ou à Voir une fois. **Ils ne peuvent pas** utiliser le lien pour ouvrir un autre Locker.

## Quelqu’un qui a un lien à phrase secrète seule

**Ils peuvent** télécharger les données chiffrées et deviner la phrase secrète hors ligne. scrypt rend chaque tentative coûteuse. Huit mots générés ou plus (88 bits pour huit mots) rendent la devinette irréaliste. Quatre mots seuls, non.

## Quelqu’un à côté de vous

**Ils pourraient** voir votre écran. Locker masque les clés, les codes QR et les phrases secrètes jusqu’à ce que vous les affichiez, et les masque de nouveau quand vous changez d’app. Avec Nearby, comparez ensemble les huit emojis en personne sur les deux écrans. Une correspondance ne prouve pas l’identité de l’autre personne.

## Quelqu’un qui a votre appareil

Locker ne stocke ni contenus ni clés de fichier. Les navigateurs et les systèmes d’exploitation peuvent conserver leurs propres données. Votre appareil garde une clé de suppression pour les Lockers qu’il a créés, ainsi que votre code d’accès si vous avez choisi de le mémoriser.

## Quelqu’un qui envoie quelque chose de nuisible

Le serveur ne peut pas lire le contenu des Lockers. Les fichiers qui peuvent exécuter du code sont en téléchargement seul, avec un avertissement. Tout le monde peut signaler un Locker sur la page de signalement d’abus de l’opérateur avec son code. Le code ne peut pas ouvrir le Locker.

## Hors du modèle

La protection ne couvre pas les logiciels malveillants, les navigateurs compromis, la conservation de données par le système ni les captures d’écran privilégiées. Les destinataires peuvent enregistrer ce que vous envoyez. Cela fait partie du partage.
