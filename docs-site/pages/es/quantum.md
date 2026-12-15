<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Resistencia cuántica
description: Por qué el cifrado de los archivos guardados resiste ataques cuánticos, en qué se diferencian las conexiones y cómo elegir una frase de contraseña.

Locker usa cifrado **resistente a la computación cuántica** para los archivos guardados. Las llaves de archivo nunca dependen de la criptografía de llave pública que los ordenadores cuánticos podrían romper.

## Tus archivos: solo claves simétricas

Cada Locker usa AES-256-GCM. Locker deriva sus llaves de cifrado con HKDF-SHA-512 a partir de un secreto aleatorio de 256 bits creado en tu dispositivo. Ese secreto nunca usa un intercambio de llaves públicas. Al compartir de forma estándar, viaja después de `#` en el enlace y nunca llega al servidor.

- **El algoritmo de Grover** acelera la búsqueda de llaves simétricas y reduce más o menos a la mitad su fuerza efectiva. Una llave de 256 bits conserva unos 128 bits, muy por encima de cualquier ataque práctico.
- **El algoritmo de Shor** rompe RSA y el intercambio de llaves con curvas elípticas. Locker no usa ninguno para las llaves de archivo, así que los Lockers guardados no dependen de esos algoritmos.

## Conexiones: intercambio de claves híbrido donde se admite

HTTPS protege la conexión con el servidor. Los certificados web demuestran la identidad del servidor, pero aún no son poscuánticos. Locker no confía en la criptografía basada en retículos para proteger los archivos, por los intentos recientes de romperla o debilitarla. Como dice [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html), "the new post-quantum lattice-based algorithms are easier targets." AES-256-GCM protege tus archivos con una llave que nunca cruza la conexión con el servidor.

Consulta [Puntos fuertes del enfoque de Locker](strengths.html) para saber cómo su diseño responde a ataques cada vez mejores, incluida la factorización más rápida.

## Donde importas tú: las frases de contraseña

La longitud de la frase de contraseña importa, con o sin ordenadores cuánticos. Quien tenga un enlace solo con frase de contraseña puede intentar adivinar una frase corta sin conexión. Para archivos delicados, usa el enlace y una frase de contraseña, o elige una frase generada más larga.

Resistente a la computación cuántica, no a prueba de ella. Nadie puede predecir todos los avances de la investigación.
