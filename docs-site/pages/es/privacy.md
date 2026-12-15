<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Privacidad
description: Qué guarda el servidor, qué conserva tu navegador y cómo Locker ayuda a proteger tu pantalla.

Locker es **efímero**: todos los Lockers caducan y se eliminan. También es de **conocimiento cero**: el servidor guarda datos cifrados sin las llaves para leerlos.

## Qué guarda el servidor

- **Lockers cifrados** hasta su caducidad, con identificadores aleatorios. El servidor guarda su tamaño, su caducidad y las aperturas restantes. Los identificadores incluyen el día de subida. Los Lockers eliminados dejan una marca vacía hasta la limpieza de ese día.
- **Por código de acceso** (donde se requiere): un identificador aleatorio, el plan, las Palabras o Emojis de acceso sellados, el saldo de subidas y huellas unidireccionales con llave de la frase de recuperación, si la hay, y del código de revocación. Sin fecha de caducidad, sin historial y sin ningún registro que vincule el acceso con un Locker. El acceso terminado se elimina por completo.
- **Solo en memoria:** contadores de frecuencia temporales por dirección con huellas que cambian cada hora.
- **Enlaces cortos** (activados por defecto): una correspondencia entre un código corto y el identificador de un Locker, nunca su llave.

Pueden quedar algunas marcas de tiempo del sistema de archivos.

## Qué no guarda nunca

La aplicación no conserva nombres, datos de pago, direcciones IP, datos del navegador, historiales de subida o descarga ni correspondencias entre códigos de acceso y Lockers. La app compatible nunca envía nombres de archivo, contenido ni llaves. El servidor ve los detalles de las solicitudes mientras gestiona las conexiones. Aun así, debes confiar en los registros que lleve tu host y en el código que entrega el servidor. Para proteger el servicio, una fuente que lo inunda puede bloquearse durante un tiempo: ese registro solo está en memoria, termina en 24 horas como máximo y nunca se guarda como registro de actividad. Los administradores también pueden bloquear direcciones, redes y operadores de red (ASN).

## Qué guarda tu navegador

Tu navegador guarda una llave que solo sirve para eliminar los Lockers creados en este dispositivo. No puede abrirlos. También guarda el idioma y los ajustes, y tu código de acceso si eliges recordarlo. Tu sesión dura lo que la pestaña. Locker no guarda contenido, llaves de archivo ni frases de contraseña. La extensión guarda brevemente los enlaces terminados en el almacenamiento de sesión. Los navegadores y sistemas operativos pueden conservar sus propios datos.

## Personas cerca

Locker oculta llaves, códigos QR y frases de contraseña hasta que seleccionas **Mostrar**. Los vuelve a ocultar cuando cambias de app. Cópialos sin mostrarlos. **{{ui:ssLabel}}** lo oculta todo cuando cambias de app. Consulta [Asistentes de IA y captura de pantalla](ai-assistants.html).

## Fuera de la aplicación

Tu red, tu host, los proxies y las copias de seguridad quedan fuera de Locker. Los ajustes de nginx incluidos desactivan los registros de acceso y la caché del proxy. Tor o una VPN pueden reducir la exposición en la red, pero no eliminan el análisis de tráfico. Nearby no es un transporte de Tor ni de I2P. La tienda de Ivy Cyber guarda sus propios registros de facturación. Por tu privacidad, el acceso y la facturación se gestionan por separado. Revocar el acceso no cancela la facturación. Contacta con soporte para cancelar la facturación o pedir un acceso de reemplazo. Locker nunca avisa a soporte ni a facturación de que un acceso terminó. Consulta [Solicitudes de datos](data-requests.html).
