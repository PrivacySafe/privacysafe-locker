<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Puntos fuertes del enfoque de Locker
description: Cómo el diseño de Locker protege los archivos a medida que mejoran la potencia de cálculo y los ataques criptográficos.

Locker está diseñado para proteger los archivos guardados frente a los avances de la computación, incluido el aprendizaje automático y los futuros ordenadores cuánticos.

## Tus claves se quedan contigo

Locker cifra los archivos y las notas en tu dispositivo antes de subirlos. En los enlaces estándar, la llave va después de `#` y nunca llega al servidor. El servidor no puede descifrar el contenido guardado, aunque alguien obtenga su copia. Consulta [Qué guarda el servidor](what-the-server-keeps.html).

## Nada que la factorización pueda romper

Los ataques a RSA son cada vez más rápidos. En septiembre de 2026, un asistente de IA dirigió hasta 2.048 GPU para factorizar RSA-896, un número de desafío de 270 dígitos. Ocurrió 16 días después del récord anterior, que había puesto fin a seis años sin avances. Ninguno de los dos resultados amenaza las llaves de 2048 bits ni usa un algoritmo nuevo. Muestran cómo la IA puede abaratar ataques que ya existen.

Locker no usa RSA para cifrar archivos. Los archivos, las notas y la protección del acceso usan AES-256-GCM, HKDF, PBKDF2 y SHA-2. Factorizar más rápido no rompe directamente esas protecciones simétricas.

## Preparado para los ordenadores cuánticos

- **El algoritmo de Shor** rompería RSA y las curvas elípticas. Locker no usa ninguno para las llaves de archivo.
- **El algoritmo de Grover** reduce más o menos a la mitad la fuerza efectiva de las llaves simétricas. Una llave de 256 bits conserva unos 128 bits, muy por encima de cualquier ataque práctico.
- **Las conexiones** usan HTTPS. AES-256-GCM cifra los archivos en tu dispositivo antes de que viajen. La protección de su contenido no depende del intercambio de llaves de la conexión.

Consulta [Resistencia cuántica](quantum.html) para más detalles. Como el resto de la web, Locker todavía usa certificados y firmas de software basados en RSA o curvas elípticas hasta que haya versiones poscuánticas. El instalador los mantiene al día. Resistente a la computación cuántica, no a prueba de ella.
