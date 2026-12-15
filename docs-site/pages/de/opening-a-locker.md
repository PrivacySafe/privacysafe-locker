<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Einen Locker öffnen, Schritt für Schritt
menu: Einen Locker öffnen
description: Einen Locker öffnen, Passphrase oder Schlüssel eingeben, Dateien ansehen und herunterladen, mit Dateiwarnungen umgehen und einen Locker melden.

Einen Locker-Link bekommen? Öffne ihn in einem beliebigen modernen Browser. Kein Konto und keine App nötig.

## Den Link öffnen

Öffne den Link, um **{{ui:openBtn}}** zu sehen. Dein Browser lädt die verschlüsselte Datei erst herunter, wenn du das wählst. Chat-Vorschauen verbrauchen keine Öffnung. Dein Browser lädt den Locker dann herunter und entschlüsselt ihn auf deinem Gerät. Locker entfernt beim Öffnen den Schlüssel aus der Adressleiste.

## Wenn er nach einer Passphrase fragt

**{{ui:ppNeeded}}**: Bitte den Absender um die Passphrase. Gib sie ein und wähle **{{ui:ppUnlock}}**. Locker prüft sie auf deinem Gerät (**{{ui:ppChecking}}**). Groß- und Kleinschreibung, Leerzeichen und Bindestriche spielen keine Rolle. Der verschlüsselte Locker wird einmal heruntergeladen, beim ersten Versuch. Ist die Passphrase falsch, zeigt Locker **{{ui:ppWrong}}**. Weitere Versuche laufen auf deinem Gerät ohne neuen Download.

## Wenn er nach einem Schlüssel fragt

**{{ui:spKeyNeeded}}** bedeutet, dass der Absender den Schlüssel getrennt geteilt hat. Füge den Schlüssel oder den vollständigen Link ein. Locker prüft, ob der Schlüssel zu diesem Locker gehört, bevor es etwas herunterlädt.

## Sehen, was drin ist

- **Notizen** erscheinen formatiert. Wähle **{{ui:vwShowSource}}** unter **{{ui:more}}**, um den Originaltext zu lesen.
- **Fotos** passen sich deinem Bildschirm an. **{{ui:vwActual}}** zeigt jedes Pixel. **{{ui:peRotate}}** dreht das Bild um eine Vierteldrehung.
- **Animationen** pausieren, wenn du reduzierte Bewegung bevorzugst. Wähle **{{ui:vwPlay}}**, um sie zu starten.
- **Audio und Video** laufen hier, wenn dein Browser das Format unterstützt.
- **PDFs** werden auf deinem Gerät entschlüsselt. Lade sie herunter, um deinen PDF-Reader zu nutzen.
- **Kontaktkarten** zeigen Namen, Foto und Kontaktangaben mit **{{ui:copy}}**-Schaltflächen und **{{ui:cardSave}}**.
- Andere Dateien zeigen Namen und Größe. Wähle **{{ui:download}}**, um sie zu speichern.

Wähle **{{ui:download}}**, um die entschlüsselte Datei auf deinem Gerät zu speichern.

## Dateien, die Code ausführen könnten

Programme, Skripte und Dokumente mit Makros gibt es nur zum Herunterladen, mit Warnung. Locker warnt auch, wenn der Inhalt einer Datei nicht zu ihrem Namen passt, etwa bei einem Programm, das sich als Foto tarnt. Öffne solche Dateien nur, wenn du dem Absender vertraust.

## Die letzte Öffnung

War das die letzte erlaubte Öffnung, zeigt Locker **{{ui:vnGone}}**.

## Wenn er sich nicht öffnen lässt

**{{ui:cantOpen}}** Locker nutzt in jedem Fall dieselbe Meldung, damit der Link nichts über einen verschwundenen Locker verrät. Bitte den Absender um einen neuen Link.

## Einen Locker melden

**{{ui:reportTitle}}** öffnet die Missbrauchsseite des Betreibers in einem neuen Tab. Kopiere den Locker-Code in deine Meldung. Locker selbst sendet nichts, und der Code kann den Locker nicht öffnen. Der Betreiber kann den Locker mit diesem Code sperren.
