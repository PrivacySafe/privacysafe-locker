<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Autorización anónima de subidas
description: Cómo Locker autoriza las subidas sin que tus credenciales de acceso acompañen nunca a tus archivos cifrados.

Donde crear Lockers requiere acceso, Locker usa la autorización anónima de subidas. Tus credenciales de acceso nunca acompañan a tus archivos cifrados: un servicio comprueba tu acceso y otro servicio separado guarda tus Lockers.

## Cómo funciona

- **Obtener un token:** Tu dispositivo demuestra tu acceso ante el servicio de autorización, que comprueba tu cupo, lo descuenta y firma un token para una subida. La firma es ciega: el servicio de autorización nunca ve el token que firmó.
- **Subir:** Tu dispositivo sube el Locker cifrado con ese token. El servicio de almacenamiento comprueba el token y lo acepta una sola vez. Tu código de acceso, tu sesión y los demás datos de acceso nunca le llegan.
- **Todos iguales:** Todos reciben tokens de las mismas pocas clases de tamaño, firmados con las mismas claves, que cambian cada cinco minutos. Un token no dice de quién es.
- **Nada que los relacione:** Locker no guarda qué token fue para quién ni qué subida lo usó. Los tokens gastados solo se recuerdan en memoria hasta que terminan sus cinco minutos.

## Qué protege y qué no

- **Protege de qué acceso viene una subida.** El servicio que guarda tus Lockers no puede saberlo, y nada de lo que guarda vincula tu acceso con tus archivos.
- **No oculta tu dirección de red ni la hora.** Los servidores siguen viendo las conexiones. Quien observe el servicio o tu red podría relacionar una subida con un token emitido justo antes. Usa Tor para ocultar tu dirección.
- **Los tokens ya emitidos no se pueden cancelar uno a uno.** Terminar el acceso detiene al instante los tokens nuevos. Los ya emitidos caducan en cinco minutos. Los Lockers que compartiste no se ven afectados.
- **Autoriza subidas; no cifra tus archivos.** El cifrado de archivos es aparte y usa claves creadas en tu dispositivo. Las firmas de los tokens usan RSA de 4096 bits, que un gran ordenador cuántico podría romper. Eso solo permitiría subir más de lo que permite un cupo, nunca leer tus archivos. Consulta [Resistencia cuántica](quantum.html).

## Cuándo se usa

Donde crear Lockers requiere acceso, todas las subidas lo usan. No hay ninguna alternativa que envíe tu acceso con una subida: si Locker no consigue un token, la subida se detiene. Los servidores que no requieren acceso no tienen nada que autorizar.

## Detalles técnicos

Locker implementa la autorización anónima de subidas con los estándares Privacy Pass del IETF (RFC 9576, RFC 9577 y RFC 9578, con firmas RSA ciegas de RFC 9474), con claves de 4096 bits y una implementación incluida en Locker. Por las claves más largas, sus tokens no funcionan con otro software de Privacy Pass. Consulta también [Qué guarda el servidor](what-the-server-keeps.html).
