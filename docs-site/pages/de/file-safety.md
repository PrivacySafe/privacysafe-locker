<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Dateisicherheit
description: Vorschauen, Dateien nur zum Herunterladen und Warnungen bei Programmen, getarnten Dateien und Makros.

Locker nimmt jeden Dateityp an. Weil der Absender Name und Typ wählt, prüft der Browser des Empfängers sie, statt ihnen zu vertrauen. Jede der folgenden Prüfungen läuft nach der Entschlüsselung auf dem Gerät des Empfängers. Nichts wird gesendet, und der Server erfährt nichts Neues.

## Ansehen und herunterladen

- **{{ui:download}}** speichert die Datei als reine Bytes. Sie kann sich nicht als Seite mit den Rechten von Locker öffnen.
- **Ansicht in der Seite** gibt es nur für Fotos (nicht SVG), Audio, Video und reinen Text.
- **Nur zum Herunterladen:** SVG, Webseiten, PDFs, Dokumente und alle anderen Dateitypen. Locker zeigt nie eine Vorschau von PDFs.

## Dateinamen

Locker entfernt unsichtbare Zeichen und Richtungssteuerzeichen, die einen Dateinamen tarnen könnten. Es entfernt auch Steuerzeichen, Ordnertrennzeichen und reservierte Gerätenamen. Ein Name, der scheinbar auf `photo.jpg` endet, in Wahrheit aber auf `.exe`, wird so angezeigt, wie er ist. Locker zeigt den Dateityp getrennt an.

## Warnungen

- **Programme und Skripte** gibt es nur zum Herunterladen, mit Warnung. Das betrifft Programme und Installer für Windows, macOS, GNU/Linux und Android, Shell- und PowerShell-Skripte, Office-Makros, Browser- und LibreOffice-Erweiterungen sowie gespeicherte Webseiten, die Skripte von der Festplatte ausführen.
- **Inhalte, die nicht zum Namen passen,** zeigen eine Warnung. Locker vergleicht die ersten Bytes der Datei mit ihrem Namen. Es erkennt gängige Tarnungen, aber nicht jede mögliche. Es erkennt zum Beispiel eine `.jpg`, die eigentlich ein Windows-Programm ist, oder eine `.png`, die eigentlich eine Webseite ist.
- **Dokumente mit Makros** zeigen eine Warnung. Locker prüft das Inhaltsverzeichnis der Datei auf OpenDocument-Skripte und Office-Makros, ohne sie zu öffnen oder auszuführen. Solche Dateien können gewöhnliche Dokumentnamen tragen, der Name allein reicht also nicht.

Öffne solche Dateien nur, wenn du dem Absender vertraust.

## Offene Formate

Locker prüft auch offene und freie Formate: OpenDocument (Text, Tabellen, Präsentationen, Zeichnungen und mehr), EPUB, Ogg, FLAC, WebM und Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster sowie Krita-, GIMP- und Blender-Dateien. Vorschauen für Audio und Video hängen vom Browser ab. Mit **{{ui:download}}** kannst du jedes dieser Formate speichern.

## Einen Locker melden

**{{ui:reportTitle}}** öffnet die Missbrauchsseite des Betreibers in einem neuen Tab (https://ivycyber.com/abuse für den Locker von Ivy Cyber). Dort steht der Locker-Code, den du in deine Meldung aufnimmst. Der Code kann den Locker nicht öffnen. Locker selbst sendet und speichert keine Meldung. Der Betreiber kann den Locker mit dem Code sperren.
