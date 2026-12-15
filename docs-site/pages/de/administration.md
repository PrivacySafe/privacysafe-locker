<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Verwaltung
description: Verwalte Einladungen, Zugänge, Pläne, Grenzen und Bereinigung mit dem Verwaltungstool über SSH.

Es gibt keine Web-Verwaltungsoberfläche. Verbinde dich per SSH und führe das Verwaltungstool als Dienstkonto aus:

```bash
privacysafe-locker-admin COMMAND [options]
```

Zugangsbefehle sprechen mit dem laufenden Server. Sie fragen den Zugangscode ab, statt ihn auf der Befehlszeile anzunehmen. Der Befehl `revoke` verlangt eine Bestätigung. Löschbefehle zeigen nur eine Vorschau, bis du `--execute` hinzufügst. Nutze `--offline` nur bei gestopptem Server. Befehle ändern den aktuellen Zustand, ohne zu protokollieren oder einen Verlauf zu führen.

## Einladungen und Zugang

| Befehl | Was er tut |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Erstellt eine einmalige Einladung. Wird einmal angezeigt; nur ihr Hash wird gespeichert. Der daraus entstehende Zugang läuft nicht ab. |
| `invite-cancel` | Eine unbenutzte Einladung zurückziehen |
| `access-status` | Ob er existiert und welcher Plan gilt |
| `tier-set --tier T` | Plan ändern, ohne die Nutzung zurückzusetzen |
| `revoke` | Zugang endgültig beenden und seine Einträge löschen. Nach Prüfung des Kaufs zur Bestätigung REVOKE eingeben. |
| `maintenance` | Abgelaufene Einladungen und unterbrochene Vorgänge aufräumen |

## Grenzen

| Befehl | Was er tut |
|---|---|
| `limits-policy` | Die vier Pläne und die Grenzen des Servers anzeigen |
| `limits-show` | Geltende Grenzen und was noch übrig ist |
| `limits-set --uploads N --bytes N --max-file N` | Eigene Grenzen für einen Zugang |
| `limits-clear` | Zurück zu den Grenzen des Plans |
| `allowance-reset` | Volles Kontingent sofort zurück |

## Locker und Meldungen

Locker entfernt abgelaufene Einträge automatisch. Mit dem Tool entfernst du Locker, die älter als eine bestimmte Zahl von Tagen sind. Du kannst auch einen gemeldeten Locker sperren (`disable` mit seinem Code). Das Tool kann nicht feststellen, wer ihn erstellt hat, weil diese Information nicht gespeichert wird.

## Das WordPress-Plugin

Erstelle mit `provision-token` das Token für das [WordPress-Plugin](wordpress-plugin.html). Locker zeigt es einmal an. Anfragen werden nur wenige Minuten lang angenommen und nicht gespeichert.

## Marktpreise für Krypto und Zahlungen

Währungsumrechnungen in Kontaktkarten nutzen öffentliche Preise. Das Installationsprogramm richtet dafür einen eigenen Preisdienst ein. Er ist standardmäßig aus. So schaltest du ihn ein:

1. Lege deinen CoinGecko-API-Schlüssel in `/etc/privacysafe-locker/coingecko.key` ab, nur für root lesbar. Erstelle die Datei mit `sudo install -m 0400 /dev/null` und bearbeite sie dann mit `sudoedit`. So bleibt der Schlüssel aus deinem Shell-Verlauf.
2. Führe einmal aus: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Es prüft deinen Plan, dein Guthaben und die öffentlichen Token-Informationen zu CIA und AUDD.
3. Setze `MD_TRANSPORT=subscription` in `/etc/privacysafe-locker/market-data.env`. Füge `MD_PUBLISH_CONFIRMED=yes` nur hinzu, wenn CoinGecko dir schriftlich bestätigt hat, dass du diesen Feed veröffentlichen darfst. Führe dann `sudo systemctl enable --now privacysafe-locker-market-data` aus.

Der Dienst fragt nach festem Zeitplan eine feste Liste von Assets ab, etwa 108.000 Anfragen im Monat. Ein festes Monatsbudget begrenzt die Nutzung. Er sendet keine Informationen über deine Mitglieder an CoinGecko. Alle anderen Funktionen von Locker laufen auch ohne ihn. Details stehen in `tools/market-data/README.md`.

## Wartung und Prüfungen

| Befehl | Was er tut |
|---|---|
| `doctor` | Nur lesende Prüfung von Ordnerrechten, Indizes und Verlaufsdateien; keine Kundendaten |
| `privacy-audit` | Nur lesende Prüfung der Datenschutzeinstellungen. Prüft nicht deinen Host, Proxy oder deine Backups. |
| `defense-audit` | Zeigt die Ratenbegrenzungen und den freien Platz für Uploads |
| `temp-cleanup` | Entfernt unfertige Uploads, die älter als 24 Stunden sind |
| `purge-older DAYS` | Zeigt in einer Vorschau, welche Locker älter als DAYS gelöscht würden; mit `--execute --confirm-all` werden sie gelöscht |

Führe `privacysafe-locker-admin help` aus, um alle Befehle und Optionen zu sehen.
