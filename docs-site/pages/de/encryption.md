<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: So funktioniert die Verschlüsselung
menu: So funktioniert die Verschlüsselung
description: Locker-Verschlüsselung im Detail: Link-Geheimnisse, Schlüsselableitung, PLK3-Format, Auffüllung und Passphrasen.

Diese Details brauchst du nicht, um Locker zu nutzen. Sie sind für alle da, die prüfen wollen, wie es funktioniert. Der Verschlüsselungscode steht in `client/js/encryption.js`. Die Erweiterung nutzt eine identische Kopie, was ein Test bestätigt. AES-256-GCM, HKDF und SHA-2 nutzen die **Web Crypto** deines Browsers. Locker implementiert scrypt (RFC 7914) selbst, weil Web Crypto es nicht bietet. Es wird keine Krypto-Bibliothek von Dritten verwendet.

## Das Geheimnis im Link

Locker erzeugt mit dem sicheren Zufallsgenerator des Systems ein frisches **256-Bit-Geheimnis**. Es nutzt einen 43 Zeichen langen base64url-Wert nach `#` und ein Namensraum-Präfix für den UTC-Tag:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Browser senden den Teil nach `#` nicht mit Webanfragen, er erreicht also weder den Server noch seine Protokolle. Verlauf, Erweiterungen, die Zwischenablage und Apps, in die du ihn einfügst, können ihn trotzdem behalten. Locker entfernt ihn beim Öffnen aus der Adressleiste. Kopien an anderen Stellen bleiben.

## Zwei Werte aus einem Geheimnis

**HKDF-SHA-512**, Salt "PrivacySafe Locker PLK3 key derivation" plus ein NUL und der Namensraum, mit einem eigenen Label pro Ergebnis:

| Ergebnis | Label | Größe | Zweck |
|---|---|---|---|
| Öffentliche Speicherkennung | "public storage identifier" | 128 Bit | Den Locker auf dem Server benennen |
| Dateischlüssel | "file-encryption AES-256-GCM" | 256 Bit | Ver- und Entschlüsseln |

Die Kennung verrät den Schlüssel nicht.

## Das Dateiformat (PLK3)

1. Ein **24-Byte-Header**: `PLK3`, die Datensatzgröße (1 MB), die Länge der Metadaten, ein zufälliges 8-Byte-**Nonce-Präfix** und die Anzahl der Datensätze.
2. **Verschlüsselte Metadaten**: Name, Typ, echte Größe, aufgefüllte Größe.
3. **Verschlüsselte Datensätze**: die aufgefüllte Datei in 1-MB-Stücken.

Jedes Teil wird mit **AES-256-GCM** verschlüsselt:

- **Nonce:** das 8-Byte-Präfix plus die Datensatznummer. Schlüssel sind pro Locker einzigartig, daher wiederholt sich ein Nonce unter einem Schlüssel nie.
- **Authentifizierte Daten:** der Header plus die Datensatznummer. Ändern, Umordnen, Entfernen oder Hinzufügen von Datensätzen oder ein geänderter Header lässt die Entschlüsselung scheitern.
- **Tag:** 128 Bit pro Datensatz.

Datensätze erlauben das Streamen großer Dateien und erkennen Schäden beim ersten ungültigen Datensatz. Die vollständige Spezifikation steht in CRYPTOGRAPHY.md im Quellcode, geprüft mit einem unabhängigen Entschlüsseler.

## Größen verbergen

**Dateigröße:** Locker füllt Dateien mit Nullen auf mindestens 256 KiB auf, danach auf eine von acht Größenklassen pro Verdopplung (bis zu 12,5 % Aufschlag über dem Minimum). Die Auffüllung ist verschlüsselt und authentifiziert. Sie wird nie verkleinert, um in eine Grenze zu passen. **Metadaten:** immer 4.096 Byte vor der Verschlüsselung. Datensätze nutzen Blöcke von 1 MiB.

## Passphrasen

Gestärkt mit **scrypt** (N = 2^17, r = 8, p = 1; 128 MB pro Versuch).

- **Link und Passphrase:** Das Link-Geheimnis liefert das scrypt-Salt (Bezeichnung „passphrase salt“). Locker leitet den Schlüssel aus beiden Geheimnissen ab (Bezeichnung „file-encryption AES-256-GCM with passphrase“). Der Empfänger gibt die Passphrase vor dem Herunterladen ein.
- **Nur Passphrase:** Der Link enthält einen zufälligen Verweis und das Salt, aber keinen Schlüssel. Der Schutz hängt ganz von der Passphrase ab. Vier Wörter oder Emojis allein schützen schwach gegen Offline-Raten. Du musst dieses Risiko bestätigen, um den Modus zu nutzen. Besser ist Link und Passphrase.

Locker ignoriert in Passphrasen Groß- und Kleinschreibung, Leerzeichen und Satzzeichen. Es speichert oder sendet sie nie.

## Den Schlüssel separat senden

Teile einen Link ohne sein Geheimnis und das 43-stellige Geheimnis getrennt. Der Browser des Empfängers prüft vor dem Herunterladen, ob der Schlüssel zum Locker passt.

## Kurzlinks

Ein Kurzcode verweist auf die öffentliche Kennung. Das Geheimnis bleibt bei der Weiterleitung nach `#` und erreicht den Server nie.

## Auf der Seite des Empfängers

Der Browser des Empfängers leitet den Schlüssel ab, lädt den Locker herunter und prüft den Header und jeden Datensatz. Er zeigt oder speichert die Datei erst, wenn alle Prüfungen bestanden sind. Dateien, die Code ausführen können, gibt es nur zum Herunterladen, sie werden nie in der Seite geöffnet.

## Warum es Quantencomputern standhält

Gespeicherte Locker schützt nur symmetrische Kryptografie (AES-256-GCM, HKDF-SHA-512, scrypt, SHA-2). Dateischlüssel nutzen nie einen Public-Key-Austausch, den Quantencomputer brechen könnten. Grovers Algorithmus lässt AES-256 etwa 128 Bit Stärke. Das schützt gespeicherte Dateien vor Angriffen nach dem Muster „jetzt aufzeichnen, später entschlüsseln“. HTTPS oder Tor schützt die Verbindung getrennt davon. Eine schwache Passphrase bleibt schwach.

## Lokale Übertragung

**Nearby (Beta):** WebRTC (DTLS) und AES-256-GCM-Datensätze für jede Richtung nutzen Schlüssel, die aus privaten Kopplungscodes abgeleitet sind. Beide Personen bestätigen acht übereinstimmende Emojis, bevor Dateiangaben gesendet werden. Netzwerkadressen können sichtbar sein. **Kameracodes:** AES-256-GCM nutzt einen Schlüssel, der aus den Wörtern (standardmäßig vier, bis zu 24) mit PBKDF2-SHA-256 (600.000 Runden) abgeleitet wird. Aufgenommene Codes erlauben Offline-Raten. Der erweiterte Modus nutzt einen separaten privaten 256-Bit-Schlüssel als QR-Code. Siehe [Lokale Übertragung](local-transfer.html).
