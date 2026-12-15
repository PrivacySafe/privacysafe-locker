<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Seguridad de archivos
description: Vistas previas, archivos solo para descargar y avisos sobre programas, archivos disfrazados y macros.

Locker acepta cualquier tipo de archivo. Como el remitente elige el nombre y el tipo, el navegador del destinatario los comprueba en lugar de fiarse de ellos. Todas las comprobaciones siguientes se hacen en el dispositivo del destinatario después del descifrado. No se envía nada y el servidor no se entera de nada nuevo.

## Ver y descargar

- **{{ui:download}}** guarda el archivo como bytes sin más. No puede abrirse como una página con los permisos de Locker.
- **La vista en la página** se limita a fotos (no SVG), audio, video y texto sin formato.
- **Solo para descargar:** SVG, páginas web, PDF, documentos y todos los demás tipos de archivo. Locker nunca muestra vistas previas de PDF.

## Nombres de archivo

Locker quita los caracteres invisibles y los controles de dirección que podrían disfrazar un nombre de archivo. También quita caracteres de control, separadores de carpetas y nombres de dispositivo reservados. Un nombre que parece terminar en `photo.jpg` pero en realidad termina en `.exe` se muestra tal como es. Locker muestra el tipo de archivo por separado.

## Advertencias

- **Los programas y scripts** son solo para descargar y muestran un aviso. Esto incluye programas e instaladores de Windows, macOS, GNU/Linux y Android, scripts de shell y PowerShell, macros de Office, extensiones de navegador y de LibreOffice, y páginas web guardadas que ejecutan scripts desde el disco.
- **Los contenidos que no coinciden con el nombre** muestran un aviso. Locker compara los primeros bytes del archivo con su nombre. Detecta los disfraces comunes, pero no todos los posibles. Por ejemplo, puede identificar un `.jpg` que en realidad es un programa de Windows o un `.png` que en realidad es una página web.
- **Los documentos con macros** muestran un aviso. Locker revisa el índice del archivo en busca de scripts de OpenDocument y macros de Office sin abrirlos ni ejecutarlos. Estos archivos pueden tener nombres de documento normales, así que el nombre por sí solo no basta.

Abre esos archivos solo si confías en quien los envió.

## Formatos abiertos

Locker también comprueba formatos abiertos y libres: OpenDocument (textos, hojas de cálculo, presentaciones, dibujos y más), EPUB, Ogg, FLAC, WebM y Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster y archivos de Krita, GIMP y Blender. Las vistas previas de audio y video dependen del navegador. **{{ui:download}}** te permite guardar cualquiera de estos formatos.

## Denunciar un Locker

**{{ui:reportTitle}}** abre la página de abusos del operador en una pestaña nueva (https://ivycyber.com/abuse para el Locker de Ivy Cyber). Muestra el código del Locker que debes incluir en tu denuncia. El código no puede abrir el Locker. Locker por sí mismo no envía ni guarda ninguna denuncia. El operador puede usar el código para retirar el Locker.
