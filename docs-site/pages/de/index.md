<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: Überblick
description: Teile Dateien, Notizen und Kontaktkarten mit Verschlüsselung, die direkt auf deinem Gerät passiert.

Teile Dateien, Notizen und Kontaktkarten mit PrivacySafe Locker. Alles wird **auf deinem Gerät verschlüsselt**, bevor es dein Gerät verlässt. Teile einen vollständigen Link oder verlange zusätzlich einen separaten Schlüssel, eine Passphrase oder beides. Der Server kann die verschlüsselten Daten nicht lesen und löscht sie, wenn der Locker abläuft.

Locker ist zum **vorübergehenden Teilen da, nicht zum Speichern**. Behalte eine eigene Kopie von allem, was du aufbewahren willst.

## Hier anfangen

| Ich möchte | Lesen |
|---|---|
| Verstehen, wie Locker funktioniert und was es verspricht | [Wie Locker funktioniert](how-it-works.html), [Unsere Versprechen](promises.html) |
| Den Überblick zu Datenschutz und Sicherheit samt FAQ sehen | [Datenschutz und Sicherheit](privacy-and-security.html) |
| Genau prüfen, wie es verschlüsselt | [Wie die Verschlüsselung funktioniert](encryption.html) und [Das Bedrohungsmodell](threat-model.html) |
| Eine Datei, Notiz oder ein Foto senden | [Erste Schritte](get-started.html) |
| Eine Passphrase hinzufügen, nur eine Öffnung erlauben oder den Schlüssel separat senden | [Einen Locker teilen](sharing.html) |
| Etwas an ein Telefon oder einen Laptop neben mir senden | [Lokale Übertragung](local-transfer.html) |
| Meinen Zugang einrichten, wiederherstellen oder beenden | [Zugang](access.html) |
| Wissen, was der Dienst sehen kann und was nicht | [Datenschutz](privacy.html) und [Sicherheit](security.html) |
| Meinen eigenen Locker betreiben | [Selbst hosten](self-hosting.html) |

## Was Locker anders macht

- **Auf deinem Gerät verschlüsselt.** Locker nutzt AES-256-GCM in deinem Browser. In einem Standard-Link folgt der Schlüssel auf `#`, und diesen Teil senden Browser nicht an den Server. Andere Arten des Teilens halten das Geheimnis getrennt.
- **Keine Anmeldung.** Um einen Locker zu öffnen, brauchst du nie ein Konto. Wo das Erstellen von Lockern einen Zugang verlangt, nutzt du eine einmalige Einladung und vier Zugangswörter oder -Emojis. Keine E-Mail, kein Passwort.
- **Flüchtig.** Jeder Locker läuft ab. Wähle, wann, oder lass ihn nur einmal öffnen.
- **Einfach auf dem Handy.** Locker ist für Touchscreens, Tastaturen und Screenreader gemacht. Wähle aus 17 Sprachen.
- **Freie Software.** Locker ist zu 100 % Freie/Libre und Open-Source-Software (FLOSS), lizenziert unter der GNU AGPL v3 oder später. Jeder kann den Code einsehen, ausführen und prüfen.

## Zugang ist kein Dateizugriff

Mit deinem Zugang **erstellst** du Locker. Er öffnet nie Dateien. Jeder Locker öffnet sich mit seinem eigenen Link und einem separaten Schlüssel oder einer Passphrase, falls du das verlangst. Siehe [Sicherheit](security.html#access-is-not-file-access).
