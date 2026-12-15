<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ocultar o revelar
menu: Ocultar o revelar
description: Oculta un mensaje cifrado en una foto o un texto, revélalo o inspecciona si hay contenido oculto. Beta; todo en tu dispositivo.

**{{ui:hrTitle}}** oculta mensajes cifrados cortos en fotos o en texto normal. Es una función beta en **{{ui:makeSecret}}**, marcada como **{{ui:hrBeta}}**, salvo que el operador la desactive. Nada sale de tu dispositivo.

Locker cifra el mensaje antes de ocultarlo. Quien encuentre los datos ocultos aún necesita la frase de contraseña o la llave.

## Ocultar un mensaje en una foto

Elige una foto PNG o JPEG. Locker rechaza otros formatos, archivos dañados y PNG con un color transparente antes de decodificarlos. Escribe tu mensaje, elige la protección y selecciona **{{ui:hrHideBtn}}**. Locker comprueba el resultado antes de que selecciones **{{ui:hrSave}}**. El nuevo PNG no tiene detalles de la cámara ni metadatos de ubicación. Tu original no cambia.

Atajos: **{{ui:hrShortcutLink}}** (pantalla final), **{{ui:hrShortcutPhoto}}** (una foto que estás enviando), **{{ui:hrShortcutSecret}}** (un secreto generado, en **{{ui:more}}**), **{{ui:hrHideText}}** (debajo de una nota).

Envía la foto **como archivo**. Convertirla, cambiarle el tamaño, editarla, hacerle una captura o publicarla en la mayoría de las redes sociales destruye el mensaje oculto.

## Elegir la protección

- **{{ui:hrPassMode}}:** Cuatro palabras por defecto. Alguien puede intentar adivinarlas sin conexión, así que usa este modo para mensajes de bajo riesgo.
- **{{ui:hrKeyMode}}:** Una llave aleatoria de 256 bits. Envía la llave por separado, nunca con la foto o el texto.

## Revelar un mensaje oculto

Elige **{{ui:hrReveal}}** y selecciona la foto o el texto. Introduce la frase de contraseña o la llave. Locker muestra los enlaces como texto sin formato, no como enlaces en los que se pueda hacer clic. Si algo falla, solo dice que no encontró nada.

## Ocultar un mensaje en un texto

Introduce el texto visible y el mensaje oculto. Selecciona **{{ui:hrHideBtn}}**. Locker añade caracteres invisibles sin cambiar el texto visible. Algunas apps quitan estos caracteres y destruyen el mensaje.

## Inspeccionar una foto o un texto

**{{ui:hrInspect}}** busca caracteres invisibles en el texto y detalles ocultos o datos extra en las fotos. Un resultado vacío no demuestra que no haya nada oculto.

## Lo que no es

- **No es indetectable.** El análisis a menudo puede detectar datos ocultos. El cifrado mantiene el mensaje en privado.
- **No es más fuerte que su secreto.** Elige **{{ui:hrKeyMode}}** para mensajes delicados.
- **No es para archivos.** Las fotos admiten hasta 16.337 bytes, menos en imágenes más pequeñas. El texto admite hasta 465 bytes. Las letras fuera del latín básico usan más de un byte cada una. Usa un Locker para los archivos.
- **La inspección no es una garantía.** Locker informa de todo lo que no pudo comprobar por tamaño o formato. Un resultado vacío nunca demuestra que no haya nada oculto. La inspección no quita el contenido oculto.

Desarrolladores: consultad STEGANOGRAPHY_FORMAT.md.
