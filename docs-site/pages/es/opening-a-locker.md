<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Abrir un Locker, pantalla por pantalla
menu: Abrir un Locker
description: Cómo abrir un Locker, introducir una frase de contraseña o llave, ver y descargar archivos, atender los avisos de archivos y denunciar un Locker.

¿Recibiste un enlace de Locker? Ábrelo en cualquier navegador moderno. No necesitas cuenta ni app.

## Abrir el enlace

Abre el enlace para ver **{{ui:openBtn}}**. Tu navegador no descarga el archivo cifrado hasta que lo seleccionas. Las vistas previas del chat no gastan una apertura. Después, tu navegador descarga y descifra el Locker en tu dispositivo. Locker quita la llave de la barra de direcciones al abrirse.

## Si pide una frase de contraseña

**{{ui:ppNeeded}}**: pide la frase de contraseña al remitente. Introdúcela y selecciona **{{ui:ppUnlock}}**. Locker la comprueba en tu dispositivo (**{{ui:ppChecking}}**). Las mayúsculas, los espacios y los guiones no importan. El Locker cifrado se descarga una vez, en tu primer intento. Si la frase de contraseña es incorrecta, Locker muestra **{{ui:ppWrong}}**. Los siguientes intentos se hacen en tu dispositivo sin volver a descargar.

## Si pide una clave

**{{ui:spKeyNeeded}}** significa que el remitente compartió la llave por separado. Pega la llave o el enlace completo. Locker comprueba que la llave pertenece a este Locker antes de descargar nada.

## Ver lo que contiene

- **Las notas** aparecen con formato. Elige **{{ui:vwShowSource}}** en **{{ui:more}}** para leer el texto original.
- **Las fotos** se ajustan a tu pantalla. **{{ui:vwActual}}** muestra cada píxel. **{{ui:peRotate}}** gira la imagen un cuarto de vuelta.
- **Las animaciones** se pausan si prefieres menos movimiento. Selecciona **{{ui:vwPlay}}** para iniciarlas.
- **El audio y el video** se reproducen aquí si tu navegador admite el formato.
- **Los PDF** se descifran en tu dispositivo. Descárgalos para usar tu lector de PDF.
- **Las tarjetas de contacto** muestran el nombre, la foto y los datos de contacto, con botones **{{ui:copy}}** y **{{ui:cardSave}}**.
- Los demás archivos muestran su nombre y tamaño. Selecciona **{{ui:download}}** para guardarlos.

Selecciona **{{ui:download}}** para guardar el archivo descifrado en tu dispositivo.

## Archivos que podrían ejecutar código

Los programas, scripts y documentos con macros son solo para descargar y muestran un aviso. Locker también avisa si el contenido de un archivo no coincide con su nombre, como un programa disfrazado de foto. Abre estos archivos solo si confías en el remitente.

## La última apertura

Si esta era la última apertura permitida, Locker muestra **{{ui:vnGone}}**.

## Si no se puede abrir

**{{ui:cantOpen}}** Locker usa el mismo mensaje en todos los casos, para que el enlace no revele nada sobre un Locker que ya no está. Pide un enlace nuevo al remitente.

## Denunciar un Locker

**{{ui:reportTitle}}** abre la página de abusos del operador en una pestaña nueva. Copia el código del Locker en tu denuncia. Locker por sí mismo no envía nada, y el código no puede abrir el Locker. El operador puede desactivar el Locker con ese código.
