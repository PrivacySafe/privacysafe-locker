<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Transfert local
description: Envoyez directement à un appareil à proximité, ou utilisez des codes caméra sans réseau.

Envoyez directement à un appareil à côté de vous. Rien ne passe par le serveur Locker. Le transfert local envoie le fichier original, y compris les détails cachés des photos. Créez un Locker pour retirer d’abord les métadonnées prises en charge.

## Nearby

Nearby (bêta) est activé par défaut partout où le serveur le propose. Désactivez-le dans Transfert local si vous préférez. Il faut un navigateur doté d’un lecteur QR et les deux appareils sur le même réseau local.

1. Expéditeur : choisissez **{{ui:ltSend}}** et sélectionnez jusqu’à 16 fichiers (500 Mo au total). Créez les codes d’appairage et montrez-les uniquement au destinataire.
2. Destinataire : choisissez **{{ui:ltReceive}}**. Scannez tous les codes d’appairage et montrez les codes de réponse à l’expéditeur.
3. Expéditeur : scannez les réponses. Comparez ensemble les huit emojis, en personne. Confirmez sur les deux appareils seulement s’ils correspondent.
4. Acceptez ou refusez chaque fichier. Enregistrez les fichiers acceptés avec **{{ui:ltSave}}** ou dans un dossier choisi.

Aucun serveur de relais, de signalisation, STUN ou TURN n’intervient. Gardez les codes d’appairage privés. Ne les partagez pas et ne les enregistrez pas. Les appareils et les réseaux peuvent voir les détails de connexion, qu’un VPN ne couvre pas forcément. Nearby n’est pas disponible via les adresses onion. Locker ne garde aucun historique des transferts. Sans dossier choisi, il garde jusqu’à 32 Mo par session en mémoire. Il n’enregistre les fichiers qu’après leur vérification.

## Codes caméra

Aucun réseau nécessaire. Un écran affiche des codes QR et l’autre appareil les scanne. Locker doit être ouvert sur les deux appareils.

1. Expéditeur : choisissez **{{ui:ltSend}}**, sélectionnez un fichier (jusqu’à 1 Mo) ou tapez du texte, puis sélectionnez **{{ui:ltStart}}**.
2. Partagez les **quatre mots** en privé. Ils ne figurent jamais dans les codes.
3. Destinataire : scannez tous les codes, saisissez les mots et enregistrez.

Chaque code est chiffré. Un enregistrement ne s’ouvre qu’avec les mots secrets. Quatre mots donnent environ 44 bits de robustesse : deviner hors ligne coûte cher, mais reste possible. Pour une protection plus forte, utilisez la sécurité renforcée et partagez séparément son code QR de clé aléatoire. Quiconque enregistre les deux peut ouvrir le fichier. Pour scanner les codes, il faut un navigateur doté d’un lecteur QR, comme Chrome sur Android.
