<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Compartir un Locker
menu: Compartir
description: Elige cómo compartir un Locker: enlaces, enlaces cortos, códigos QR, frases de contraseña, llaves aparte y Ver una vez.

## Compartir un enlace de Locker

Un enlace estándar tiene este aspecto: `https://your-locker/#key`. La parte después de `#` es la llave. Los navegadores no la envían al servidor. Locker la quita de la barra de direcciones al abrirse. **Cualquiera que tenga el enlace completo puede abrir ese Locker,** así que compártelo solo con el destinatario previsto. Los enlaces solo con frase de contraseña no contienen la llave.

## Enlaces cortos

Los enlaces cortos están activados por defecto, salvo que tu operador los haya desactivado. Puedes desactivarlos en cualquier Locker. Un enlace corto lleva solo la clave después de `#`, y mide más o menos la mitad que un enlace completo. El servidor guarda el identificador aleatorio del Locker y un valor derivado de la clave que no permite recuperarla. Con **{{ui:spSeparately}}**, el enlace sin la clave pasa a ser una dirección corta `/s/`.

## Códigos QR

En la pantalla final, selecciona **{{ui:shMoreWays}}** › **{{ui:qrBtn}}** para mostrar el enlace como código QR. Se mantiene borroso hasta que lo tocas.

## Añadir una frase de contraseña

Añade un segundo secreto y envíalo por separado, en persona o por otra app. En el paso de cerrar con llave, abre **{{ui:more}}** y elige:

- **Enlace y frase de contraseña:** Se necesitan ambos.
- **Solo frase de contraseña:** El enlace no contiene la llave. Quien lo tenga puede descargar el Locker cifrado e intentar adivinar la frase sin conexión. Usa de 12 a 24 palabras generadas, o usa juntos el enlace y la frase de contraseña para archivos delicados.

Locker usa scrypt para frenar cada intento. No puede recuperar tu frase de contraseña.

## Enviar la clave aparte

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** te da un enlace sin la llave y la llave por separado. Envíalos por canales distintos. Ninguno de los dos abre el Locker por sí solo.

## Marcadores

Selecciona **{{ui:bmAdd}}** para tener un Locker a mano en esta pestaña y volver a compartirlo, con Copiar, Compartir, código QR y Quitar. Los marcadores nunca se guardan en ningún sitio y desaparecen al cerrar o recargar la pestaña. Para conservarlos, abre la lista de marcadores y elige **{{ui:bmExport}}**: un archivo cifrado protegido con una frase de contraseña, o texto sin cifrar que cualquiera que obtenga el archivo puede usar. **{{ui:bmImport}}** los recupera. Todo ocurre solo en tu dispositivo; no se sube nada.

## Ver una vez y límites de aperturas

Elige **{{ui:loViewOnce}}** u otro límite de aperturas. Un Locker no disponible puede haber caducado, alcanzado su límite o haberse eliminado. Locker no revela quién lo abrió. En la última apertura, invita al destinatario a guardar una copia.

## Borrar un Locker antes de tiempo

Abre el Locker en el dispositivo que lo creó. Selecciona **{{ui:vwDelete}}** en **{{ui:more}}**. Elige **{{ui:vwForgetBtn}}** para quitar solo el registro de eliminación.

## Tarjetas de contacto

Comparte tu nombre, tu foto y tus datos de contacto en un Locker cifrado. Las exportaciones (código QR, vCard, PDF e imagen) **no están cifradas**. La excepción es **{{ui:exEnc}}**: está protegido con una frase de contraseña, se crea en tu dispositivo y se vuelve a abrir con Importar.
