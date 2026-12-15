<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Stärken des Locker-Ansatzes
description: Wie das Design von Locker Dateien schützt, während Rechenleistung und kryptografische Angriffe besser werden.

Locker soll gespeicherte Dateien vor Fortschritten der Rechentechnik schützen, auch vor maschinellem Lernen und künftigen Quantencomputern.

## Deine Schlüssel bleiben bei dir

Locker verschlüsselt Dateien und Notizen vor dem Hochladen auf deinem Gerät. In Standard-Links folgt der Schlüssel auf `#` und erreicht den Server nie. Der Server kann die gespeicherten Inhalte nicht entschlüsseln, selbst wenn jemand seine Kopie bekommt. Siehe [Was der Server speichert](what-the-server-keeps.html).

## Nichts, was Faktorisierung brechen könnte

Angriffe auf RSA werden schneller. Im September 2026 steuerte ein KI-Assistent bis zu 2.048 GPUs, um RSA-896 zu faktorisieren, eine Challenge-Zahl mit 270 Stellen. Das geschah 16 Tage nach dem vorherigen Rekord, der eine sechsjährige Pause beendet hatte. Keines der Ergebnisse bedroht 2048-Bit-Schlüssel oder nutzt einen neuen Algorithmus. Sie zeigen, wie KI die Kosten bestehender Angriffe senken kann.

Locker nutzt kein RSA für die Dateiverschlüsselung. Dateien, Notizen und der Zugangsschutz nutzen AES-256-GCM, HKDF, PBKDF2 und SHA-2. Schnelleres Faktorisieren bricht diese symmetrischen Schutzmechanismen nicht direkt.

## Bereit für Quantencomputer

- **Shors Algorithmus** würde RSA und elliptische Kurven brechen. Locker nutzt keines davon für Dateischlüssel.
- **Grovers Algorithmus** halbiert die effektive Stärke symmetrischer Schlüssel ungefähr. Ein 256-Bit-Schlüssel behält etwa 128 Bit, weit jenseits praktischer Angriffe.
- **Verbindungen** nutzen HTTPS. AES-256-GCM verschlüsselt Dateien auf deinem Gerät, bevor sie unterwegs sind. Der Schutz ihres Inhalts hängt nicht vom Schlüsselaustausch der Verbindung ab.

Details unter [Quantenresistenz](quantum.html). Wie der Rest des Webs nutzt Locker noch Zertifikate und Softwaresignaturen auf Basis von RSA oder elliptischen Kurven, bis Post-Quanten-Versionen verfügbar sind. Das Installationsprogramm hält sie aktuell. Quantenresistent, nicht quantensicher.
