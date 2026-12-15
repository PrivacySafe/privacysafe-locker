<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cómo funciona el cifrado
menu: Cómo funciona el cifrado
description: Conoce el cifrado de Locker, los secretos del enlace, la derivación de llaves, el formato PLK3, el relleno y las frases de contraseña.

No necesitas estos detalles para usar Locker. Están aquí para quien quiera comprobar cómo funciona. El código de cifrado está en `client/js/encryption.js`. La extensión usa una copia idéntica, verificada por una prueba. AES-256-GCM, HKDF y SHA-2 usan la **Web Crypto** de tu navegador. Locker implementa scrypt (RFC 7914), que Web Crypto no ofrece. No se usa ninguna biblioteca criptográfica de terceros.

## El secreto del enlace

Locker crea un **secreto de 256 bits** nuevo con el generador aleatorio seguro del sistema. Usa un valor base64url de 43 caracteres después de `#` y un prefijo de espacio de nombres del día UTC:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Los navegadores no envían la parte después de `#` en las solicitudes web, así que no llega al servidor ni a sus registros. El historial, las extensiones, el portapapeles y las apps donde lo pegues pueden conservarlo. Locker lo quita de la barra de direcciones al abrirlo. Las copias en otros sitios permanecen.

## Dos valores a partir de un secreto

**HKDF-SHA-512**, con sal "PrivacySafe Locker PLK3 key derivation" más un NUL y el espacio de nombres, y una etiqueta distinta para cada resultado:

| Resultado | Etiqueta | Tamaño | Uso |
|---|---|---|---|
| Identificador público de almacenamiento | "public storage identifier" | 128 bits | Nombrar el Locker en el servidor |
| Clave del archivo | "file-encryption AES-256-GCM" | 256 bits | Cifrar y descifrar |

El identificador no revela la llave.

## El formato de archivo (PLK3)

1. Una **cabecera de 24 bytes**: `PLK3`, el tamaño de registro (1 MB), la longitud de los metadatos, un **prefijo de nonce** aleatorio de 8 bytes y el número de registros.
2. **Metadatos cifrados**: nombre, tipo, tamaño real y tamaño con relleno.
3. **Registros cifrados**: el archivo con relleno en trozos de 1 MB.

Cada parte se cifra con **AES-256-GCM**:

- **Nonce:** el prefijo de 8 bytes más el número de registro. Las claves son únicas por Locker, así que un nonce nunca se repite con la misma clave.
- **Datos autenticados:** la cabecera más el número de registro. Cambiar, reordenar, quitar o añadir registros, o editar la cabecera, hace fallar el descifrado.
- **Etiqueta:** 128 bits por registro.

Los registros permiten transmitir archivos grandes y detectan daños en el primer registro no válido. Consulta CRYPTOGRAPHY.md en el código fuente para la especificación completa, verificada con un descifrador independiente.

## Ocultar tamaños

**Tamaño del archivo:** Locker rellena los archivos con ceros hasta al menos 256 KiB y luego hasta una de ocho clases de tamaño por cada duplicación (hasta un 12,5 % por encima del mínimo). El relleno está cifrado y autenticado. Nunca se reduce para ajustarse a un límite. **Metadatos:** siempre 4.096 bytes antes del cifrado. Los registros de datos usan bloques de 1 MiB.

## Frases de contraseña

Reforzadas con **scrypt** (N = 2^17, r = 8, p = 1; 128 MB por intento).

- **Enlace y frase de contraseña:** El secreto del enlace aporta la sal de scrypt (etiqueta "passphrase salt"). Locker deriva la llave de ambos secretos (etiqueta "file-encryption AES-256-GCM with passphrase"). El destinatario introduce la frase de contraseña antes de descargar.
- **Solo frase de contraseña:** El enlace contiene un localizador aleatorio y la sal, pero no la llave. La protección depende por completo de la frase de contraseña. Cuatro palabras o emojis solos protegen poco frente a los intentos sin conexión. Debes aceptar este riesgo para usar el modo. Mejor usa enlace y frase de contraseña.

Locker ignora mayúsculas, espacios y signos de puntuación en las frases de contraseña. Nunca las guarda ni las envía.

## Enviar la clave aparte

Comparte un enlace sin su secreto y, por separado, el secreto de 43 caracteres. El navegador del destinatario comprueba que la llave corresponde al Locker antes de descargar.

## Enlaces cortos

Un código corto apunta al identificador público. El secreto se mantiene después de `#` durante la redirección y nunca llega al servidor.

## Del lado del destinatario

El navegador del destinatario deriva la llave, descarga el Locker y comprueba el encabezado y cada registro. Solo muestra o guarda el archivo cuando se superan todas las comprobaciones. Los archivos que pueden ejecutar código son solo para descargar y nunca se abren en la página.

## Por qué resiste a las computadoras cuánticas

Solo la criptografía simétrica protege los Lockers guardados (AES-256-GCM, HKDF-SHA-512, scrypt, SHA-2). Las llaves de archivo nunca usan intercambio de llaves públicas, que los ordenadores cuánticos podrían romper. El algoritmo de Grover deja a AES-256 con unos 128 bits de fuerza. Esto protege los archivos guardados frente a ataques de tipo "graba ahora, descifra después". HTTPS o Tor protegen la conexión por separado. Una frase de contraseña débil sigue siendo débil.

## Transferencia local

**Nearby (beta):** WebRTC (DTLS) y los registros AES-256-GCM de cada dirección usan llaves derivadas de códigos de emparejamiento privados. Ambas personas confirman ocho emojis coincidentes antes de enviar cualquier dato de los archivos. Las direcciones de red pueden ser visibles. **Códigos de cámara:** AES-256-GCM usa una llave derivada de las palabras (cuatro por defecto, hasta 24) con PBKDF2-SHA-256 (600.000 rondas). Los códigos grabados permiten adivinar sin conexión. El modo reforzado usa un código QR aparte con una llave privada de 256 bits. Consulta [Transferencia local](local-transfer.html).
