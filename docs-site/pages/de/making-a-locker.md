<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Einen Locker erstellen, Schritt für Schritt
menu: Einen Locker erstellen
description: Startbildschirm, Abschließen-Schritt und Fertig-Bildschirm im Überblick.

Lerne jeden Bildschirm und seine Optionen kennen. Eine kurze Einführung findest du unter [Erste Schritte](get-started.html).

## Der Startbildschirm

| Kachel | Was sie tut |
|---|---|
| **{{ui:tileMemo}}** | Eine Notiz tippen oder einfügen oder eine Datei ablegen, dann **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | Jede Datei bis zur Größe in **{{ui:settings}}** |
| **{{ui:recStart}}** | **{{ui:capVideo}}** oder **{{ui:capVoice}}** (und **{{ui:capPhoto}}**, wo unterstützt) |
| **{{ui:tileContact}}** | Eine Kontaktkarte |
| **{{ui:tileSecret}}** | Passwörter, Passphrasen, Codes und Prüfsummen ([Werkzeuge](tools.html)) |
| **{{ui:ltTitle}}** | An ein Gerät neben dir senden ([Lokale Übertragung](local-transfer.html)) |

Du kannst auch eine Datei auf die Seite ziehen oder **{{ui:paste}}** wählen. Nutze **{{ui:formattedMemo}}** für Überschriften, Listen und eine Vorschau. Locker speichert keine Entwürfe. Dein Browser fragt nach, bevor du nicht gesendete Arbeit verlässt. Verlangt der Server einen Zugangscode, wirst du gebeten, deinen Zugang zu öffnen ([Zugang](access.html)).

## Sprachnotizen und Videos

Mit **{{ui:recStart}}** nimmst du eine Sprachnotiz oder ein Video im Browser auf. Wähle beim Aufnehmen eine Stimme. **{{ui:vcLower}}**, **{{ui:vcHigher}}** und **{{ui:vcRobot}}** verstellen deine Stimme. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** und **{{ui:vcCave}}** sind zum Spaß. Locker nimmt nur die veränderte Stimme auf. Lässt sich die Verstellung nicht starten, wird nichts aufgenommen. Verstellungen erschweren das Erkennen, machen es aber nicht unmöglich. Die Aufnahme stoppt, wenn du die App wechselst.

## Der Schritt zum Verschließen

Du siehst deinen gewählten Inhalt und eine kurze Zusammenfassung. Wähle **{{ui:change}}** für alle Optionen.

### Ablauf

Wähle einen Zeitraum oder **{{ui:loChoose}}** für ein genaues Datum mit Uhrzeit (mit **{{ui:loZone}}**). Es gilt das Maximum des Servers.

### Wie oft er geöffnet werden kann

Erlaube beliebig viele Öffnungen oder setze eine Grenze innerhalb des Server-Maximums. Ein nicht verfügbarer Locker ist vielleicht abgelaufen, hat seine Grenze erreicht oder wurde gelöscht. Er verrät nie, wer ihn geöffnet hat.

### Einmal ansehen

**{{ui:loViewOnce}}** öffnet sich einmal und löscht sich dann selbst. Du kannst auch 2, 3, 5 oder 10 Öffnungen wählen.

### Kurzlink

**{{ui:loShort}}** erstellt einen kürzeren Link. Der Schlüssel folgt weiterhin auf `#`. Siehe [Teilen](sharing.html#short-links).

### Verborgene Foto- und Dateidetails

**{{ui:loMetaPhoto}}** ist standardmäßig an. Es entfernt Standort- und Kameradetails aus unterstützten Fotos. Geht das nicht, fragt Locker, bevor es das Original sendet, weiterhin verschlüsselt. Prüfe auch das sichtbare Bild.

### Eine Passphrase hinzufügen

Mit **{{ui:ppAdd}}** brauchen Empfänger den Link *und* die Passphrase. Erzeuge eine mit **{{ui:ppNewWords}}** oder **{{ui:ppEmoji}}**. Wähle:

- **{{ui:ppModeBoth}}** (am stärksten) oder
- **{{ui:ppModeOnly}}** (der Link enthält keinen Schlüssel; nutze eine lange Passphrase gegen Offline-Raten).

Teile die Passphrase getrennt. Locker kann sie nicht wiederherstellen.

Wähle **{{ui:lockIt}}**. Dein Gerät verschlüsselt den Inhalt und lädt nur verschlüsselte Daten hoch.

## Der Fertig-Bildschirm

- **Der Link,** verborgen, bis du **{{ui:spShow}}** wählst. Wähle **{{ui:copy}}**, um ihn zu kopieren, ohne ihn anzuzeigen.
- **{{ui:sendIt}}** öffnet das Teilen-Menü deines Handys.
- **{{ui:shMoreWays}}**: **{{ui:qrBtn}}**, **{{ui:spSeparately}}**, um Link und Schlüssel über verschiedene Apps zu teilen, und eine Option, den Link in einem Foto zu verstecken.
- **{{ui:more}}**: **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** und weitere Optionen.
- Ablaufzeit und verbleibende Öffnungen.

Locker verbirgt Geheimnisse wieder, wenn du die App wechselst.

## Nachdem du gehst

Dieses Gerät behält den Schlüssel nur zum Löschen, damit du später **{{ui:deleteNow}}** nutzen kannst. Wähle **{{ui:vwForgetBtn}}**, um diesen Eintrag zu entfernen. Locker behält keinen Link, keinen Entschlüsselungsschlüssel und keine Inhalte.
