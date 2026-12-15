<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Datenanfragen
description: Was ein Locker-Betreiber zu Datenanfragen sagen kann und welche anderen Aufzeichnungen zu prüfen sind.

Dies ist ein technisches Merkblatt, keine Rechtsberatung. Prüfe alle Aufzeichnungen, die du kontrollierst, bevor du auf eine Anfrage antwortest. Lösche nie etwas, das du gesetzlich aufbewahren musst.

## Eine Erklärung zum Anpassen

Gleiche diese Erklärung mit deiner Installation ab, bevor du sie verwendest. Sie beschreibt die Aufzeichnungen der Anwendung. Dein Webserver, Host, deine Backups und dein Shop können weitere Aufzeichnungen haben.

> PrivacySafe Locker verschlüsselt Dateiinhalte im Browser des Absenders. In einem Standard-Link folgt das Entschlüsselungsgeheimnis auf `#`. Browser senden diesen Teil nicht mit Webanfragen. Andere Modi verlangen einen separaten Schlüssel oder eine Passphrase. Der Server erhält diese Geheimnisse nie und kann gespeicherte Dateien nicht entschlüsseln. Locker hat keine Konten. Es erhebt oder speichert keine Namen, E-Mail-Adressen, Telefonnummern, Benutzernamen, Passwörter oder Zahlungsdaten. Wo zum Erstellen von Lockern ein Zugang nötig ist, richtet eine einmalige Einladung ihn ein. Zugangswörter oder -Emojis öffnen ihn. Wir speichern nur eine zufällige Kennung, den Plan, versiegeltes Prüfmaterial und den Upload-Stand. Der Zugang läuft nicht ab, und beendeter Zugang wird vollständig gelöscht. Die Anwendung führt keine Aufzeichnung, die eine gespeicherte Datei mit dem Zugang verknüpft, der sie erstellt hat. Sie speichert keine IP-Adressen und keinen Upload-Verlauf. Verschlüsselte Dateien werden bei Ablauf automatisch gelöscht.

## Was vorhanden sein kann

- Verschlüsselte Locker, die noch nicht abgelaufen sind, mit Größe, Ablauf und verbleibenden Öffnungen.
- Aufzeichnungen pro Zugang (siehe [Datenschutz](privacy.html)) und Hashes nicht eingelöster Einladungen.
- Wo das WordPress-Plugin genutzt wird: verschlüsselte Fingerabdrücke der Verwaltungsreferenzen, gelöscht mit jedem Zugang; die Anfragen des Plugins werden nie gespeichert (siehe [Was der Server speichert](what-the-server-keeps.html)).

## Sieh auch anderswo nach

Prüfe auch Webserver- und Proxy-Protokolle (in den mitgelieferten Vorlagen ausgeschaltet), Hosting-Unterlagen, Backups, Shell-Verlauf und deine Korrespondenz. Vielleicht hast du zum Beispiel festgehalten, wie du eine Einladung weitergegeben hast. Eine Website, die Zugänge vergibt, etwa mit dem WordPress-Plugin, führt eigene Aufzeichnungen darüber, wer aktuell Zugang hat. Locker hat keine dieser Aufzeichnungen.
