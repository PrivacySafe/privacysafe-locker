<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Selbst hosten
description: Installiere und betreibe deinen eigenen Locker mit nginx oder Apache, mit oder ohne Tor.

PrivacySafe Locker ist zu 100 % Freie/Libre und Open-Source-Software (FLOSS), unter der GNU AGPL v3 oder später. Betreibe deinen eigenen Server.

## Voraussetzungen

Du brauchst einen frischen Server mit Ubuntu 24.04 oder 26.04 LTS, Debian 13 oder Debian unstable oder Trisquel 12. Lege DNS-Einträge für deine Domain und ihren `www.`-Alias an. Öffne die Ports 80 und 443 und sorge für SSH-Zugang. Docker wird ebenfalls unterstützt.

## Installation

```bash
sudo ./install.sh
```

Gib deine Hauptdomain ein (zum Beispiel `privacysafe.example`). Wähle, ob der `www.`-Alias bedient werden soll, der auf die Hauptdomain umleitet. Gib eine E-Mail-Adresse für Zertifikatshinweise ein. Das Installationsprogramm prüft den Server, bevor es etwas ändert, und bricht ab, wenn eine Prüfung fehlschlägt. Es installiert und prüft alles und zeigt dann die Onion-Adresse. Unbeaufsichtigte Installation und weitere Optionen beschreibt `deploy/FRESH_OS_INSTALL.md` im Quellcode. Die geführte Einrichtung hat neun kurze Schritte: Bereitstellung, Servicepläne, Website-Adresse und Webserver, HTTPS, Tor, öffentliche Kontaktangaben, Missbrauchsschutz, Sicherheitsupdates sowie eine Übersicht aller Änderungen, bevor etwas installiert wird. Kurzlinks sind standardmäßig aktiviert. In Schritt 3 können Sie eine eigene kurze Domain für noch kürzere Links angeben; sie leitet nur zu Ihrem Locker weiter, und Onion-Besucher erhalten immer Onion-Links. Marktpreise sind optional und werden in den erweiterten Einstellungen festgelegt. Am Ende prüft es, dass alles funktioniert, nicht nur, dass es läuft.

Neue Installationen sind ein kostenloses **TEST**-Deployment, offen für alle: 25 MB pro Locker, bis zu 3 Tage aufbewahrt. Wähle **PRODUCTION** (`--production`) für Zugang per Einladung, Stufen und anonyme Upload-Autorisierung.

## Was es einrichtet

- **Locker** läuft unter einem Dienstkonto. Es speichert verschlüsselte Locker in einem zufällig benannten privaten Ordner im Datenverzeichnis (standardmäßig `/var/lib/privacysafe-locker`; mit `--data-dir` änderst du es, mit `--prefix` den Ort der Anwendung). Das Installationsprogramm erstellt den Ordner einmal. Er wird nie umbenannt.
- **nginx oder Apache**, gehärtet mit ausschließlich TLS 1.3, HSTS, strengen Sicherheits-Headern und **ausgeschalteten Zugriffsprotokollen**. Unbekannte Hostnamen und die bloße IP-Adresse werden abgewiesen.
- **Eine Tor-Onion-Site** für ganz Locker, die dem Tor Browser angekündigt wird.
- **Zertifikate** von Let's Encrypt, automatisch erneuert.
- **Updates**: Das Installationsprogramm aktualisiert zuerst jedes Paket. nginx und tor kommen von ihren eigenen Projekten. Sicherheitsupdates werden automatisch installiert, auch für Node.js.
- **Bereinigung** abgelaufener Locker.
- **Missbrauchsschutz**: kurze, automatische Sperren von Quellen, die die Seite überfluten (nur im Arbeitsspeicher, nie protokolliert), und Sperren, die du selbst festlegst. Siehe `docs/ABUSE_PROTECTION.md` im Quellcode.

## Konfiguration

Lege Aufbewahrung, Dateigrößen, Ratenbegrenzungen, Kurzlinks, Zugang, Pläne und die WordPress-Anbindung in `server.conf` fest. Diese Datei legt auch die Adresse der Hilfeseiten und die Onion-Adressen verlinkter Websites für Tor-Besucher fest. Siehe `docs/CONFIGURATION.md` im Quellcode.

Verwalte den Server per SSH mit `privacysafe-locker-admin`. Siehe [Verwaltung](administration.html).

## Den Quellcode erhalten

Den Quellcode gibt es unter [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), lizenziert unter der GNU AGPL v3 oder später.

## Nearby (experimentell)

Nearby ist in der Beta und standardmäßig an. Zum Ausschalten setze `"nearby": {"enabled": false}` in der Serverkonfiguration und starte den Server neu. Einzelne Personen können es auch in der lokalen Übertragung ausschalten. Onion-Dienste bieten Nearby nie an.
