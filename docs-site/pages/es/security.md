<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Seguridad
description: Cómo Locker cifra tus datos, qué puede hacer el acceso y dónde termina la seguridad de una app web.

## Cifrado

- **En tu dispositivo:** Locker divide los archivos en bloques y cifra cada uno con **AES-256-GCM**. Los enlaces estándar derivan las llaves de un secreto nuevo de 256 bits con **HKDF-SHA-512**. Otros modos derivan las llaves de los secretos que requieren. Locker detecta cualquier manipulación de un bloque.
- **Las frases de contraseña** usan **scrypt** (128 MB por intento) en tu dispositivo.
- **Tamaños:** El relleno oculta el tamaño exacto de los archivos pequeños.
- El servidor comprueba que los datos subidos tienen el formato esperado de un Locker cifrado. No puede leer lo que contienen porque no tiene la llave.

## Capas de protección

Varias capas independientes protegen tus archivos, desde la llave aleatoria de tu dispositivo hasta la conexión de red. El diagrama de abajo usa verde para la protección de archivos, azul para los registros limitados del servidor y naranja para las transferencias y conexiones.

## Acceso no es acceso a los archivos

Estas cuatro partes se mantienen separadas:

| Parte | Puede | Nunca puede |
|---|---|---|
| El plugin de WordPress | Crear invitaciones; consultar, cambiar el nivel o terminar el acceso que creó | Subir, abrir, listar ni eliminar Lockers, ver enlaces o claves, ni ver otros accesos |
| El servicio de autorización | Comprobar el acceso y los cupos, firmar tokens de subida cegados | Ver subidas, Lockers o los tokens que firmó |
| El servicio de almacenamiento | Aceptar subidas con un token anónimo, guardar datos cifrados | Recibir códigos de acceso; recibir, crear o guardar claves de archivo; vincular el acceso con los archivos |
| Tu navegador | Crear claves, cifrar y descifrar | Usar el acceso o las invitaciones como claves |

Cualquiera que tenga la dirección de un Locker puede descargar sus datos **cifrados**. Abrirlo requiere los secretos de su forma de compartir: la llave del enlace, una llave aparte o una frase de contraseña. Las pruebas intentan abrir un Locker con un token de aprovisionamiento robado, Palabras de acceso, invitaciones, códigos de revocación y llaves de otros Lockers. Ninguno lo consigue.

## Resistencia cuántica

Consulta [Resistencia cuántica](quantum.html) para más detalles. Locker usa criptografía simétrica para los archivos guardados (AES-256, HKDF, scrypt, SHA-2). Las llaves de archivo nunca usan intercambio de llaves públicas. Este diseño ayuda a resistir ataques de tipo "recolecta ahora, descifra después" de futuros ordenadores cuánticos.

## Lo que ninguna app web puede prometer

- **El código entregado.** El operador del servidor controla el JavaScript que entrega y podría cambiarlo para capturar lo que escribes en visitas futuras. El código fuente público se puede revisar. La [extensión del navegador](extension.html) ejecuta su propio código incluido.
- **Los destinatarios** pueden guardar copias de tu contenido o de los enlaces.
- **Tu dispositivo:** El malware o los navegadores comprometidos pueden ver lo mismo que tú.

## Informar de un problema

Usa la llave GPG publicada para informar en privado de problemas de seguridad a security@privacysafe.net.
