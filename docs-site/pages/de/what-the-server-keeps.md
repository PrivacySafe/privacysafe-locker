<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Was der Server speichert
description: Welche Aufzeichnungen Locker behält, wie lange und was es nie protokolliert.

Die erste Regel von Locker ist einfach: **Was nie erhoben wird, kann nicht verloren gehen, gestohlen oder herausgegeben werden.** Statt unnötige Aufzeichnungen über dich zu anonymisieren oder zu verschlüsseln, legt Locker sie gar nicht erst an. Deine Dateien werden auf deinem Gerät verschlüsselt. Der Server behält nur, was er braucht, um sie zuzustellen und zu löschen.

## Nie erhalten oder nie behalten

Der Server erhält nie Dateinamen im Klartext, Dateiinhalte, Dateischlüssel oder Passphrasen. Sie sind verschlüsselt oder stehen nach `#` im Link, und diesen Teil senden Browser nicht an den Server. Locker fragt nicht nach Namen, E-Mail-Adressen oder Telefonnummern. Es hat keine Konten oder Profile und führt keinen Upload- oder Download-Verlauf. Es speichert keine IP-Adressen oder Browserdetails. Es führt keine Aufzeichnung, die Zugangscodes mit den Lockern verknüpft, die damit erstellt wurden.

## Behalten, und wie lange

- **Der verschlüsselte Locker**, bis zum Ablauf (höchstens 14 Tage) oder zur letzten erlaubten Öffnung. Dann löscht Locker ihn. Die Auffüllung verbirgt die genaue Originalgröße.
- **Sein Ablauf und seine Öffnungszahl**, gelöscht mit dem Locker.
- **Eine Markierung gegen Wiederverwendung** für jede Kennung, bis der Upload-Tag endet.
- **Ratenzähler**, nur im Speicher als verschlüsselte Fingerabdrücke, die stündlich wechseln. Nie auf die Festplatte geschrieben.
- **Zugangsdaten**, nur wo ein Zugang nötig ist: eine zufällige Kennung, der Tarif, das aktuelle Upload-Guthaben (kein Verlauf der Uploads) und versiegelte Prüfdaten für deine Zugangswörter oder Emojis. Gelöscht, wenn der Zugang endet. Nichts darin nennt dich oder verknüpft sie mit deinen Lockern.
- **Provisioning-Einträge** (für Zugänge, die über das WordPress-Plugin erstellt wurden): ein verschlüsselter Fingerabdruck der Referenz zur Zugangsverwaltung, gelöscht, wenn der Zugang endet. Anfragen werden nur wenige Minuten lang angenommen und nie auf die Festplatte geschrieben.
- **Fingerabdrücke für Widerruf und Wiederherstellung:** verschlüsselte Einweg-Fingerabdrücke, die sich nicht in deine Codes zurückverwandeln lassen. Gelöscht, wenn der Zugang endet.

## Keine Anfrageprotokolle

Der Server protokolliert keine Anfrageadressen, Kennungen, Tokens oder Browserdetails. Die mitgelieferten nginx-Konfigurationen schalten Zugriffsprotokolle, Proxy-Caching und Proxy-Pufferung aus. Die Dienst-Unit verwirft Serverausgaben und schaltet Core-Dumps und Swap für den Dienst aus. Verwaltungsbefehle ändern nur den aktuellen Zustand. Sie führen keinen Verlauf.

## Was außerhalb von Locker liegt

Der Server sieht Verbindungen, während er Anfragen bearbeitet. Dein Netzwerk, dein Hosting-Anbieter, Backups, Snapshots, DNS und Netzwerkbeobachter liegen außerhalb von Locker. Tor oder ein vertrauenswürdiges VPN können die Sichtbarkeit im Netzwerk verringern. Erstellungs- und Änderungszeiten von Dateien können auf der Festplatte des Servers bleiben.

Eine ausführliche Liste der Aufzeichnungen und Verbindungen findest du im [Dateninventar](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) und im [Inventar der Netzwerkverbindungen](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md).
