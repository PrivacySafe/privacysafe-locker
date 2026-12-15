<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Nos promesses de sécurité et de confidentialité
menu: Nos promesses
description: Nos promesses de sécurité et de confidentialité, comment nous les testons et où s’arrête la protection.

Chaque promesse explique comment nous la tenons et la testons. Vous pouvez examiner vous-même le code source public.

## Ce que nous promettons

### 1. Nous ne pouvons pas lire ce que vous partagez

Locker chiffre le contenu sur votre appareil avant l’envoi. **Tenue par :** La clé reste après `#` dans le lien, ou dans une clé séparée ou une phrase secrète. Elle n’atteint jamais le serveur. **Testée par :** Nous chiffrons avec le vrai code du site et de l’extension et vérifions que la copie du serveur ne contient rien de l’original.

### 2. Votre accès n’ouvre jamais de fichiers

Les invitations, codes d’accès, Mots ou Emojis d’accès et forfaits permettent seulement de créer des Lockers. **Tenue par :** Chaque Locker a une clé neuve, sans lien avec votre code d’accès. **Testée par :** Nous essayons un jeton de provisionnement volé, des Mots d’accès, une invitation, un code de révocation, l’adresse publique d’un Locker et la clé d’un autre Locker. Aucun n’ouvre le Locker.

### 3. Pas de compte classique ni de profil personnel

Pas de compte classique : ni nom, ni e-mail, ni téléphone, ni identifiant, ni mot de passe. Votre accès est un enregistrement opaque de votre quota. **Tenue par :** Des invitations à usage unique et des Mots ou Emojis d’accès. La facturation reste hors de Locker. **Testée par :** Nous examinons les données d’accès à la recherche d’informations identifiantes.

### 4. Envois anonymes, aucun lien conservé entre accès et fichiers

**Tenue par :** Là où créer des Lockers demande un accès, deux services séparés font le travail. Le service d’autorisation vérifie votre accès et signe un jeton d’envoi aveuglé ; il ne voit jamais le jeton, vos fichiers ni vos Lockers. Le service de stockage accepte ce jeton anonyme et ne reçoit jamais votre code d’accès : il ne peut pas savoir de quel accès vient un envoi. Le quota compte l’usage, pas les Lockers que vous créez. **Testée par :** Nous vérifions que les envois ne portent que le jeton et, après les envois, nous cherchons chaque identifiant de Locker dans les enregistrements d’accès. Aucun n’y figure.

### 5. Nous gardons le moins possible, le moins longtemps possible

Locker supprime immédiatement les Lockers expirés et les accès terminés. Les sauvegardes de l’opérateur sont hors de l’application. Il ne conserve volontairement ni adresses IP, ni détails du navigateur, ni historiques de consultation, ni journaux d’administration. Les limites de débit utilisent des identifiants temporaires en mémoire. Des horodatages du système de fichiers peuvent subsister, et les journaux de l’hébergeur et du proxy doivent être vérifiés à part. **Testée par :** Nous examinons toute la sortie du serveur pendant les envois, les téléchargements et les échecs, à la recherche d’adresses, d’identifiants et de chaînes de navigateur.

### 6. Aucun pistage ni analyse par des tiers

Ni statistiques, ni traceurs, ni scripts, polices ou images externes. Aucun référent envoyé. **Testée par :** Nous chargeons chaque écran et vérifions l’absence de requêtes externes, de cookies et de stockage résiduel.

### 7. Locker limite ce qui reste dans le navigateur

Locker ne stocke ni clés de fichier, ni phrases secrètes, ni contenus. L’extension garde brièvement les liens de partage terminés dans le stockage de session. Votre appareil garde une clé de suppression (qui ne peut pas ouvrir le Locker) et vos réglages. Les navigateurs et les systèmes d’exploitation peuvent conserver leurs propres données. **Testée par :** Nous cherchons la clé, la phrase secrète et le contenu dans chaque stockage du navigateur, sur les deux appareils.

### 8. Les secrets sont d’abord masqués pour votre entourage

Les clés, codes QR et phrases secrètes sont masqués au départ. Locker les masque de nouveau quand vous changez d’app.

### 9. C’est un logiciel libre que vous pouvez vérifier

Locker est un logiciel 100 % libre et open source (FLOSS), tests compris. Il est sous licence GNU AGPL v3 ou ultérieure. Chacun peut le lire, l’exécuter et le vérifier.

### 10. Nearby n’a pas besoin de service de signalisation

Nearby (bêta) utilise des codes caméra pour appairer les appareils, puis envoie les fichiers directement. Il n’a besoin d’aucun serveur de signalisation, STUN ou TURN. Les appareils et les réseaux peuvent tout de même voir les détails de connexion. Nearby n’est pas un transport Tor ou I2P.

## Ce qu’aucun service ne peut promettre

- **Le code qu’on vous envoie.** Un serveur contrôle le JavaScript qu’il fournit et pourrait le modifier. L’[extension de navigateur](extension.html) exécute du code installé. Le code source public montre ce que le serveur devrait fournir.
- **Tailles et heures.** Le serveur voit les tailles chiffrées, les expirations et l’heure des requêtes. La taille peut donner une idée de la longueur du contenu.
- **Vos appareils.** Les logiciels malveillants ou les navigateurs compromis voient ce que vous voyez.
- **Les registres hors de Locker.** Votre réseau, votre hébergeur et le site où vous avez acheté peuvent tenir leurs propres registres.
- **L’anonymat sur le réseau.** Les jetons d’envoi anonymes cachent de quel accès vient un envoi, pas d’où vous vous connectez. Quelqu’un qui observe le service ou votre réseau peut rapprocher des requêtes par l’heure. Utilisez Tor pour cacher votre adresse.

Voir [Le modèle de menace](threat-model.html).
