<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Lokale Übertragung
description: Direkt an ein Gerät in der Nähe senden oder Kameracodes ohne Netzwerk nutzen.

Sende direkt an ein Gerät neben dir. Nichts läuft über den Locker-Server. Die lokale Übertragung sendet die Originaldatei mit allen versteckten Fotodetails. Erstelle einen Locker, um unterstützte Metadaten vorher zu entfernen.

## Nearby

Nearby (Beta) ist überall standardmäßig an, wo der Server es anbietet. Du kannst es in der lokalen Übertragung ausschalten. Du brauchst einen Browser mit QR-Leser, und beide Geräte müssen im selben lokalen Netzwerk sein.

1. Absender: Wähle **{{ui:ltSend}}** und bis zu 16 Dateien (insgesamt 500 MB). Erstelle Kopplungscodes und zeig sie nur dem Empfänger.
2. Empfänger: Wähle **{{ui:ltReceive}}**. Scanne alle Kopplungscodes und zeig dem Absender die Antwortcodes.
3. Absender: Scanne die Antworten. Vergleicht alle acht Emojis persönlich. Bestätigt auf beiden Geräten nur, wenn sie übereinstimmen.
4. Nimm jede Datei an oder lehne sie ab. Speichere angenommene Dateien mit **{{ui:ltSave}}** oder in einem gewählten Ordner.

Es ist kein Relay-, Signalisierungs-, STUN- oder TURN-Server beteiligt. Halte Kopplungscodes privat. Teile oder speichere sie nicht. Geräte und Netzwerke können Verbindungsdetails sehen, die ein VPN vielleicht nicht abdeckt. Über Onion-Adressen ist Nearby nicht verfügbar. Locker führt keinen Übertragungsverlauf. Ohne gewählten Ordner hält es bis zu 32 MB pro Sitzung im Speicher. Es speichert Dateien erst, nachdem sie die Prüfung bestanden haben.

## Kameracodes

Kein Netzwerk nötig. Ein Bildschirm zeigt QR-Codes, das andere Gerät scannt sie. Auf beiden Geräten muss Locker geöffnet sein.

1. Absender: Wähle **{{ui:ltSend}}**, wähle eine Datei (bis 1 MB) oder tippe Text, dann **{{ui:ltStart}}**.
2. Teile die **vier Wörter** privat. Sie stehen nie in den Codes.
3. Empfänger: Scanne alle Codes, gib die Wörter ein und speichere.

Jeder Code ist verschlüsselt. Eine Aufnahme lässt sich nur mit den geheimen Wörtern öffnen. Vier Wörter ergeben etwa 44 Bit Stärke: Offline-Raten wird teuer, bleibt aber möglich. Für stärkeren Schutz nutze die erhöhte Sicherheit und teile ihren zufälligen Schlüssel-QR-Code getrennt. Wer beides aufnimmt, kann die Datei öffnen. Zum Scannen von Codes brauchst du einen Browser mit QR-Leser, etwa Chrome auf Android.
