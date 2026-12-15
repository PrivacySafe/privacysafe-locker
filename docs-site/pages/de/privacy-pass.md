<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Anonyme Upload-Autorisierung
description: Wie Locker Uploads erlaubt, ohne dass deine Zugangsdaten jemals deine verschlüsselten Dateien begleiten.

Wo das Erstellen von Lockern einen Zugang erfordert, nutzt Locker eine anonyme Upload-Autorisierung. Deine Zugangsdaten begleiten nie deine verschlüsselten Dateien: Ein Dienst prüft deinen Zugang, ein getrennter Dienst speichert deine Locker.

## So funktioniert es

- **Ein Token holen:** Dein Gerät weist deinen Zugang beim Autorisierungsdienst nach. Der prüft dein Kontingent, belastet es und signiert ein Token für einen Upload. Die Signatur ist blind: Der Autorisierungsdienst sieht nie das Token, das er signiert hat.
- **Hochladen:** Dein Gerät lädt den verschlüsselten Locker mit diesem Token hoch. Der Speicherdienst prüft das Token und nimmt es nur einmal an. Dein Zugangscode, deine Sitzung und andere Zugangsdaten erreichen ihn nie.
- **Alle gleich:** Alle bekommen Tokens in denselben wenigen Größenklassen, signiert mit denselben Schlüsseln, die alle fünf Minuten wechseln. Ein Token verrät nicht, wem es gehört.
- **Nichts, was sie verbindet:** Locker speichert nicht, welches Token an wen ging oder welcher Upload es benutzt hat. Verbrauchte Tokens werden nur im Arbeitsspeicher gemerkt, bis ihre fünf Minuten vorbei sind.

## Was sie schützt und was nicht

- **Sie schützt, von welchem Zugang ein Upload kommt.** Der Dienst, der deine Locker speichert, kann es nicht erkennen, und nichts, was er speichert, verbindet deinen Zugang mit deinen Dateien.
- **Sie verbirgt weder deine Netzwerkadresse noch die Uhrzeit.** Server sehen weiterhin Verbindungen. Wer den Dienst oder dein Netz beobachtet, kann einen Upload einem kurz vorher ausgegebenen Token zuordnen. Nutze Tor, um deine Adresse zu verbergen.
- **Bereits ausgegebene Tokens lassen sich nicht einzeln widerrufen.** Wenn der Zugang endet, gibt es sofort keine neuen Tokens mehr. Bereits ausgegebene laufen innerhalb von fünf Minuten ab. Geteilte Locker sind nicht betroffen.
- **Sie erlaubt Uploads; sie verschlüsselt deine Dateien nicht.** Die Dateiverschlüsselung ist getrennt und nutzt Schlüssel, die auf deinem Gerät entstehen. Die Token-Signaturen nutzen RSA mit 4096 Bit, das ein großer Quantencomputer brechen könnte. Das würde nur erlauben, mehr als das Kontingent hochzuladen, nie deine Dateien zu lesen. Siehe [Quantenresistenz](quantum.html).

## Wann sie genutzt wird

Wo das Erstellen von Lockern einen Zugang erfordert, nutzt jeder Upload sie. Es gibt keinen Ausweg, der deinen Zugang mit einem Upload mitschickt: Bekommt Locker kein Token, stoppt der Upload. Server ohne Zugangspflicht haben nichts zu autorisieren.

## Technische Details

Locker setzt die anonyme Upload-Autorisierung mit den Privacy-Pass-Standards der IETF um (RFC 9576, RFC 9577 und RFC 9578, mit blinden RSA-Signaturen nach RFC 9474), mit 4096-Bit-Schlüsseln und einer in Locker enthaltenen Implementierung. Wegen der längeren Schlüssel funktionieren seine Tokens nicht mit anderer Privacy-Pass-Software. Siehe auch [Was der Server speichert](what-the-server-keeps.html).
