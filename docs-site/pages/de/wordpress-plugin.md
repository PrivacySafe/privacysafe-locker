<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: WordPress-Plugin
description: Locker-Zugänge in WordPress verwalten. Einrichtungs-E-Mails senden, Pläne ändern, Zugang beenden oder ersetzen. Keine Zahlungen, kein Dateizugriff.

Mit dem WordPress-Plugin für PrivacySafe Locker können Websites ihren Mitgliedern Locker-Zugang geben. Die Website entscheidet, wer berechtigt ist. Das Plugin richtet den Zugang ein und sendet die Einladungs-E-Mail. Es funktioniert auf jeder WordPress-Website ohne Shop-Plugin. Zahlungen bleiben getrennt.

## Was es tut

- **Zugang erstellen:** Erstellt eine einmalige Einladung und sendet einen Einrichtungslink per E-Mail (`#invite=…`). Das Öffnen des Links füllt nur die Einladung aus. Erst **{{ui:agContinue}}** löst sie ein. Locker erhält nur den Hash der Einladung und den Plan, keinen Namen, keine E-Mail und keine WordPress-ID. Die E-Mail nutzt die WordPress-Sprache des Mitglieds.
- **Support-Aktionen** im Profil jedes Benutzers (für Benutzer mit der Berechtigung *manage_privacysafe_locker*): Einrichtungs-E-Mails erneut senden, unbenutzte Einladungen zurückziehen, Pläne ändern, **Zugang beenden** oder **Zugang ersetzen** durch eine frische Einladung nach dem Beenden des alten Zugangs. Das Beenden eines Zugangs ist endgültig und verlangt eine Bestätigung.
- **Aktueller Status** erscheint, wenn der Support ein Profil öffnet: Einladung ausstehend, Einrichtung läuft, aktiv, Einrichtung nötig oder Prüfung nicht möglich. Widerruft jemand den eigenen Zugang, zeigt der Status, dass er weg ist. WordPress erfährt den Grund nicht.

Vergib Zugang im Website-Code mit `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. Automatischer Zugang für neue Registrierungen ist standardmäßig aus. Er gilt nur, wenn die Website `PSL_LOCKER_AUTO_PROVISION_TIER` setzt.

## Grenzen

- Das Plugin-Token kann Einladungen erstellen und Zugänge, die es selbst erstellt hat, prüfen, im Plan ändern oder beenden. Es kann keine Locker hochladen, öffnen, auflisten oder löschen, keine Links oder Schlüssel sehen, keine Zugänge auflisten und keine mit dem Verwaltungstool erstellten Zugänge sehen.
- Locker behält nur verschlüsselte Fingerabdrücke des Tokens und der Referenzen. WordPress behält die aktuelle Referenz jedes Benutzers, liest den Plan aus Locker, ohne ihn zu speichern, und behält das Einladungsgeheimnis nur, bis es die E-Mail gesendet hat. Keine Seite protokolliert Anfragen oder führt einen Verlauf früherer Zugänge.
- Anfragen nutzen HTTPS mit Zertifikatsprüfung und ohne Weiterleitungen. Fehlgeschlagene oder unbeantwortete Anfragen zählen nie als beendeter Zugang. Eine verspätete Antwort kann keinen neueren Zugang entfernen.

## Einrichtung

1. Führe auf dem Locker-Server `privacysafe-locker-admin provision-token` aus. Trage die ausgegebene Zeile in `server.conf` ein und starte neu.
2. Setze in `wp-config.php` die Werte `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` und `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Aktiviere das Plugin. Administratoren erhalten die Berechtigung. Gib sie bei Bedarf an Support-Mitarbeiter weiter.

Beim Deinstallieren werden die Zuordnungen und die Berechtigung des Plugins entfernt. Bestehende Zugänge bleiben aktiv, bis sie in Locker beendet werden.
