<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Verstecken oder aufdecken
menu: Verstecken oder aufdecken
description: Eine verschlüsselte Nachricht in einem Foto oder Text verstecken, aufdecken oder nach Verstecktem suchen. Beta; alles auf deinem Gerät.

**{{ui:hrTitle}}** versteckt kurze verschlüsselte Nachrichten in Fotos oder gewöhnlichem Text. Es ist eine Beta-Funktion unter **{{ui:makeSecret}}**, markiert mit **{{ui:hrBeta}}**, sofern der Betreiber sie nicht abschaltet. Nichts verlässt dein Gerät.

Locker verschlüsselt die Nachricht, bevor es sie versteckt. Wer die versteckten Daten findet, braucht trotzdem die Passphrase oder den Schlüssel.

## Eine Nachricht in einem Foto verstecken

Wähle ein PNG- oder JPEG-Foto. Locker lehnt andere Formate, beschädigte Dateien und PNGs mit transparenter Farbe schon vor dem Dekodieren ab. Schreib deine Nachricht, wähle den Schutz und dann **{{ui:hrHideBtn}}**. Locker prüft das Ergebnis, bevor du **{{ui:hrSave}}** wählst. Das neue PNG hat keine Kameradetails und keine Standort-Metadaten. Dein Original bleibt unverändert.

Abkürzungen: **{{ui:hrShortcutLink}}** (Fertig-Bildschirm), **{{ui:hrShortcutPhoto}}** (ein Foto, das du sendest), **{{ui:hrShortcutSecret}}** (ein erzeugtes Geheimnis, unter **{{ui:more}}**), **{{ui:hrHideText}}** (unter einer Notiz).

Sende das Foto **als Datei**. Umwandeln, Verkleinern, Bearbeiten, ein Screenshot oder das Posten in den meisten sozialen Netzwerken zerstört die versteckte Nachricht.

## Den Schutz wählen

- **{{ui:hrPassMode}}:** Standardmäßig vier Wörter. Jemand kann versuchen, sie offline zu erraten, nutze diesen Modus also für Nachrichten mit geringem Risiko.
- **{{ui:hrKeyMode}}:** Ein zufälliger 256-Bit-Schlüssel. Sende den Schlüssel getrennt, nie zusammen mit dem Foto oder Text.

## Eine versteckte Nachricht aufdecken

Wähle **{{ui:hrReveal}}** und dann das Foto oder den Text. Gib die Passphrase oder den Schlüssel ein. Locker zeigt Links als reinen Text, nicht als anklickbare Links. Stimmt etwas nicht, meldet es nur, dass nichts gefunden wurde.

## Eine Nachricht in Text verstecken

Gib den sichtbaren Text und die versteckte Nachricht ein. Wähle **{{ui:hrHideBtn}}**. Locker fügt unsichtbare Zeichen hinzu, ohne den sichtbaren Text zu ändern. Manche Apps entfernen diese Zeichen und zerstören damit die Nachricht.

## Ein Foto oder einen Text untersuchen

**{{ui:hrInspect}}** sucht in Text nach unsichtbaren Zeichen und in Fotos nach versteckten Details oder zusätzlichen Daten. Ein leeres Ergebnis beweist nicht, dass nichts versteckt ist.

## Was es nicht ist

- **Nicht unentdeckbar.** Analysen können versteckte Daten oft erkennen. Die Verschlüsselung hält die Nachricht privat.
- **Nicht stärker als sein Geheimnis.** Wähle **{{ui:hrKeyMode}}** für sensible Nachrichten.
- **Nicht für Dateien.** Fotos fassen bis zu 16.337 Byte, kleinere Bilder weniger. Text fasst bis zu 465 Byte. Buchstaben außerhalb des lateinischen Grundalphabets brauchen jeweils mehr als ein Byte. Nutze für Dateien einen Locker.
- **Keine Garantie durch die Prüfung.** Locker meldet alles, was es wegen Größe oder Format nicht prüfen konnte. Ein leeres Ergebnis beweist nie, dass nichts versteckt ist. Die Prüfung entfernt keine versteckten Inhalte.

Entwickler: siehe STEGANOGRAPHY_FORMAT.md.
