<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Extensión del navegador
description: Envía y abre Lockers desde la barra del navegador con el código instalado de la propia extensión.

La extensión es opcional. Puedes hacerlo todo en el sitio web de Locker. La extensión tiene una ventaja: ejecuta su propio código instalado. Los cambios en el sitio web no pueden cambiar cómo cifra. Aun así, debes confiar en su código y en las actualizaciones de la tienda de tu navegador.

## Conectar

1. Haz clic en el icono de PrivacySafe Locker en tu barra de herramientas.
2. Introduce la dirección de tu Locker (HTTPS o .onion de Tor) y selecciona **{{ui:exConnect}}**. Tu navegador pide permiso solo para ese servidor.
3. Si el servidor requiere acceso, introduce tu código de acceso y tus Palabras o Emojis de acceso. Configura primero las invitaciones nuevas en el sitio web.

## Enviar y abrir

La extensión envía los archivos originales sin quitar los detalles ocultos de las fotos. Para que Locker intente quitarlos, envía las fotos desde el sitio web.

Cambia entre las dos tareas con los botones de arriba:

- **{{ui:exCreate}}:** Escribe una nota o elige un archivo y selecciona **{{ui:exEncryptUpload}}**. La caducidad y el límite de aperturas aparecen junto a **{{ui:change}}**, donde puedes ajustarlos. Copia el enlace completo.
- **{{ui:exOpenTitle}}:** Pega un enlace completo y elige **{{ui:exDecrypt}}**. Después selecciona **Guardar** o **{{ui:exDiscard}}**.

Cierra la ventana emergente durante una transferencia y vuelve a abrirla para ver el progreso.

Las tarjetas de contacto solo funcionan en el sitio web. La extensión no puede crear una, y si abre una tarjeta de contacto la guarda como archivo de datos en lugar de mostrarla, sin sus enlaces, métodos de pago ni advertencias de pago. Abre los enlaces de tarjetas de contacto en el sitio web.

## Enviar desde cualquier página

Haz clic derecho sobre un texto seleccionado, un enlace o una página y elige **{{ui:exMenuSend}}**. Locker pone el texto o la dirección del enlace en el cuadro de la nota. Revísalo, luego cifra y comparte. La extensión recibe solo aquello sobre lo que hiciste clic derecho, y solo cuando eliges esta acción. Guarda esa información en el almacenamiento de sesión gestionado por el navegador hasta que Locker la abre o pasan cinco minutos. La extensión no puede leer otras páginas por su cuenta.

## Privacidad

La extensión pide almacenamiento, una página en segundo plano, su menú contextual, alarmas locales de caducidad y permiso para cada servidor al que te conectas. No tiene scripts de contenido y no puede ver tus otras pestañas. Solo envía datos al Locker que elijas. El navegador guarda tu sesión de subida en el almacenamiento de sesión. El último enlace para compartir caduca a los cinco minutos. Locker también lo borra cuando empiezas otra subida, te desconectas o cierras el navegador.

Usa la extensión en los mismos 17 idiomas que el sitio web.
