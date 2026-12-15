<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Glossar
description: Wichtige Begriffe in Locker.

| Begriff | Bedeutung |
|---|---|
| **Locker** | Etwas, das du geteilt hast (eine Datei, Notiz oder Kontaktkarte), verschlüsselt, mit Ablauf. |
| **Link** | Die Adresse eines Lockers. In einem Standardlink ist der Teil nach dem `#` sein Schlüssel; ein Nur-Passphrase-Link enthält keinen Schlüssel, und ein separat gesendeter Schlüssel reist für sich. |
| **Schlüssel** | Das Geheimnis, das einen Locker entschlüsselt. Wird nie an den Server gesendet. |
| **Passphrase** | Ein Geheimnis für einen Locker, dem Empfänger getrennt vom Link gegeben: zusammen mit dem Link nötig oder allein (nur Passphrase). Nicht deine Wiederherstellungsphrase. |
| **Kurzlink** | Eine kürzere Adresse, die zum selben Locker führt; der Schlüssel bleibt nach dem `#`. |
| **Einmal ansehen** | Ein Locker, der sich einmal öffnet und dann gelöscht wird. |
| **Zugang** | Die Erlaubnis, Locker auf einem Server zu erstellen, der das verlangt. Öffnet nie Dateien. |
| **Einladung** | Ein einmaliger Code oder Einrichtungslink, der den Zugang einrichtet; ungenutzt läuft er ab (standardmäßig nach 7 Tagen). |
| **Widerrufscode** | Ein Code, der einmal bei der Einrichtung angezeigt wird (`PSR-…`). Er kann deinen Zugang nur beenden, sofort und endgültig; er öffnet nichts. Ein Widerruf beendet die Abrechnung nicht. |
| **Zugangscode** | `PSF-XXXX-XXXX-XXXX`: benennt deinen Zugang, ist nicht geheim und öffnet allein nichts. |
| **Zugangswörter oder -Emojis** | Die vier Wörter oder Emojis, die du nach deinem Zugangscode aus einem Raster von 32 wählst, um deinen Zugang zu öffnen. |
| **Wiederherstellungsphrase** | Optional: 24 Wörter, einmal angezeigt, wenn du bei der Einrichtung eine erstellst. Damit stellst du deinen Zugang selbst wieder her, wenn du deinen Zugangscode oder deine Zugangswörter oder -Emojis verlierst. Locker speichert sie nie und zeigt sie nie wieder. Keine Passphrase für einen Locker. |
| **{{ui:tabRecovery}}** | Ein zufälliger Schlüssel aus 12 bis 24 Wörtern, vom Werkzeug Geheimnisse für deine eigenen Unterlagen erstellt, mit einer eingebauten Prüfung, die ein vertipptes Wort erkennt. Nicht deine Wiederherstellungsphrase. |
| **Plan** | Starter, Plus, Max oder Pro: wie viel du hochladen kannst. |
| **Nearby** | Lokale Übertragung direkt zwischen zwei Geräten, gekoppelt über QR-Codes (Beta). |
| **Kameracodes** | Lokale Übertragung per QR-Codes, ohne Netzwerk. |
| **Vergänglich** | Nichts wird länger als nötig behalten: Locker laufen ab. |
| **Zero-Knowledge** | Der Server kann nicht lesen, was du teilst. |
