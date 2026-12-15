<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Extension de navigateur
description: Envoyez et ouvrez des Lockers depuis la barre de votre navigateur, avec le code installé propre à l’extension.

L’extension est facultative. Vous pouvez tout faire sur le site de Locker. L’extension a un avantage : elle exécute son propre code installé. Des changements sur le site ne peuvent pas modifier sa façon de chiffrer. Vous devez tout de même faire confiance à son code et aux mises à jour de la boutique de votre navigateur.

## Se connecter

1. Cliquez sur l’icône PrivacySafe Locker dans votre barre d’outils.
2. Saisissez l’adresse de votre Locker (HTTPS ou .onion Tor) et sélectionnez **{{ui:exConnect}}**. Votre navigateur demande l’autorisation pour ce serveur uniquement.
3. Si le serveur exige un accès, saisissez votre code d’accès et vos Mots ou Emojis d’accès. Configurez d’abord les nouvelles invitations sur le site.

## Envoyer et ouvrir

L’extension envoie les fichiers originaux sans retirer les détails cachés des photos. Pour que Locker essaie de les retirer, envoyez les photos depuis le site.

Passez d’une tâche à l’autre avec les boutons du haut :

- **{{ui:exCreate}} :** Écrivez une note ou choisissez un fichier, puis sélectionnez **{{ui:exEncryptUpload}}**. L’expiration et la limite d’ouvertures figurent à côté de **{{ui:change}}**, où vous pouvez les modifier. Copiez le lien complet.
- **{{ui:exOpenTitle}} :** Collez un lien complet et choisissez **{{ui:exDecrypt}}**. Sélectionnez ensuite **Enregistrer** ou **{{ui:exDiscard}}**.

Fermez la fenêtre pendant un transfert et rouvrez-la pour voir la progression.

Les cartes de contact ne fonctionnent que sur le site. L’extension ne peut pas en créer, et une carte de contact qu’elle ouvre est enregistrée comme fichier de données au lieu d’être affichée, sans ses liens, ses moyens de paiement ni ses avertissements de paiement. Ouvrez les liens de cartes de contact sur le site.

## Envoyer depuis n’importe quelle page

Faites un clic droit sur un texte sélectionné, un lien ou une page et choisissez **{{ui:exMenuSend}}**. Locker place le texte ou l’adresse du lien dans le champ de note. Vérifiez-le, puis chiffrez et partagez. L’extension reçoit uniquement ce sur quoi vous avez fait un clic droit, et seulement quand vous choisissez cette action. Elle garde cette information dans le stockage de session géré par le navigateur jusqu’à ce que Locker l’ouvre ou que cinq minutes passent. L’extension ne peut pas lire d’autres pages de sa propre initiative.

## Confidentialité

L’extension demande du stockage, une page d’arrière-plan, son menu contextuel, des alarmes locales d’expiration et une autorisation pour chaque serveur auquel vous vous connectez. Elle n’a pas de scripts de contenu et ne voit pas vos autres onglets. Elle n’envoie des données qu’au Locker que vous avez choisi. Le navigateur garde votre session d’envoi dans le stockage de session. Le dernier lien de partage expire après cinq minutes. Locker l’efface aussi quand vous lancez un autre envoi, vous déconnectez ou fermez le navigateur.

Utilisez l’extension dans les mêmes 17 langues que le site.
