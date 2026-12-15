<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Glossaire
description: Les termes clés de Locker.

| Terme | Signification |
|---|---|
| **Locker** | Quelque chose que vous avez partagé (un fichier, une note ou une fiche contact), chiffré, avec une expiration. |
| **Lien** | L’adresse d’un Locker. Dans un lien standard, la partie après le `#` est sa clé ; un lien à phrase secrète seule ne contient pas de clé, et une clé envoyée à part voyage seule. |
| **Clé** | Le secret qui déchiffre un Locker. Jamais envoyé au serveur. |
| **Phrase secrète** | Un secret pour un seul Locker, donné au destinataire séparément du lien : nécessaire avec le lien, ou seul (phrase secrète seule). Ce n’est pas votre phrase de récupération. |
| **Lien court** | Une adresse plus courte qui mène au même Locker ; la clé reste après le `#`. |
| **Voir une fois** | Un Locker qui s’ouvre une fois puis est supprimé. |
| **Accès** | L’autorisation de créer des Lockers sur un serveur qui l’exige. N’ouvre jamais de fichiers. |
| **Invitation** | Un code à usage unique ou un lien de configuration qui met en place l’accès ; inutilisée, elle expire (7 jours par défaut). |
| **Code de révocation** | Un code affiché une fois lors de la configuration (`PSR-…`). Il ne peut que mettre fin à votre accès, aussitôt et définitivement ; il n’ouvre rien. Révoquer n’arrête pas la facturation. |
| **Code d’accès** | `PSF-XXXX-XXXX-XXXX` : désigne votre accès, n’est pas secret, n’ouvre rien à lui seul. |
| **Mots ou Emojis d’accès** | Les quatre mots ou emojis que vous choisissez dans une grille de 32, après votre code d’accès, pour ouvrir votre accès. |
| **Phrase de récupération** | Facultative : 24 mots affichés une fois si vous choisissez d’en créer une lors de la configuration. Elle vous permet de récupérer votre accès vous-même si vous perdez votre code d’accès ou vos Mots ou Emojis d’accès. Jamais conservée par Locker ; jamais réaffichée. Ce n’est la phrase secrète d’aucun Locker. |
| **{{ui:tabRecovery}}** | Une clé aléatoire écrite en 12 à 24 mots, créée par l’outil Secrets pour vos propres archives, avec une vérification intégrée qui repère un mot mal saisi. Ce n’est pas votre phrase de récupération. |
| **Offre** | Starter, Plus, Max ou Pro : combien vous pouvez envoyer. |
| **Nearby** | Transfert local direct entre deux appareils, appairés par codes QR (bêta). |
| **Codes caméra** | Transfert local par codes QR, sans réseau. |
| **Éphémère** | Rien n’est gardé plus longtemps que nécessaire : les Lockers expirent. |
| **Connaissance nulle** | Le serveur ne peut pas lire ce que vous partagez. |
