<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Sicherheit
description: Wie Locker deine Daten verschlüsselt, was ein Zugang kann und wo die Sicherheit einer Web-App endet.

## Verschlüsselung

- **Auf deinem Gerät:** Locker teilt Dateien in Blöcke und verschlüsselt jeden mit **AES-256-GCM**. Standard-Links leiten Schlüssel mit **HKDF-SHA-512** aus einem frischen 256-Bit-Geheimnis ab. Andere Modi leiten Schlüssel aus ihren jeweils nötigen Geheimnissen ab. Locker erkennt Manipulationen an jedem Block.
- **Passphrasen** nutzen auf deinem Gerät **scrypt** (128 MB pro Versuch).
- **Größen:** Die Auffüllung verbirgt die genaue Größe kleiner Dateien.
- Der Server prüft, ob hochgeladene Daten das erwartete Format eines verschlüsselten Lockers haben. Was darin steht, kann er nicht lesen, weil er keinen Schlüssel hat.

## Schutzebenen

Mehrere unabhängige Schichten schützen deine Dateien, vom zufälligen Schlüssel auf deinem Gerät bis zur Netzwerkverbindung. Das Diagramm unten nutzt Grün für den Dateischutz, Blau für die begrenzten Aufzeichnungen des Servers und Orange für Übertragungen und Verbindungen.

## Zugang ist kein Dateizugriff

Diese vier Teile bleiben getrennt:

| Teil | Kann | Kann nie |
|---|---|---|
| Das WordPress-Plugin | Einladungen erstellen; nur selbst erstellten Zugang prüfen, im Plan ändern oder beenden | Locker hochladen, öffnen, auflisten oder löschen, Links oder Schlüssel sehen oder anderen Zugang sehen |
| Der Autorisierungsdienst | Zugang und Kontingente prüfen, geblendete Upload-Tokens signieren | Uploads, Locker oder die von ihm signierten Tokens sehen |
| Der Speicherdienst | Uploads mit einem anonymen Token annehmen, verschlüsselte Daten speichern | Zugangscodes erhalten; Dateischlüssel empfangen, erzeugen oder halten; Zugang mit Dateien verbinden |
| Dein Browser | Schlüssel erzeugen, ver- und entschlüsseln | Zugang oder Einladungen als Schlüssel verwenden |

Wer die Adresse eines Lockers hat, kann seine **verschlüsselten** Daten herunterladen. Zum Öffnen braucht es die Geheimnisse seiner Teilungsart: den Link-Schlüssel, einen separaten Schlüssel oder eine Passphrase. Tests versuchen, einen Locker mit einem gestohlenen Provisioning-Token, Zugangswörtern, Einladungen, Widerrufscodes und den Schlüsseln anderer Locker zu öffnen. Keiner gelingt.

## Quantenresistenz

Details unter [Quantenresistenz](quantum.html). Locker nutzt für gespeicherte Dateien symmetrische Kryptografie (AES-256, HKDF, scrypt, SHA-2). Dateischlüssel nutzen nie einen Public-Key-Austausch. Dieses Design hilft gegen Angriffe nach dem Muster „jetzt sammeln, später entschlüsseln“ durch künftige Quantencomputer.

## Was keine Web-App versprechen kann

- **Ausgelieferter Code.** Der Serverbetreiber bestimmt das JavaScript, das er ausliefert, und könnte es ändern, um bei künftigen Besuchen mitzulesen, was du eingibst. Öffentlicher Quellcode lässt sich prüfen. Die [Browsererweiterung](extension.html) führt ihren eigenen mitgelieferten Code aus.
- **Empfänger** können Kopien deiner Inhalte oder Links behalten.
- **Dein Gerät:** Schadsoftware oder kompromittierte Browser sehen, was du siehst.

## Ein Problem melden

Melde Sicherheitsprobleme vertraulich mit dem veröffentlichten GPG-Schlüssel an security@privacysafe.net.
