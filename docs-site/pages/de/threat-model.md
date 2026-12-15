<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Das Bedrohungsmodell
description: Vor wem Locker dich schützt, was diese Personen sehen können und wo der Schutz endet.

Erfahre, vor wem Locker dich schützt und wo dieser Schutz endet.

## Jemand, der das Netzwerk beobachtet

Dazu gehören dein Internetanbieter, der Betreiber des WLANs und alle, die das Netzwerk beobachten. **Sie sehen,** dass du einen Locker-Server nutzt und ungefähr, wie viele Daten fließen. **Sie sehen nicht,** was du teilst, dank HTTPS und Verschlüsselung auf deinem Gerät. Der Link-Schlüssel erreicht den Server nie. Tor kann das Ziel vor lokalen Beobachtern verbergen.

## Der Serverbetreiber, oder wer in den Server eindringt

**Sie sehen** verschlüsselte Locker, genaue verschlüsselte Größen, Ablaufzeiten und Öffnungszahlen. Beim Bearbeiten von Anfragen sehen sie auch IP-Adressen und Zeiten. Keine Aufzeichnung auf der Festplatte verknüpft Zugangscodes mit Lockern. Sie können Locker löschen oder den Dienst verweigern, Inhalte aber ohne Schlüssel nicht entschlüsseln. **Die Grenze:** Der Betreiber bestimmt das JavaScript, das an deinen Browser geht, und könnte es bei einem späteren Besuch ändern. Die installierte Erweiterung und der öffentliche Quellcode verringern dieses Risiko. Keine Web-App beseitigt es ganz.

## Nearby-Übertragungen

Geräte koppeln sich über QR-Codes statt über einen Server. Nach dem Koppeln kann das andere Gerät deine Netzwerkadresse, Dateinamen und -größen sehen. Netzwerke sehen Zeitpunkte und Datenmengen. Halte Kopplungscodes privat. Ein VPN verbirgt vielleicht nicht jede Adresse. Nearby ist kein Tor- oder I2P-Transport. Nutze Tor oder Kameracodes, wenn dir das wichtig ist.

## Der Hoster

Der Host sieht, was der Serverbetreiber sieht, plus alle Netzwerkaufzeichnungen, die er führt. Locker schaltet Zugriffsprotokolle in seinen Webserver-Einstellungen aus. Prüfe die Einstellungen deines Hosting-Anbieters getrennt.

## Die Website, die Zugang vergibt

Die Website, die Zugänge vergibt, etwa der Shop von Ivy Cyber oder eine Website mit dem WordPress-Plugin, kann Einladungen erstellen. Sie kann nur die Zugänge prüfen, im Plan ändern oder beenden, die sie selbst erstellt hat. Sie führt eigene Aufzeichnungen. **Sie kann nicht** Locker hochladen, öffnen, auflisten oder löschen oder Links oder Schlüssel sehen. Siehe [WordPress-Plugin](wordpress-plugin.html).

## Jemand, der deinen Zugang kennt

Wer deinen Zugangscode und deine Zugangswörter oder -Emojis hat, könnte dein Kontingent nutzen, um Locker zu erstellen. **Mit diesem Zugang kann er** keinen Locker öffnen. Beende den Zugang mit deinem Widerrufscode, wähle mit deiner Wiederherstellungsphrase neue Zugangswörter oder -Emojis oder kontaktiere den Support mit deinem Zugangscode.

## Jemand mit dem Link eines Lockers

**Mit einem Standard-Link können sie** diesen Locker öffnen, weil der Link den Schlüssel enthält. Andere Modi verlangen zusätzlich eine Passphrase oder einen separaten Schlüssel. Teile Links nur mit dem Empfänger. Erwäge eine Öffnungsgrenze oder Einmal ansehen. **Sie können** den Link nicht nutzen, um einen anderen Locker zu öffnen.

## Jemand mit einem Nur-Passphrase-Link

**Sie können** verschlüsselte Daten herunterladen und die Passphrase offline erraten. scrypt macht jeden Versuch teuer. Acht oder mehr erzeugte Wörter (88 Bit bei acht Wörtern) machen Raten unpraktikabel. Vier Wörter allein nicht.

## Jemand neben dir

**Sie sehen vielleicht** deinen Bildschirm. Locker verbirgt Schlüssel, QR-Codes und Passphrasen, bis du sie anzeigst, und verbirgt sie beim App-Wechsel wieder. Vergleicht bei Nearby alle acht Emojis persönlich auf beiden Bildschirmen. Eine Übereinstimmung belegt nicht die Identität der anderen Person.

## Jemand mit deinem Gerät

Locker speichert keine Inhalte oder Dateischlüssel. Browser und Betriebssysteme können eigene Daten behalten. Dein Gerät behält einen Schlüssel nur zum Löschen für die Locker, die es erstellt hat, und deinen Zugangscode, wenn du ihn speichern lässt.

## Jemand, der etwas Schädliches hochlädt

Der Server kann Locker-Inhalte nicht lesen. Dateien, die Code ausführen können, gibt es nur zum Herunterladen, mit Warnung. Jeder kann einen Locker mit seinem Code auf der Missbrauchsseite des Betreibers melden. Der Code kann den Locker nicht öffnen.

## Außerhalb des Modells

Der Schutz umfasst keine Schadsoftware, kompromittierten Browser, Datenaufbewahrung durch das System und keine privilegierte Bildschirmaufnahme. Empfänger können speichern, was du sendest. Das gehört zum Teilen dazu.
