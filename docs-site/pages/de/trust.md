<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Wem du vertrauen musst
description: Was Verschlüsselung schützt, warum Web-Apps Vertrauen brauchen und wie du dieses Vertrauen verringerst.

## Was die Verschlüsselung schützt

Locker verschlüsselt Dateien vor dem Hochladen auf deinem Gerät. Standard-Links tragen den Schlüssel nach `#`, und diesen Teil senden Browser nicht mit Webanfragen. Andere Modi verlangen einen separaten Schlüssel oder eine Passphrase. Wer gespeicherte verschlüsselte Daten kopiert, kann sie ohne das nötige Geheimnis trotzdem nicht lesen.

## Das eine, dem du noch vertraust

Verschlüsselung schützt dich nicht vor dem Code, der sie ausführt. Dein Browser lädt den Code der Website jedes Mal vom Server, wenn du Locker öffnest. Ein kompromittierter oder unter Druck gesetzter Server könnte einem einzelnen Besucher veränderten Code schicken, der dessen Schlüssel preisgibt, ohne dass es sonst jemand merkt. Das gilt für alle Verschlüsselungswerkzeuge, die als gewöhnliche Websites laufen, nicht nur für Locker.

## So verringerst du dieses Vertrauen

- **Nutze die Browsererweiterung.** Installierter Code ändert sich nicht, wenn sich die Website ändert. Ein Server kann ihn nicht für einen einzelnen Besuch austauschen. Siehe [Browsererweiterung](extension.html).
- **Betreibe deinen eigenen Locker.** Du kontrollierst den Server. Siehe [Selbst hosten](self-hosting.html).
- **Prüfe den Code.** Locker ist zu 100 % Freie/Libre und Open-Source-Software (FLOSS), unter der GNU AGPL v3 oder später. Jeder kann den öffentlichen Quellcode mit dem Code vergleichen, den ein Server ausliefert. Jede Version kommt mit SHA-256-Prüfsummen ihrer Pakete.
- **Nutze die Onion-Adresse**, wo verfügbar. Sie kommt für diese Adresse ohne öffentliche DNS-Abfragen und Zertifizierungsstellen aus. Dein Netzanbieter transportiert verschlüsselten Verkehr, sieht aber nicht, welchen Locker-Server du nutzt.

## Was Locker dagegen tut

Eine strenge Sicherheitsrichtlinie schützt jede Seite. Sie führt nur die eigenen Skripte von Locker aus, lädt nichts von anderen Websites und hat keinen Inline-Code. Das verhindert viele Code-Injection-Angriffe, aber nicht, dass ein Server seine eigenen Skripte absichtlich ändert. Siehe [Das Bedrohungsmodell](threat-model.html).
