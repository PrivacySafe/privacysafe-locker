<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Einen Locker teilen
menu: Teilen
description: Wähle, wie du einen Locker teilst: Links, Kurzlinks, QR-Codes, Passphrasen, separate Schlüssel und Einmal ansehen.

## Einen Locker-Link teilen

Ein Standard-Link sieht aus wie `https://your-locker/#key`. Der Teil nach `#` ist der Schlüssel. Browser senden ihn nicht an den Server. Locker entfernt ihn beim Öffnen aus der Adressleiste. **Jeder mit dem vollständigen Link kann diesen Locker öffnen,** teile ihn also nur mit dem gewünschten Empfänger. Links nur mit Passphrase enthalten keinen Schlüssel.

## Kurzlinks

Kurzlinks sind standardmäßig an, sofern dein Betreiber sie nicht abgeschaltet hat. Du kannst sie für jeden Locker abwählen. Ein Kurzlink enthält nach `#` nur den Schlüssel und ist etwa halb so lang wie ein vollständiger Link. Der Server speichert die zufällige Kennung des Lockers und einen aus dem Schlüssel abgeleiteten Wert, aus dem sich der Schlüssel nicht zurückgewinnen lässt. Mit **{{ui:spSeparately}}** wird der Link ohne Schlüssel zu einer kurzen `/s/`-Adresse.

## QR-Codes

Wähle auf dem Fertig-Bildschirm **{{ui:shMoreWays}}** › **{{ui:qrBtn}}**, um den Link als QR-Code zu zeigen. Er bleibt unscharf, bis du darauf tippst.

## Eine Passphrase hinzufügen

Füge ein zweites Geheimnis hinzu und sende es getrennt, persönlich oder über eine andere App. Öffne im Abschließen-Schritt **{{ui:more}}** und wähle:

- **Link und Passphrase:** Beides ist nötig.
- **Nur Passphrase:** Der Link enthält keinen Schlüssel. Wer ihn hat, kann den verschlüsselten Locker herunterladen und die Passphrase offline erraten. Nutze 12 bis 24 erzeugte Wörter oder für sensible Dateien Link und Passphrase zusammen.

Locker nutzt scrypt, um jeden Rateversuch zu bremsen. Es kann deine Passphrase nicht wiederherstellen.

## Den Schlüssel getrennt senden

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** gibt dir einen Link ohne Schlüssel und den Schlüssel einzeln. Sende sie über verschiedene Kanäle. Keines von beiden öffnet den Locker allein.

## Lesezeichen

Wähle **{{ui:bmAdd}}**, um einen Locker in diesem Tab griffbereit zu halten und erneut zu teilen, mit Kopieren, Teilen, QR-Code und Entfernen. Lesezeichen werden nirgends gespeichert und verschwinden, wenn du den Tab schließt oder neu lädst. Um sie zu behalten, öffne die Lesezeichenliste und wähle **{{ui:bmExport}}**: eine verschlüsselte Datei, geschützt durch eine Passphrase, oder Klartext, den jeder nutzen kann, der die Datei bekommt. **{{ui:bmImport}}** holt sie zurück. Beides geschieht nur auf deinem Gerät; nichts wird hochgeladen.

## Einmal ansehen und Öffnungsgrenzen

Wähle **{{ui:loViewOnce}}** oder eine andere Öffnungsgrenze. Ein nicht verfügbarer Locker ist vielleicht abgelaufen, hat seine Grenze erreicht oder wurde gelöscht. Locker verrät nicht, wer ihn geöffnet hat. Bei der letzten Öffnung fordert es den Empfänger auf, eine Kopie zu speichern.

## Einen Locker früher löschen

Öffne den Locker auf dem Gerät, das ihn erstellt hat. Wähle **{{ui:vwDelete}}** unter **{{ui:more}}**. Wähle **{{ui:vwForgetBtn}}**, um nur den Löscheintrag zu entfernen.

## Kontaktkarten

Teile deinen Namen, dein Foto und deine Kontaktangaben in einem verschlüsselten Locker. Exporte (QR-Code, vCard, PDF und Bild) sind **nicht verschlüsselt**. Die Ausnahme ist **{{ui:exEnc}}**: durch eine Passphrase geschützt, auf deinem Gerät erstellt und mit Importieren wieder zu öffnen.
