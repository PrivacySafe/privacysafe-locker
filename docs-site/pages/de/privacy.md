<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Privatsphäre
description: Was der Server speichert, was dein Browser behält und wie Locker deinen Bildschirm schützt.

Locker ist **flüchtig**: Jeder Locker läuft ab und wird gelöscht. Es ist auch **Zero-Knowledge**: Der Server hält verschlüsselte Daten ohne die Schlüssel, um sie zu lesen.

## Was der Server speichert

- **Verschlüsselte Locker** bis zum Ablauf, unter zufälligen Kennungen. Der Server speichert ihre Größe, ihren Ablauf und die verbleibenden Öffnungen. Kennungen enthalten den Upload-Tag. Gelöschte Locker hinterlassen bis zur Bereinigung dieses Tages eine leere Markierung.
- **Pro Zugangscode** (wo verlangt): eine zufällige Kennung, der Plan, versiegelte Zugangswörter oder -Emojis, der Upload-Stand und verschlüsselte Einweg-Fingerabdrücke einer eventuellen Wiederherstellungsphrase und des Widerrufscodes. Kein Ablaufdatum, kein Verlauf und keine Aufzeichnung, die einen Zugang mit einem Locker verknüpft. Beendeter Zugang wird vollständig gelöscht.
- **Nur im Speicher:** vorübergehende Ratenzähler pro Adresse mit stündlich wechselnden Fingerabdrücken.
- **Kurzlinks** (standardmäßig an): eine Zuordnung von einem Kurzcode zur Kennung eines Lockers, nie zu seinem Schlüssel.

Manche Zeitstempel des Dateisystems können bleiben.

## Was er nie speichert

Die Anwendung behält keine Namen, Zahlungsdaten, IP-Adressen, Browserdetails, Upload- oder Download-Verläufe und keine Zuordnungen zwischen Zugangscodes und Lockern. Die unterstützte App sendet nie Dateinamen, Inhalte oder Schlüssel. Der Server sieht beim Bearbeiten von Verbindungen Anfragedetails. Du musst trotzdem der Aufzeichnungspraxis deines Hosts und dem Code vertrauen, den der Server ausliefert. Zum Schutz des Dienstes kann eine Quelle, die ihn überflutet, eine Zeit lang gesperrt werden: Dieser Eintrag liegt nur im Arbeitsspeicher, endet spätestens nach 24 Stunden und wird nie als Protokoll aufbewahrt. Administratoren können außerdem selbst Adressen, Netze und Netzbetreiber (ASN) sperren.

## Was dein Browser behält

Dein Browser behält für Locker, die auf diesem Gerät erstellt wurden, einen Schlüssel nur zum Löschen. Er kann sie nicht öffnen. Er behält außerdem Sprache und Einstellungen sowie deinen Zugangscode, wenn du ihn speichern lässt. Deine Sitzung gilt für den Tab. Locker speichert keine Inhalte, Dateischlüssel oder Passphrasen. Die Erweiterung hält fertige Links kurz im Sitzungsspeicher. Browser und Betriebssysteme können eigene Daten behalten.

## Menschen in der Nähe

Locker verbirgt Schlüssel, QR-Codes und Passphrasen, bis du **Anzeigen** wählst. Beim App-Wechsel verbirgt es sie wieder. Kopiere sie, ohne sie anzuzeigen. **{{ui:ssLabel}}** verbirgt beim App-Wechsel alles. Siehe [KI-Assistenten und Bildschirmaufnahme](ai-assistants.html).

## Außerhalb der Anwendung

Dein Netzwerk, Host, Proxys und Backups liegen außerhalb von Locker. Die mitgelieferten nginx-Einstellungen schalten Zugriffsprotokolle und Proxy-Caching aus. Tor oder ein VPN können die Sichtbarkeit im Netzwerk verringern, Verkehrsanalyse aber nicht ausschließen. Nearby ist kein Tor- oder I2P-Transport. Der Shop von Ivy Cyber führt eigene Abrechnungsunterlagen. Zu deinem Schutz werden Zugang und Abrechnung getrennt verwaltet. Ein Widerruf des Zugangs beendet die Abrechnung nicht. Wende dich an den Support, um die Abrechnung zu beenden oder Ersatzzugang anzufordern. Locker teilt Support oder Abrechnung nie mit, dass ein Zugang beendet wurde. Siehe [Datenanfragen](data-requests.html).
