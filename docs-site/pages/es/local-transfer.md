<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Transferencia local
description: Envía directamente a un dispositivo cercano o usa códigos de cámara sin red.

Envía directamente a un dispositivo que tengas al lado. Nada pasa por el servidor de Locker. La transferencia local envía el archivo original, incluidos los detalles ocultos de las fotos. Crea un Locker para quitar antes los metadatos compatibles.

## Nearby

Nearby (beta) está activado por defecto donde el servidor lo ofrece. Si lo prefieres, desactívalo en Transferencia local. Necesitas un navegador con lector QR y que ambos dispositivos estén en la misma red local.

1. Remitente: elige **{{ui:ltSend}}** y selecciona hasta 16 archivos (500 MB en total). Crea los códigos de emparejamiento y muéstralos solo al destinatario.
2. Destinatario: elige **{{ui:ltReceive}}**. Escanea todos los códigos de emparejamiento y muestra los códigos de respuesta al remitente.
3. Remitente: escanea las respuestas. Comparad en persona los ocho emojis. Confirmad en ambos dispositivos solo si coinciden.
4. Acepta o rechaza cada archivo. Guarda los archivos aceptados con **{{ui:ltSave}}** o en una carpeta elegida.

No interviene ningún servidor de retransmisión, señalización, STUN ni TURN. Mantén en privado los códigos de emparejamiento. No los compartas ni los grabes. Los dispositivos y las redes pueden ver los detalles de la conexión, y una VPN puede no cubrirlos. Nearby no está disponible a través de direcciones onion. Locker no guarda historial de transferencias. Sin carpeta elegida, guarda en memoria hasta 32 MB por sesión. Solo guarda los archivos después de que superen la verificación.

## Códigos de cámara

No hace falta red. Una pantalla muestra códigos QR y el otro dispositivo los escanea. Ambos dispositivos necesitan Locker abierto.

1. Remitente: elige **{{ui:ltSend}}**, selecciona un archivo (hasta 1 MB) o escribe texto y luego selecciona **{{ui:ltStart}}**.
2. Comparte las **cuatro palabras** en privado. Nunca van incluidas en los códigos.
3. Destinatario: escanea todos los códigos, introduce las palabras y guarda.

Cada código está cifrado. Una grabación necesita las palabras secretas para abrirse. Cuatro palabras dan unos 44 bits de fuerza, lo que hace que adivinar sin conexión sea costoso pero posible. Para más protección, usa la seguridad reforzada y comparte aparte su código QR de llave aleatoria. Quien grabe ambos puede abrir el archivo. Para escanear códigos necesitas un navegador con lector QR, como Chrome en Android.
