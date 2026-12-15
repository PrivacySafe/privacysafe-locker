<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Notizen, Fotos, Aufnahmen und Geheimnisse
menu: Werkzeuge
description: Schreibe formatierte Notizen, bearbeite Fotos, nimm Sprache und Video auf und erzeuge Geheimnisse auf deinem Gerät.

## Notizen

Schreib eine Notiz auf dem Startbildschirm oder wähle **{{ui:formattedMemo}}** für Überschriften, Listen, Links und eine Vorschau. Locker verschlüsselt Notizen wie Dateien und zeigt sie dem Empfänger formatiert an.

## Fotos

Mach ein Foto oder wähle eines. Nutze vor dem Abschließen **{{ui:peEdit}}**, um:

- **Verbergen:** Mit Pinsel oder Rechteck einen Bereich weichzeichnen (Standard), verpixeln oder füllen. **{{ui:peFaces}}** erscheint, wenn dein Browser Gesichtserkennung unterstützt. Nutze **{{ui:peFill}}**, um sensiblen Text zu verbergen. Unschärfe und Verpixelung lassen sich manchmal rückgängig machen.
- **{{ui:peDraw}}** in sechs Farben, **{{ui:peText}}** hinzufügen oder **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** und **{{ui:peFlip}}** nutzen.

Locker wendet deine Änderungen auf ein neues Bild an. Mit dem standardmäßig eingeschalteten **{{ui:loMetaPhoto}}** versucht es, unterstützte Metadaten aus JPEG-, PNG- und WebP-Fotos zu entfernen. Es versucht auch, unterstützte Standort-Metadaten vor der Verschlüsselung aus MP4-, MOV-, M4A- und 3GP-Aufnahmen zu entfernen. Es kann nicht jedes Detail aus jedem Format entfernen. Klappt das Entfernen nicht oder wird das Format nicht unterstützt, fragt Locker, bevor es das Original sendet. Prüfe auch den sichtbaren Inhalt auf identifizierende Details.

## Sprache und Video

Nimm Sprachnotizen und Videos direkt im Browser auf. Kamera und Mikrofon sind nur an, solange der Rekorder geöffnet ist. Der Hochfrequenzschutz horcht auf versteckte Töne über 17,8 kHz, wie sie manche Tracking-Signale nutzen. Erkennt er einen Ton, stoppt er die Aufnahme, kann die Quelle aber nicht bestimmen. Eine Erkennung beweist kein Tracking. Der Schutz stoppt die Aufnahme, statt Töne aus gespeicherten Dateien zu entfernen.

## Geheimnisse

Mit **{{ui:makeSecret}}** erzeugst du Passwörter, Passphrasen, Prüfcodes, Wortschlüssel und Prüfsummen auf deinem Gerät. Es kann auch einen PrivacySafe-Pixel-Art-Code lesen. Nichts verlässt dein Gerät, außer du teilst es in einem Locker. Ergebnisse bleiben unscharf, bis du darauf tippst.

Wähle eine Art von Geheimnis. Mit **{{ui:back}}** kehrst du zur Liste zurück. Dein Ergebnis erscheint zuerst, mit Optionen zum Anzeigen, Verbergen oder Neuerzeugen. Passe das Geheimnis unter **{{ui:settings}}** an.

Passphrasen und Wortschlüssel nutzen die [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist). Sie enthält 2.048 freundliche, arbeitstaugliche Wörter. [PrivacySafe Bot](https://privacysafe.bot) hat die Werkzeuge für Geheimnisse inspiriert.

Ein Prüfcode hilft zu bestätigen, dass ein Locker den gewünschten Empfänger erreicht hat. Teile den Code in einem Locker und vergleicht ihn bei einem Anruf. Er hilft nur dann, die Person zu erkennen, wenn du ihre Stimme oder ihr Gesicht schon kennst. Wo verfügbar, nutze **{{ui:hrTitle}}**, um eine verschlüsselte Nachricht in einem Foto oder Text zu verstecken (siehe [Verstecken oder aufdecken](hide-or-reveal.html)).
