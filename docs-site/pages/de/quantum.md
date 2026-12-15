<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Quantenresistenz
description: Warum die Verschlüsselung gespeicherter Dateien Quantenangriffen standhält, wie sich Verbindungen unterscheiden und wie du eine Passphrase wählst.

Locker nutzt für gespeicherte Dateien **quantenresistente** Verschlüsselung. Dateischlüssel hängen nie von Public-Key-Kryptografie ab, die Quantencomputer brechen könnten.

## Deine Dateien: nur symmetrische Schlüssel

Jeder Locker nutzt AES-256-GCM. Locker leitet seine Verschlüsselungsschlüssel mit HKDF-SHA-512 aus einem zufälligen 256-Bit-Geheimnis ab, das auf deinem Gerät entsteht. Dieses Geheimnis nutzt nie einen Public-Key-Austausch. Beim Standard-Teilen reist es nach `#` im Link und erreicht den Server nie.

- **Grovers Algorithmus** beschleunigt das Raten symmetrischer Schlüssel und halbiert ihre effektive Stärke ungefähr. Ein 256-Bit-Schlüssel behält etwa 128 Bit, weit jenseits praktischer Angriffe.
- **Shors Algorithmus** bricht RSA und Schlüsselaustausch mit elliptischen Kurven. Locker nutzt keines davon für Dateischlüssel, gespeicherte Locker hängen also nicht von diesen Algorithmen ab.

## Verbindungen: hybrider Schlüsselaustausch, wo unterstützt

HTTPS schützt die Verbindung zum Server. Web-Zertifikate belegen die Identität des Servers, sind aber noch nicht Post-Quanten-sicher. Locker verlässt sich beim Schutz von Dateien nicht auf gitterbasierte Kryptografie, weil es jüngst Versuche gab, sie zu brechen oder zu schwächen. Wie [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) es ausdrückt: „the new post-quantum lattice-based algorithms are easier targets.“ AES-256-GCM schützt deine Dateien mit einem Schlüssel, der die Verbindung zum Server nie passiert.

Unter [Stärken des Locker-Ansatzes](strengths.html) erfährst du, wie sein Design mit besser werdenden Angriffen umgeht, auch mit schnellerem Faktorisieren.

## Wo es auf dich ankommt: Passphrasen

Die Länge der Passphrase zählt, mit oder ohne Quantencomputer. Wer einen Link nur mit Passphrase hat, kann versuchen, eine kurze Passphrase offline zu erraten. Nutze für sensible Dateien Link und Passphrase oder eine längere erzeugte Phrase.

Quantenresistent, nicht quantensicher. Niemand kann jeden künftigen Forschungsdurchbruch vorhersagen.
