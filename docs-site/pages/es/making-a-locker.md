<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Crear un Locker, pantalla por pantalla
menu: Crear un Locker
description: Recorre la pantalla de inicio, el paso de cerrar con llave y la pantalla final.

Recorre cada pantalla y sus opciones. Para una introducción rápida, consulta [Primeros pasos](get-started.html).

## La pantalla de inicio

| Botón | Qué hace |
|---|---|
| **{{ui:tileMemo}}** | Escribe o pega una nota, o suelta un archivo, y luego **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | Cualquier archivo, hasta el tamaño indicado en **{{ui:settings}}** |
| **{{ui:recStart}}** | **{{ui:capVideo}}** o **{{ui:capVoice}}** (y **{{ui:capPhoto}}** donde se admita) |
| **{{ui:tileContact}}** | Una tarjeta de contacto |
| **{{ui:tileSecret}}** | Contraseñas, frases de contraseña, códigos y sumas de verificación ([Herramientas](tools.html)) |
| **{{ui:ltTitle}}** | Enviar a un dispositivo que tienes al lado ([Transferencia local](local-transfer.html)) |

También puedes soltar un archivo en la página o seleccionar **{{ui:paste}}**. Usa **{{ui:formattedMemo}}** para títulos, listas y una vista previa. Locker no guarda borradores. Tu navegador pregunta antes de que abandones un trabajo sin enviar. Si el servidor requiere un código de acceso, se te pedirá que abras tu acceso ([Acceso](access.html)).

## Notas de voz y videos

Usa **{{ui:recStart}}** para grabar una nota de voz o un video en tu navegador. Elige una voz mientras grabas. **{{ui:vcLower}}**, **{{ui:vcHigher}}** y **{{ui:vcRobot}}** disfrazan tu voz. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** y **{{ui:vcCave}}** son para divertirse. Locker solo graba la voz cambiada. Si el disfraz no puede iniciarse, no se graba nada. Los disfraces dificultan el reconocimiento, pero no lo hacen imposible. La grabación se detiene cuando cambias de app.

## El paso de bloqueo

Verás el contenido seleccionado y un breve resumen. Selecciona **{{ui:change}}** para ver todas las opciones.

### Caducidad

Elige un periodo o selecciona **{{ui:loChoose}}** para una fecha y hora exactas (con **{{ui:loZone}}**). Se aplica el máximo del servidor.

### Veces que se puede abrir

Permite aperturas ilimitadas o fija un límite dentro del máximo del servidor. Un Locker no disponible puede haber caducado, alcanzado su límite o haberse eliminado. Nunca dice quién lo abrió.

### Ver una vez

**{{ui:loViewOnce}}** se abre una vez y luego se elimina. También puedes elegir 2, 3, 5 o 10 aperturas.

### Enlace corto

**{{ui:loShort}}** crea un enlace más corto. La llave sigue yendo después de `#`. Consulta [Compartir](sharing.html#short-links).

### Datos de fotos y archivos ocultos

**{{ui:loMetaPhoto}}** está activado por defecto. Quita la ubicación y los detalles de la cámara de las fotos compatibles. Si no puede, Locker pregunta antes de enviar el original, que sigue cifrado. Revisa también la imagen visible.

### Añadir una frase de contraseña

Con **{{ui:ppAdd}}**, los destinatarios necesitan el enlace *y* la frase de contraseña. Genera una con **{{ui:ppNewWords}}** o **{{ui:ppEmoji}}**. Elige:

- **{{ui:ppModeBoth}}** (lo más seguro), o
- **{{ui:ppModeOnly}}** (el enlace no contiene la llave; usa una frase de contraseña larga para resistir los intentos sin conexión).

Comparte la frase de contraseña por separado. Locker no puede recuperarla.

Selecciona **{{ui:lockIt}}**. Tu dispositivo cifra el contenido y solo sube datos cifrados.

## La pantalla final

- **El enlace,** oculto hasta que seleccionas **{{ui:spShow}}**. Selecciona **{{ui:copy}}** para copiarlo sin mostrarlo.
- **{{ui:sendIt}}** abre el menú para compartir de tu teléfono.
- **{{ui:shMoreWays}}**: **{{ui:qrBtn}}**, **{{ui:spSeparately}}** para compartir el enlace y la llave por apps distintas, y una opción para ocultar el enlace en una foto.
- **{{ui:more}}**: **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** y otras opciones.
- Hora de caducidad y aperturas restantes.

Locker vuelve a ocultar los secretos cuando cambias de app.

## Después de salir

Este dispositivo guarda la llave que solo sirve para eliminar, para que puedas usar **{{ui:deleteNow}}** más tarde. Selecciona **{{ui:vwForgetBtn}}** para quitar ese registro. Locker no guarda ningún enlace, llave de descifrado ni contenido.
