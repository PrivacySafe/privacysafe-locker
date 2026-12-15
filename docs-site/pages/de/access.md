<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Dein Zugangscode
menu: Zugang
description: Richte deinen Locker-Zugang ein, stelle ihn wieder her oder beende ihn. Infos zu Einladungen, Zugangswörtern oder -Emojis, Wiederherstellungsphrasen und Support.

Um einen Locker zu öffnen, brauchst du nie einen Zugangscode. Manche Server verlangen einen, um Locker zu **erstellen**. Keine Konten, E-Mails oder Passwörter.

Füge Codes einfach so ein, wie sie sind. Groß- und Kleinschreibung, Leerzeichen und Bindestriche spielen keine Rolle.

Neu bei Locker? **{{ui:agSeePlans}}** zeigt die verfügbaren Pläne. Kaufe einen Plan oder erhalte Zugang über deine Organisation. Du bekommst eine E-Mail mit einem einmaligen Einrichtungslink.

## Zugang mit einer Einladung einrichten

1. Öffne deinen Einrichtungslink und wähle **{{ui:agContinue}}**. Das Öffnen allein ändert nichts. Oder wähle **{{ui:agHaveInvite}}** und füge deine Einladung ein.
2. Wähle **{{ui:agWords}}** oder **{{ui:agEmojis}}**. Eine zweite Prüfung schützt zusätzlich.
3. Speichere deinen **Zugangscode** (`PSF-XXXX-XXXX-XXXX`), vier Zugangswörter oder -Emojis und deinen **Widerrufscode** (`PSR-…`). Du siehst sie nur einmal.
4. Wähle **{{ui:agSaved}}**, um deinen Zugang zu aktivieren.

Einladungen funktionieren einmal und laufen nach einer festen Zeit ab (standardmäßig 7 Tage). Dein Zugang hat kein Ablaufdatum. Er gilt, bis du oder der Support ihn beenden. Bricht die Einrichtung vorher ab, bitte um eine neue Einladung. Die alte lässt sich nicht erneut verwenden.

## Deine Wiederherstellungsphrase

Danach bietet Locker eine Wiederherstellungsphrase aus 24 Wörtern an, erzeugt auf deinem Gerät. Sie ist optional (**{{ui:rcSkip}}**) und nur während der Einrichtung verfügbar. Nutze sie, wenn du deinen Zugangscode oder deine Zugangswörter oder -Emojis verlierst.

- Wird **einmal** angezeigt. Locker speichert die Wörter nie. Auch der Support kann sie nicht sehen.
- Schreib die Wörter der Reihe nach auf und halte sie privat. Wer sie hat, kann deinen Zugang übernehmen.
- Locker fragt vier Wörter ab, um deine Abschrift zu prüfen.

Die Phrase enthält 256 zufällige Bits. Raten ist damit selbst für Quantencomputer unpraktikabel. Locker behält nur einen Einweg-Fingerabdruck.

## Deinen Zugang wiederherstellen

Wähle auf dem Zugangsbildschirm **{{ui:rcUse}}** und gib deine 24 Wörter ein. Locker prüft auf deinem Gerät auf Tippfehler. Wähle neue Zugangswörter oder -Emojis. Zugangscode und Plan bleiben gleich, Sitzungen auf anderen Geräten enden.

Für deine Privatsphäre werden Zugang und Abrechnung getrennt verwaltet. Ein Widerruf beendet die Abrechnung nicht. Wende dich an den Support, um die Abrechnung zu beenden oder neuen Zugang anzufragen.

## Den Zugang auf jedem Gerät öffnen

Gib deinen Zugangscode ein. Wähle dann deine vier Zugangswörter oder -Emojis aus jedem Raster mit 32 Feldern. **{{ui:agRemember}}** (standardmäßig aus) speichert nur deinen Zugangscode.

Locker verrät nicht, welcher Teil falsch ist. Nach fünf Fehlversuchen pausiert der Zugang für 15 Minuten. Weitere Versuche können zu längeren Pausen führen.

## Deinen Zugang selbst beenden

Wähle auf dem Zugangsbildschirm **{{ui:rvLink}}**. Gib deinen Widerrufscode ein und bestätige. Dein Zugang endet sofort und endgültig. Geteilte Dateien sind nicht betroffen. Dieser Code kann den Zugang nur beenden, nie öffnen. Bewahre ihn getrennt von deinen Zugangswörtern oder -Emojis auf.

Zugang und Abrechnung sind zu deinem Schutz getrennt. Locker benachrichtigt weder Support noch Abrechnung. **Ein Widerruf beendet die Abrechnung nicht**. Schreib danach dem Support, um Ersatzzugang anzufordern oder die Abrechnung zu beenden.

## Wenn jemand deine Zugangswörter oder -Emojis kennt

Nutze deine Wiederherstellungsphrase, um neue Zugangswörter oder -Emojis zu wählen. Dabei enden Sitzungen auf deinen anderen Geräten. Du kannst den Zugang auch widerrufen oder den Support kontaktieren (**{{ui:stSupport}}** in **{{ui:settings}}**; support@ivycyber.com für Ivy Cyber). Dein Zugangscode allein öffnet nichts, du kannst ihn also dem Support geben.

Der Support kümmert sich außerhalb der App auch um Pläne, Verlängerungen, Kündigungen und Erstattungen. Der Zugang gilt, bis du oder der Support ihn beenden.

## Wie stark ist das?

4 aus 32 zu wählen ergibt etwa 15 Bit Stärke pro Prüfung, allein ist das schwach. Pausen und Grenzen bremsen Online-Raten. Jemand könnte Pausen aber auch absichtlich auslösen und deinen Zugang zeitweise blockieren. Füge für sensible Arbeit eine zweite Prüfung hinzu.

## Zugang ist kein Dateizugriff

Mit deinem Zugangscode erstellst du Locker. Er öffnet nie Dateien, auch nicht deine eigenen. Das können nur der Link des Lockers und eine eventuelle Passphrase. Siehe [Sicherheit](security.html).
