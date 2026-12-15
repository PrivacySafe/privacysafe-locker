<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Questions fréquentes
menu: FAQ
description: Réponses rapides sur l’accès, les liens, les phrases secrètes, les limites, les téléphones, Tor et la confidentialité.

## Utiliser Locker

### Faut-il un compte ?

Non. Tout le monde peut ouvrir un Locker sans compte. Sur les serveurs qui exigent un accès pour créer des Lockers, utilisez un code d’accès et quatre Mots ou Emojis d’accès. Vous pouvez aussi configurer une phrase de récupération facultative. Ni e-mail ni mot de passe. Voir [Accès](access.html).

### Comment obtenir un accès ?

Sélectionnez **{{ui:agSeePlans}}** et choisissez un forfait, ou demandez à l’opérateur de votre Locker. Vous recevrez un e-mail de configuration. Ouvrez le lien et sélectionnez **{{ui:agContinue}}**, ou choisissez **{{ui:agHaveInvite}}** et collez votre invitation. Voir [Bien démarrer](get-started.html#get-access).

### Puis-je changer d’offre ?

Oui. Donnez au support votre **{{ui:refLabel}}**, qui se trouve dans **{{ui:settings}}**. Le code seul n’ouvre rien, vous pouvez donc le communiquer au support sans risque. Voir [Forfaits](plans.html).

### Puis-je mettre fin à mon accès moi-même ?

Oui, à tout moment. Utilisez le code de révocation reçu lors de la configuration. Choisissez **{{ui:rvLink}}** sur l’écran d’accès. La révocation est immédiate et définitive. Les fichiers partagés ne sont pas concernés. Révoquer l’accès n’annule pas la facturation. Pour cela, contactez le support. Voir [Accès](access.html).

### Qui peut ouvrir un Locker que j’envoie ?

Toute personne qui a le lien complet. Une phrase secrète ou une clé séparée ajoute un autre secret. Pensez à **{{ui:loViewOnce}}**. Voir [Partage](sharing.html).

### Combien de temps dure un Locker ?

Jusqu’à son expiration ou sa limite d’ouvertures. Vous fixez les deux quand vous sélectionnez **{{ui:lockIt}}**. Locker supprime ensuite les données chiffrées.

### Puis-je supprimer un Locker plus tôt ?

Oui. Sur l’appareil qui l’a créé, sélectionnez **{{ui:deleteNow}}** dans **{{ui:more}}**.

### Quelle taille peut avoir un fichier ?

100 Mo par défaut. Votre limite s’affiche sur l’écran d’accueil. Voir [Forfaits](plans.html).

### Est-il sûr d’envoyer le lien dans une messagerie ?

Les aperçus de liens ne consomment pas d’ouverture. Le fichier chiffré n’est téléchargé que lorsque quelqu’un sélectionne **{{ui:openBtn}}**. Quiconque lit la conversation voit tout de même le lien. Pour les fichiers sensibles, ajoutez une phrase secrète et envoyez-la séparément.

### Et si je perds le lien ou oublie la phrase secrète ?

Le serveur ne reçoit jamais les clés ni les phrases secrètes des liens : personne ne peut donc les récupérer pour vous. Créez un nouveau Locker.

### Est-ce que ça marche sur mon téléphone ?

Oui. Utilisez n’importe quel navigateur mobile récent sans rien installer. Pour scanner les codes caméra, il faut un navigateur doté d’un lecteur QR, comme Chrome sur Android.

### Puis-je l’utiliser dans une autre langue, ou en clair ou sombre ?

Oui. Choisissez parmi 17 langues avec le globe dans l’en-tête. Locker suit par défaut le thème de votre appareil. Choisissez Clair ou Sombre dans **{{ui:thAppearance}}** sous **{{ui:settings}}**. Voir [Langues et accessibilité](languages-accessibility.html).

## Confidentialité et sécurité

### PrivacySafe ou le serveur peuvent-ils lire mes fichiers ?

Non. Locker chiffre les fichiers sur votre appareil. Dans un lien standard, la clé suit `#`, et les navigateurs n’envoient pas cette partie au serveur. Voir [Comment fonctionne le chiffrement](encryption.html).

### Que sait le serveur de moi ?

Le moins possible. L’application ne conserve ni noms, ni e-mails, ni comptes, ni adresses IP. Elle stocke des Lockers chiffrés, des tailles arrondies et des heures d’expiration. Voir [Confidentialité](privacy.html).

### Quelqu’un pourrait-il deviner le lien d’un Locker ?

Un lien standard contient un secret aléatoire de 256 bits, ce qui rend la devinette irréaliste. Les liens avec phrase secrète seule sont aussi solides que leur phrase secrète.

### Locker est-il à l’abri des futurs ordinateurs quantiques ?

Les fichiers stockés utilisent un chiffrement symétrique (AES-256). Leurs clés n’utilisent jamais d’échange de clés publiques. C’est conçu pour résister aux attaques quantiques. Une phrase secrète faible reste faible.

### Locker fonctionne-t-il avec Tor ?

Oui, y compris les adresses onion. Tor Browser bloque Nearby ; les codes caméra et les Lockers ordinaires fonctionnent.

### Mon accès ouvre-t-il mes fichiers ?

Non. Votre code d’accès et vos Mots ou Emojis d’accès vous permettent de créer des Lockers. Pour en ouvrir un, il faut son lien et son éventuelle phrase secrète.

### Que faire si quelqu’un connaît mes Mots ou Emojis d’accès ?

Utilisez votre phrase de récupération pour en choisir d’autres, mettez fin à votre accès avec votre code de révocation, ou contactez le support avec votre code d’accès. Rien de tout cela n’ouvre un Locker. Pour votre confidentialité, accès et facturation sont gérés séparément. Révoquer l’accès n’arrête pas la facturation. Contactez le support pour arrêter la facturation ou demander un nouvel accès.

## Héberger Locker

### Locker est-il un logiciel libre ?

Oui. PrivacySafe Locker est un logiciel 100 % libre et open source (FLOSS), sous licence GNU AGPL version 3 ou ultérieure. Voir [Licence](license.html).

### Puis-je héberger mon propre Locker ?

Oui. Voir [Auto-hébergement](self-hosting.html) et [Administration](administration.html).

### Où signaler un problème ?

Les bogues sur [psafe.ly/bugs](https://psafe.ly/bugs) ; les problèmes de sécurité en privé à security@privacysafe.net. N’incluez jamais le lien, la clé ou la phrase secrète d’un Locker.
