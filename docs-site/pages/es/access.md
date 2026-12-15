<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Tu código de acceso
menu: Acceso
description: Configura, recupera o termina tu acceso a Locker. Infórmate sobre invitaciones, Palabras o Emojis de acceso, frases de recuperación y soporte.

Nunca necesitas un código de acceso para abrir un Locker. Algunos servidores lo exigen para **crear** Lockers. Sin cuentas, correos ni contraseñas.

Pega los códigos tal cual. Las mayúsculas, los espacios y los guiones no importan.

¿Eres nuevo en Locker? **{{ui:agSeePlans}}** muestra los planes disponibles. Compra un plan u obtén acceso a través de tu organización. Recibirás un correo con un enlace de configuración de un solo uso.

## Configurar el acceso con una invitación

1. Abre tu enlace de configuración y selecciona **{{ui:agContinue}}**. Abrir el enlace por sí solo no cambia nada. O elige **{{ui:agHaveInvite}}** y pega tu invitación.
2. Elige **{{ui:agWords}}** o **{{ui:agEmojis}}**. Añade una segunda verificación para más protección.
3. Guarda tu **código de acceso** (`PSF-XXXX-XXXX-XXXX`), las cuatro Palabras o Emojis de acceso y tu **código de revocación** (`PSR-…`). Solo los verás una vez.
4. Selecciona **{{ui:agSaved}}** para activar tu acceso.

Las invitaciones funcionan una vez y caducan tras un tiempo fijo (7 días por defecto). Tu acceso no tiene fecha de caducidad. Dura hasta que tú o soporte lo terminen. Si la configuración se detiene antes de terminar, pide una invitación nueva. No puedes reutilizar la anterior.

## Tu frase de recuperación

A continuación, Locker ofrece una frase de recuperación de 24 palabras, generada en tu dispositivo. Es opcional (**{{ui:rcSkip}}**) y solo está disponible durante la configuración. Úsala si pierdes tu código de acceso o tus Palabras o Emojis de acceso.

- Se muestra **una vez**. Locker nunca guarda las palabras. Ni siquiera soporte puede verlas.
- Escribe las palabras en orden y mantenlas en privado. Quien las tenga puede quedarse con tu acceso.
- Locker te pide cuatro palabras para comprobar tu copia.

La frase contiene 256 bits aleatorios, por lo que adivinarla no es práctico ni siquiera para ordenadores cuánticos. Locker solo guarda una huella unidireccional.

## Recuperar tu acceso

En la pantalla de acceso, elige **{{ui:rcUse}}** e introduce tus 24 palabras. Locker busca errores en tu dispositivo. Elige nuevas Palabras o Emojis de acceso. Tu código de acceso y tu plan no cambian, y se cierran las sesiones en otros dispositivos.

Por tu privacidad, acceso y facturación se gestionan por separado. Revocar el acceso no cancela la facturación. Contacta con el soporte para cancelar la facturación o pedir un acceso de reemplazo.

## Abrir tu acceso en cualquier dispositivo

Introduce tu código de acceso. Después selecciona tus cuatro Palabras o Emojis de acceso en cada cuadrícula de 32. **{{ui:agRemember}}** (desactivado por defecto) solo guarda tu código de acceso.

Locker no revela qué parte es incorrecta. Tras cinco intentos fallidos, el acceso se pausa 15 minutos. Más intentos pueden causar pausas más largas.

## Terminar tu acceso tú mismo

En la pantalla de acceso, elige **{{ui:rvLink}}**. Introduce tu código de revocación y confirma. Tu acceso termina de inmediato y para siempre. Los archivos compartidos no se ven afectados. Este código solo puede terminar el acceso, nunca abrirlo. Guárdalo separado de tus Palabras o Emojis de acceso.

El acceso y la facturación están separados por tu privacidad. Locker no avisa a soporte ni a facturación. **Revocar no cancela la facturación**. Después, escribe a soporte para pedir un acceso de reemplazo o cancelar la facturación.

## Si otra persona conoce tus Palabras o Emojis de acceso

Usa tu frase de recuperación para elegir nuevas Palabras o Emojis de acceso. Esto cierra las sesiones en tus otros dispositivos. También puedes revocar el acceso o contactar con soporte (**{{ui:stSupport}}** en **{{ui:settings}}**; support@ivycyber.com para Ivy Cyber). Tu código de acceso por sí solo no abre nada, así que puedes compartirlo con soporte.

Soporte también gestiona planes, renovaciones, cancelaciones y reembolsos fuera de la app. El acceso dura hasta que tú o soporte lo terminen.

## ¿Qué tan fuerte es?

Elegir 4 de 32 da unos 15 bits de fuerza por verificación, lo cual es débil por sí solo. Las pausas y los límites frenan los intentos en línea. Alguien también podría provocar pausas para bloquear tu acceso temporalmente. Añade una segunda verificación para trabajo delicado.

## Acceso no es acceso a los archivos

Tu código de acceso te permite crear Lockers. Nunca abre archivos, ni siquiera los tuyos. Solo pueden hacerlo el enlace del Locker y su frase de contraseña, si la tiene. Consulta [Seguridad](security.html).
