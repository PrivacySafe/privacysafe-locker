<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Qué guarda el servidor
description: Qué registros conserva Locker, durante cuánto tiempo y qué nunca registra.

La primera regla de Locker es simple: **la información que nunca se recopila no se puede perder, robar ni entregar.** En lugar de anonimizar o cifrar registros innecesarios sobre ti, Locker evita crearlos. Tus archivos se cifran en tu dispositivo. El servidor solo guarda lo que necesita para entregarlos y eliminarlos.

## Nunca recibido, o nunca guardado

El servidor nunca recibe nombres de archivo en claro, contenido de archivos, llaves de archivo ni frases de contraseña. Están cifrados o se guardan después de `#` en el enlace, y los navegadores no envían esa parte al servidor. Locker no pide nombres, direcciones de correo ni números de teléfono. No tiene cuentas ni perfiles y no guarda historial de subidas ni descargas. No guarda direcciones IP ni datos del navegador. No guarda ningún registro que vincule los códigos de acceso con los Lockers que crearon.

## Guardado, y durante cuánto tiempo

- **El Locker cifrado**, hasta su caducidad (14 días como máximo) o la última apertura permitida. Después Locker lo elimina. El relleno oculta el tamaño original exacto.
- **Su caducidad y su recuento de aperturas**, eliminados junto con el Locker.
- **Una marca contra la reutilización** de cada identificador, hasta que termina el día de subida.
- **Contadores de frecuencia**, solo en memoria como huellas con llave que cambian cada hora. Nunca se escriben en el disco.
- **Registros de acceso**, solo donde se requiere acceso: un identificador aleatorio, el plan, el saldo actual de subidas (no un historial de subidas) y datos de verificación sellados de tus Palabras o Emojis de acceso. Se eliminan cuando termina el acceso. Nada en ellos te identifica ni los vincula con tus Lockers.
- **Registros de aprovisionamiento** (para accesos creados con el plugin de WordPress): una huella con llave de la referencia de gestión del acceso, eliminada cuando termina el acceso. Las solicitudes solo se aceptan durante unos minutos y nunca se escriben en el disco.
- **Huellas de revocación y recuperación:** huellas unidireccionales con llave que no se pueden convertir de nuevo en tus códigos. Se eliminan cuando termina el acceso.

## Sin registros de peticiones

El servidor no registra direcciones de las solicitudes, identificadores, tokens ni datos del navegador. Las configuraciones de nginx incluidas desactivan los registros de acceso, la caché del proxy y el búfer del proxy. La unidad del servicio descarta la salida del servidor y desactiva los volcados de memoria y la memoria de intercambio para el servicio. Los comandos de administración solo cambian el estado actual. No guardan historial.

## Lo que queda fuera de Locker

El servidor ve las conexiones mientras procesa las solicitudes. Tu red, tu proveedor de hosting, las copias de seguridad, las instantáneas, el DNS y quienes observan la red quedan fuera de Locker. Tor o una VPN de confianza pueden reducir la exposición en la red. Las horas de creación y modificación de los archivos pueden quedar en el disco del servidor.

Para una lista detallada de registros y conexiones, consulta el [inventario de datos](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) y el [inventario de conexiones de red](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md).
