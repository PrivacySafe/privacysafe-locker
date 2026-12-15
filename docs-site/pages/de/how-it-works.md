<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: So funktioniert Locker
description: Wie Locker deine Inhalte verschlüsselt, zustellt und löscht und was jeder Teil des Dienstes sehen kann.

| Teil | Wo | Tut | Sieht nie |
|---|---|---|---|
| **Dein Browser** (oder die Erweiterung) | Dein Gerät | Erzeugt den Schlüssel, verschlüsselt, entschlüsselt, entfernt Fotodetails | Nichts verlässt ihn unverschlüsselt |
| **Der Autorisierungsdienst** (wenn ein Zugang nötig ist) | Der Dienst | Prüft Zugangscodes und das Kontingent, signiert geblendete Upload-Tokens | Deine Locker, Schlüssel, Inhalte, die Tokens, die er signiert hat |
| **Der Speicherdienst** | Der Dienst | Nimmt Uploads mit einem anonymen Token an, speichert verschlüsselte Locker, zählt Öffnungen, löscht sie | Deinen Zugangscode, Schlüssel, Passphrasen, Dateinamen, Inhalte |
| **Der Marktdaten-Dienst** (optional) | Der Dienst | Holt für alle dieselben öffentlichen Preise nach festem Zeitplan | Nichts über dich oder deine Zahlungen |
| **Der Empfänger** | Sein Gerät | Öffnet den Link und entschlüsselt | Nichts, was du nicht gesendet hast |

## Das Leben eines Lockers

### 1. Du wählst, was du teilst

Wähle eine Datei, ein Foto, eine Notiz, eine Aufnahme oder eine Kontaktkarte. Locker entfernt zuerst auf deinem Gerät unterstützte versteckte Fotodetails, etwa den Standort. Klappt das nicht, fragt es, bevor es das Original sendet.

### 2. Dein Gerät erzeugt einen Schlüssel

Locker erzeugt für jeden Locker ein neues zufälliges **256-Bit-Geheimnis**. Es enthält nichts über dich oder deinen Zugangscode.

### 3. Dein Gerät verschlüsselt

Aus dem Geheimnis entstehen eine **öffentliche Kennung** (der Name des Lockers auf dem Server) und ein **Dateischlüssel**. Locker füllt die Datei auf, um ihre genaue Größe zu verbergen, und verschlüsselt sie mit AES-256-GCM, samt Namen und Typ. Siehe [So funktioniert die Verschlüsselung](encryption.html).

### 4. Nur verschlüsselte Daten werden hochgeladen

Locker lädt nur die Kennung, die verschlüsselten Daten und die Einstellungen für Ablauf, Öffnungen und Kurzlinks hoch. Der Server lehnt Uploads ab, die einen Schlüssel, eine Passphrase oder einen Dateinamen enthalten. Wo ein Zugang nötig ist, holt dein Gerät zuerst beim Autorisierungsdienst ein anonymes Upload-Token und lädt damit hoch statt mit deinem Zugangscode.

### 5. Du teilst den Link

In einem Standard-Link folgt der Schlüssel auf `#`. Browser senden diesen Teil nicht an den Server. Locker nur mit Passphrase oder mit separatem Schlüssel verlangen zusätzlich das andere Geheimnis.

### 6. Sie öffnen ihn

Der Browser des Empfängers lädt die verschlüsselten Daten herunter, prüft sie und entschlüsselt sie auf seinem Gerät.

### 7. Er wird gelöscht

Locker löscht die Daten bei Ablauf oder nach der letzten erlaubten Öffnung. Kein Papierkorb und kein Backup in der App.

## Was ein Serverbetreiber tun kann

Der Betreiber sieht verschlüsselte Locker, ihre gerundeten Größen und Ablaufzeiten und kann sie löschen. Er kann die Inhalte nicht lesen und keine gespeicherte Aufzeichnung finden, wer sie erstellt hat oder welcher Zugangscode benutzt wurde. Siehe [Unsere Versprechen](promises.html) und [Das Bedrohungsmodell](threat-model.html).
