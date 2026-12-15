<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Unsere Versprechen zu Sicherheit und Privatsphäre
menu: Unsere Versprechen
description: Unsere Versprechen zu Sicherheit und Privatsphäre, wie wir sie testen und wo der Schutz endet.

Zu jedem Versprechen steht, wie wir es halten und testen. Du kannst den öffentlichen Quellcode selbst prüfen.

## Was wir versprechen

### 1. Wir können nicht lesen, was du teilst

Locker verschlüsselt Inhalte auf deinem Gerät vor dem Upload. **Gehalten durch:** Der Schlüssel bleibt nach `#` im Link oder in einem separaten Schlüssel oder einer Passphrase. Er erreicht den Server nie. **Getestet durch:** Wir verschlüsseln mit dem echten Code von Website und Erweiterung und prüfen, dass die Kopie auf dem Server nichts vom Original enthält.

### 2. Dein Zugang öffnet nie Dateien

Einladungen, Zugangscodes, Zugangswörter oder -Emojis und Pläne erlauben nur das Erstellen von Lockern. **Gehalten durch:** Jeder Locker hat einen frischen Schlüssel, der nichts mit deinem Zugangscode zu tun hat. **Getestet durch:** Wir probieren ein gestohlenes Provisioning-Token, Zugangswörter, eine Einladung, einen Widerrufscode, eine öffentliche Locker-Adresse und den Schlüssel eines anderen Lockers. Nichts davon öffnet den Locker.

### 3. Keine herkömmlichen Konten und keine persönlichen Profile

Kein herkömmliches Konto: kein Name, keine E-Mail, keine Telefonnummer, kein Benutzername, kein Passwort. Dein Zugang ist ein undurchsichtiger Eintrag für dein Kontingent. **Gehalten durch:** Einmalige Einladungen und Zugangswörter oder -Emojis. Die Abrechnung bleibt außerhalb von Locker. **Getestet durch:** Wir prüfen Zugangseinträge auf identifizierende Informationen.

### 4. Anonyme Uploads, keine gespeicherte Verbindung zwischen Zugang und Dateien

**Gehalten durch:** Wo das Erstellen von Lockern einen Zugang erfordert, erledigen zwei getrennte Dienste die Arbeit. Der Autorisierungsdienst prüft deinen Zugang und signiert ein geblendetes Upload-Token; er sieht nie das Token, deine Dateien oder deine Locker. Der Speicherdienst nimmt dieses anonyme Token an und erhält nie deinen Zugangscode, also kann er nicht erkennen, von welchem Zugang ein Upload kommt. Das Kontingent zählt die Nutzung, nicht welche Locker du erstellst. **Getestet durch:** Wir prüfen, dass Uploads nur das Token enthalten, und durchsuchen Zugangseinträge nach Uploads nach jeder Locker-Kennung. Keine ist dort gespeichert.

### 5. Wir behalten so wenig wie möglich, so kurz wie möglich

Locker löscht abgelaufene Locker und beendete Zugänge sofort. Backups des Betreibers liegen außerhalb der App. Es speichert bewusst keine IP-Adressen, Browserdetails, Ansichtsverläufe oder Verwaltungsprotokolle. Ratenbegrenzungen nutzen vorübergehende Kennungen im Speicher. Zeitstempel des Dateisystems können bleiben, und Hosting- und Proxy-Protokolle müssen getrennt geprüft werden. **Getestet durch:** Wir prüfen alle Serverausgaben bei Uploads, Downloads und Fehlern auf Adressen, Kennungen und Browserkennungen.

### 6. Kein Tracking und keine Analyse durch Dritte

Keine Analyse, keine Tracker, keine fremden Skripte, Schriften oder Bilder. Es werden keine Referrer gesendet. **Getestet durch:** Wir laden jeden Bildschirm und prüfen auf Anfragen nach außen, Cookies und übrig gebliebenen Speicher.

### 7. Locker hält im Browser so wenig wie möglich fest

Locker speichert keine Dateischlüssel, Passphrasen oder Inhalte. Die Erweiterung hält fertige Links zum Teilen kurz im Sitzungsspeicher. Dein Gerät behält einen Schlüssel nur zum Löschen (der den Locker nicht öffnen kann) und deine Einstellungen. Browser und Betriebssysteme können eigene Daten behalten. **Getestet durch:** Wir durchsuchen jeden Browserspeicher auf beiden Geräten nach Schlüssel, Passphrase und Inhalten.

### 8. Geheimnisse sind vor Menschen in der Nähe zunächst verborgen

Schlüssel, QR-Codes und Passphrasen sind anfangs verborgen. Locker verbirgt sie wieder, wenn du die App wechselst.

### 9. Es ist freie Software, die du prüfen kannst

Locker ist zu 100 % Freie/Libre und Open-Source-Software (FLOSS), einschließlich seiner Tests. Es steht unter der GNU AGPL v3 oder später. Jeder kann es lesen, ausführen und prüfen.

### 10. Nearby braucht keinen Signalisierungsdienst

Nearby (Beta) koppelt Geräte über Kameracodes und sendet Dateien dann direkt. Es braucht keinen Signalisierungs-, STUN- oder TURN-Server. Geräte und Netzwerke können trotzdem Verbindungsdetails sehen. Nearby ist kein Tor- oder I2P-Transport.

## Was kein Dienst versprechen kann

- **Der Code, den du bekommst.** Ein Server bestimmt das JavaScript, das er ausliefert, und könnte es ändern. Die [Browsererweiterung](extension.html) führt installierten Code aus. Der öffentliche Quellcode zeigt, was der Server ausliefern sollte.
- **Größen und Zeiten.** Der Server sieht verschlüsselte Größen, Ablauf- und Anfragezeiten. Die Größe kann Hinweise auf die Länge des Inhalts geben.
- **Deine Geräte.** Schadsoftware oder kompromittierte Browser sehen, was du siehst.
- **Aufzeichnungen außerhalb von Locker.** Dein Netzwerk, dein Host und die Website, bei der du gekauft hast, können eigene Aufzeichnungen führen.
- **Anonymität im Netz.** Anonyme Upload-Tokens verbergen, von welchem Zugang ein Upload kommt, nicht, von wo aus du dich verbindest. Wer den Dienst oder dein Netz beobachtet, kann Anfragen über die Uhrzeit zuordnen. Nutze Tor, um deine Adresse zu verbergen.

Siehe [Das Bedrohungsmodell](threat-model.html).
