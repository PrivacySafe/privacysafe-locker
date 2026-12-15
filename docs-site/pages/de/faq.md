<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Häufige Fragen
menu: FAQ
description: Kurze Antworten zu Zugang, Links, Passphrasen, Grenzen, Handys, Tor und Privatsphäre.

## Locker benutzen

### Brauche ich ein Konto?

Nein. Jeder kann einen Locker ohne Konto öffnen. Auf Servern, die zum Erstellen von Lockern einen Zugang verlangen, nutzt du einen Zugangscode und vier Zugangswörter oder -Emojis. Du kannst auch eine optionale Wiederherstellungsphrase einrichten. Keine E-Mail, kein Passwort. Siehe [Zugang](access.html).

### Wie bekomme ich Zugang?

Wähle **{{ui:agSeePlans}}** und such dir einen Plan aus oder frag den Betreiber deines Lockers. Du bekommst eine Einrichtungs-E-Mail. Öffne den Link und wähle **{{ui:agContinue}}** oder wähle **{{ui:agHaveInvite}}** und füge deine Einladung ein. Siehe [Erste Schritte](get-started.html#get-access).

### Kann ich meinen Plan ändern?

Ja. Gib dem Support deinen **{{ui:refLabel}}** aus **{{ui:settings}}**. Der Code allein öffnet nichts, du kannst ihn also gefahrlos dem Support geben. Siehe [Pläne](plans.html).

### Kann ich meinen Zugang selbst beenden?

Ja, jederzeit. Nutze den Widerrufscode aus der Einrichtung. Wähle **{{ui:rvLink}}** auf dem Zugangsbildschirm. Der Widerruf wirkt sofort und endgültig. Geteilte Dateien sind nicht betroffen. Ein Widerruf beendet die Abrechnung nicht. Dafür wende dich an den Support. Siehe [Zugang](access.html).

### Wer kann einen Locker öffnen, den ich sende?

Jeder mit dem vollständigen Link. Eine Passphrase oder ein separater Schlüssel fügt ein weiteres Geheimnis hinzu. Erwäge **{{ui:loViewOnce}}**. Siehe [Teilen](sharing.html).

### Wie lange besteht ein Locker?

Bis zum Ablauf oder bis die Öffnungsgrenze erreicht ist. Beides legst du fest, wenn du **{{ui:lockIt}}** wählst. Locker löscht dann die verschlüsselten Daten.

### Kann ich einen Locker früher löschen?

Ja. Wähle auf dem Gerät, das ihn erstellt hat, **{{ui:deleteNow}}** unter **{{ui:more}}**.

### Wie groß darf eine Datei sein?

Standardmäßig 100 MB. Deine Grenze steht auf dem Startbildschirm. Siehe [Pläne](plans.html).

### Ist es sicher, den Link per Chat-App zu senden?

Linkvorschauen verbrauchen keine Öffnung. Die verschlüsselte Datei wird erst heruntergeladen, wenn jemand **{{ui:openBtn}}** wählt. Wer den Chat liest, sieht den Link trotzdem. Füge für sensible Dateien eine Passphrase hinzu und sende sie getrennt.

### Was, wenn ich den Link verliere oder die Passphrase vergesse?

Der Server erhält nie die Schlüssel oder Passphrasen von Links, darum kann niemand sie für dich wiederherstellen. Erstelle einen neuen Locker.

### Funktioniert es auf meinem Telefon?

Ja. Nutze einen beliebigen modernen Handybrowser, ohne etwas zu installieren. Zum Scannen von Kameracodes brauchst du einen Browser mit QR-Leser, etwa Chrome auf Android.

### Kann ich es in einer anderen Sprache oder hell oder dunkel nutzen?

Ja. Wähle über die Weltkugel in der Kopfzeile eine von 17 Sprachen. Locker folgt standardmäßig dem Design deines Geräts. Wähle Hell oder Dunkel unter **{{ui:thAppearance}}** in **{{ui:settings}}**. Siehe [Sprachen und Barrierefreiheit](languages-accessibility.html).

## Datenschutz und Sicherheit

### Können PrivacySafe oder der Server meine Dateien lesen?

Nein. Locker verschlüsselt Dateien auf deinem Gerät. In einem Standard-Link folgt der Schlüssel auf `#`, und diesen Teil senden Browser nicht an den Server. Siehe [So funktioniert die Verschlüsselung](encryption.html).

### Was weiß der Server über mich?

So wenig wie möglich. Die Anwendung speichert keine Namen, E-Mails, Konten oder IP-Adressen. Sie speichert verschlüsselte Locker, gerundete Größen und Ablaufzeiten. Siehe [Privatsphäre](privacy.html).

### Könnte jemand den Link eines Lockers erraten?

Ein Standard-Link enthält ein zufälliges 256-Bit-Geheimnis, Raten ist damit unpraktikabel. Links nur mit Passphrase sind so stark wie ihre Passphrase.

### Ist Locker vor künftigen Quantencomputern sicher?

Gespeicherte Dateien nutzen symmetrische Verschlüsselung (AES-256). Ihre Schlüssel nutzen nie einen Public-Key-Austausch. Das ist darauf ausgelegt, Quantenangriffen standzuhalten. Eine schwache Passphrase bleibt schwach.

### Funktioniert Locker über Tor?

Ja, auch über Onion-Adressen. Tor Browser blockiert Nearby; Kameracodes und normale Locker funktionieren.

### Öffnet mein Zugang meine Dateien?

Nein. Mit deinem Zugangscode und deinen Zugangswörtern oder -Emojis erstellst du Locker. Um einen zu öffnen, brauchst du seinen Link und eine eventuelle Passphrase.

### Was tun, wenn jemand meine Zugangswörter oder -Emojis kennt?

Wähle mit deiner Wiederherstellungsphrase neue, beende deinen Zugang mit deinem Widerrufscode, oder wende dich mit deinem Zugangscode an den Support. Nichts davon öffnet einen Locker. Für deine Privatsphäre werden Zugang und Abrechnung getrennt verwaltet. Ein Widerruf beendet die Abrechnung nicht. Wende dich an den Support, um die Abrechnung zu beenden oder neuen Zugang anzufragen.

## Locker betreiben

### Ist Locker freie Software?

Ja. PrivacySafe Locker ist zu 100 % Freie/Libre und Open-Source-Software (FLOSS), lizenziert unter der GNU AGPL Version 3 oder später. Siehe [Lizenz](license.html).

### Kann ich meinen eigenen Locker betreiben?

Ja. Siehe [Selbst hosten](self-hosting.html) und [Verwaltung](administration.html).

### Wo melde ich ein Problem?

Fehler unter [psafe.ly/bugs](https://psafe.ly/bugs); Sicherheitsprobleme vertraulich an security@privacysafe.net. Füge nie den Link, Schlüssel oder die Passphrase eines Lockers bei.
