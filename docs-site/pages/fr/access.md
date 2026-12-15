<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Votre code d’accès
menu: Accès
description: Configurez, récupérez ou mettez fin à votre accès Locker. Tout sur les invitations, les Mots ou Emojis d’accès, les phrases de récupération et le support.

Vous n’avez jamais besoin d’un code d’accès pour ouvrir un Locker. Certains serveurs en exigent un pour **créer** des Lockers. Ni compte, ni e-mail, ni mot de passe.

Collez les codes tels quels. Les majuscules, les espaces et les tirets n’ont pas d’importance.

Nouveau sur Locker ? **{{ui:agSeePlans}}** présente les forfaits disponibles. Achetez un forfait ou obtenez un accès par votre organisation. Vous recevrez un e-mail avec un lien de configuration à usage unique.

## Configurer l’accès avec une invitation

1. Ouvrez votre lien de configuration et sélectionnez **{{ui:agContinue}}**. Ouvrir le lien seul ne change rien. Ou choisissez **{{ui:agHaveInvite}}** et collez votre invitation.
2. Choisissez **{{ui:agWords}}** ou **{{ui:agEmojis}}**. Ajoutez une deuxième vérification pour plus de protection.
3. Enregistrez votre **code d’accès** (`PSF-XXXX-XXXX-XXXX`), vos quatre Mots ou Emojis d’accès et votre **code de révocation** (`PSR-…`). Vous ne les verrez qu’une fois.
4. Sélectionnez **{{ui:agSaved}}** pour activer votre accès.

Les invitations fonctionnent une fois et expirent après un délai fixé (7 jours par défaut). Votre accès n’a pas de date d’expiration. Il dure jusqu’à ce que vous ou le support y mettiez fin. Si la configuration s’interrompt avant la fin, demandez une nouvelle invitation. L’ancienne ne peut pas resservir.

## Votre phrase de récupération

Locker propose ensuite une phrase de récupération de 24 mots, générée sur votre appareil. Elle est facultative (**{{ui:rcSkip}}**) et disponible uniquement pendant la configuration. Utilisez-la si vous perdez votre code d’accès ou vos Mots ou Emojis d’accès.

- Affichée **une seule fois**. Locker ne conserve jamais les mots. Même le support ne peut pas les voir.
- Notez les mots dans l’ordre et gardez-les privés. Quiconque les possède peut prendre le contrôle de votre accès.
- Locker vous demande quatre mots pour vérifier votre copie.

La phrase contient 256 bits aléatoires, ce qui rend la deviner irréaliste, même pour des ordinateurs quantiques. Locker ne garde qu’une empreinte à sens unique.

## Récupérer votre accès

Sur l’écran d’accès, choisissez **{{ui:rcUse}}** et saisissez vos 24 mots. Locker vérifie les fautes de frappe sur votre appareil. Choisissez de nouveaux Mots ou Emojis d’accès. Votre code d’accès et votre forfait restent les mêmes, et les sessions sur vos autres appareils se ferment.

Pour votre confidentialité, accès et facturation sont gérés séparément. Révoquer l’accès n’arrête pas la facturation. Contactez le support pour arrêter la facturation ou demander un nouvel accès.

## Ouvrir votre accès sur n’importe quel appareil

Saisissez votre code d’accès. Sélectionnez ensuite vos quatre Mots ou Emojis d’accès dans chaque grille de 32. **{{ui:agRemember}}** (désactivé par défaut) enregistre uniquement votre code d’accès.

Locker ne révèle pas quelle partie est fausse. Après cinq échecs, l’accès est mis en pause pendant 15 minutes. D’autres tentatives peuvent entraîner des pauses plus longues.

## Mettre fin à votre accès vous-même

Sur l’écran d’accès, choisissez **{{ui:rvLink}}**. Saisissez votre code de révocation et confirmez. Votre accès prend fin immédiatement et définitivement. Les fichiers partagés ne sont pas concernés. Ce code peut seulement mettre fin à l’accès, jamais l’ouvrir. Gardez-le à part de vos Mots ou Emojis d’accès.

L’accès et la facturation sont séparés pour protéger votre vie privée. Locker ne prévient ni le support ni la facturation. **La révocation n’annule pas la facturation**. Écrivez ensuite au support pour demander un accès de remplacement ou annuler la facturation.

## Si quelqu’un connaît vos Mots ou Emojis d’accès

Utilisez votre phrase de récupération pour choisir de nouveaux Mots ou Emojis d’accès. Les sessions sur vos autres appareils se ferment alors. Vous pouvez aussi révoquer l’accès ou contacter le support (**{{ui:stSupport}}** dans **{{ui:settings}}** ; support@ivycyber.com pour Ivy Cyber). Votre code d’accès seul n’ouvre rien, vous pouvez donc le communiquer au support.

Le support gère aussi les forfaits, renouvellements, résiliations et remboursements en dehors de l’application. L’accès dure jusqu’à ce que vous ou le support y mettiez fin.

## Quelle est sa solidité ?

Choisir 4 éléments parmi 32 donne environ 15 bits de robustesse par vérification, ce qui est faible à lui seul. Les pauses et les limites ralentissent les tentatives en ligne. Quelqu’un pourrait aussi déclencher des pauses pour bloquer temporairement votre accès. Ajoutez une deuxième vérification pour un usage sensible.

## L’accès n’est pas l’accès aux fichiers

Votre code d’accès vous permet de créer des Lockers. Il n’ouvre jamais de fichiers, même les vôtres. Seuls le lien du Locker et son éventuelle phrase secrète le peuvent. Voir [Sécurité](security.html).
