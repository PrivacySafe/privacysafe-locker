<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Extension WordPress
description: Gérez l’accès à Locker dans WordPress. Envoyez des e-mails de configuration, changez de niveau, mettez fin à un accès ou remplacez-le. Ni paiements ni accès aux fichiers.

L’extension WordPress de PrivacySafe Locker permet aux sites de donner à leurs membres un accès à Locker. Le site décide qui y a droit. L’extension configure l’accès et envoie l’e-mail d’invitation. Elle fonctionne sur tout site WordPress, sans extension de commerce. Les paiements restent séparés.

## Ce qu’il fait

- **Créer un accès :** Crée une invitation à usage unique et envoie un lien de configuration par e-mail (`#invite=…`). Ouvrir le lien ne fait que remplir l’invitation. Sélectionner **{{ui:agContinue}}** l’utilise. Locker ne reçoit que le hash de l’invitation et le niveau, ni nom, ni e-mail, ni identifiant WordPress. L’e-mail utilise la langue WordPress du membre.
- **Actions du support** sur le profil de chaque utilisateur (pour les utilisateurs ayant la capacité *manage_privacysafe_locker*) : renvoyer les e-mails de configuration, annuler les invitations inutilisées, changer de niveau, **mettre fin à l’accès** ou **remplacer l’accès** par une nouvelle invitation après avoir mis fin à l’ancien. Mettre fin à un accès est définitif et demande une confirmation.
- **L’état actuel** s’affiche quand le support ouvre un profil : invitation en attente, configuration en cours, actif, configuration requise ou vérification impossible. Si quelqu’un révoque son propre accès, l’état indique qu’il n’existe plus. WordPress ne reçoit pas la raison.

Accordez un accès dans le code du site avec `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. L’accès automatique pour les nouvelles inscriptions est désactivé par défaut. Il ne s’applique que si le site définit `PSL_LOCKER_AUTO_PROVISION_TIER`.

## Limites

- Le jeton de l’extension peut créer des invitations et vérifier, changer de niveau ou terminer les accès qu’il a créés. Il ne peut pas envoyer, ouvrir, lister ou supprimer des Lockers, voir les liens ou les clés, lister les accès ni voir les accès créés avec l’outil d’administration.
- Locker ne garde que des empreintes avec clé du jeton et des références. WordPress garde la référence actuelle de chaque utilisateur, lit le niveau depuis Locker sans le stocker et ne garde le secret de l’invitation que jusqu’à l’envoi de l’e-mail. Aucune des deux parties ne journalise les requêtes ni ne garde d’historique des accès passés.
- Les requêtes utilisent HTTPS avec validation des certificats et sans redirection. Une requête échouée ou sans réponse ne compte jamais comme un accès terminé. Une réponse tardive ne peut pas supprimer un accès plus récent.

## Mise en place

1. Sur le serveur Locker, lancez `privacysafe-locker-admin provision-token`. Placez la ligne affichée dans `server.conf` et redémarrez.
2. Dans `wp-config.php`, définissez `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` et `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Activez l’extension. Les administrateurs reçoivent la capacité. Accordez-la au personnel du support selon les besoins.

La désinstallation retire les associations et la capacité de l’extension. Les accès existants restent actifs jusqu’à ce qu’on y mette fin dans Locker.
