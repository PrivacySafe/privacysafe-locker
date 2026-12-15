<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Notas, fotos, grabaciones y secretos
menu: Herramientas
description: Escribe notas con formato, edita fotos, graba voz y video, y genera secretos en tu dispositivo.

## Notas

Escribe una nota en la pantalla de inicio o elige **{{ui:formattedMemo}}** para títulos, listas, enlaces y una vista previa. Locker cifra las notas como los archivos y las muestra con formato al destinatario.

## Fotos

Haz una foto o elige una. Antes de cerrarla con llave, usa **{{ui:peEdit}}** para:

- **Ocultar:** Usa un pincel o un recuadro para desenfocar (lo predeterminado), pixelar o rellenar una zona. **{{ui:peFaces}}** aparece si tu navegador admite la detección de caras. Usa **{{ui:peFill}}** para ocultar texto delicado. El desenfoque y el pixelado a veces se pueden revertir.
- **{{ui:peDraw}}** en seis colores, añade **{{ui:peText}}**, o usa **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** y **{{ui:peFlip}}**.

Locker aplica tus cambios a una imagen nueva. Con **{{ui:loMetaPhoto}}**, activado por defecto, intenta quitar los metadatos compatibles de las fotos JPEG, PNG y WebP. También intenta quitar los metadatos de ubicación compatibles de las grabaciones MP4, MOV, M4A y 3GP antes del cifrado. No puede quitar todos los detalles de todos los formatos. Si no puede quitarlos o el formato no es compatible, Locker pregunta antes de enviar el original. Revisa también si el contenido visible tiene datos que te identifiquen.

## Voz y video

Graba notas de voz y videos directamente en el navegador. La cámara y el micrófono solo están activos mientras la grabadora está abierta. La protección de alta frecuencia escucha tonos ocultos por encima de 17,8 kHz, que usan algunas balizas de rastreo. Detiene la grabación si detecta un tono, pero no puede identificar su origen. Una detección no demuestra rastreo. La protección detiene la grabación en lugar de quitar los tonos de los archivos guardados.

## Secretos

Usa **{{ui:makeSecret}}** para crear contraseñas, frases de contraseña, códigos de verificación, llaves de palabras y sumas de verificación en tu dispositivo. También puede leer un código de pixel art de PrivacySafe. Nada sale de tu dispositivo salvo que lo compartas en un Locker. Los resultados se mantienen borrosos hasta que los tocas.

Elige un tipo de secreto. Selecciona **{{ui:back}}** para volver a la lista. Tu resultado aparece primero, con opciones para mostrarlo, ocultarlo o generar otro. Ajusta el secreto en **{{ui:settings}}**.

Las frases de contraseña y las llaves de palabras usan la [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist). Contiene 2048 palabras amigables y aptas para el trabajo. [PrivacySafe Bot](https://privacysafe.bot) inspiró las herramientas de Secretos.

Un código de verificación ayuda a confirmar que un Locker llegó al destinatario previsto. Comparte el código en un Locker y compáralo en una llamada. Solo ayuda a identificar a la persona si ya conoces su voz o su cara. Donde esté disponible, usa **{{ui:hrTitle}}** para ocultar un mensaje cifrado en una foto o un texto (consulta [Ocultar o revelar](hide-or-reveal.html)).
