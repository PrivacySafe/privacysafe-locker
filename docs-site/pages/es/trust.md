<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: En qué tienes que confiar
description: Qué protege el cifrado, por qué las apps web requieren confianza y cómo reducirla.

## Lo que protege el cifrado

Locker cifra los archivos en tu dispositivo antes de subirlos. Los enlaces estándar llevan la llave después de `#`, y los navegadores no envían esa parte en las solicitudes web. Otros modos necesitan una llave aparte o una frase de contraseña. Quien copie los datos cifrados guardados sigue sin poder leerlos sin el secreto necesario.

## Lo único en lo que sigues confiando

El cifrado no puede protegerte del código que lo ejecuta. Tu navegador descarga el código del sitio web desde el servidor cada vez que abres Locker. Un servidor comprometido o coaccionado podría enviar a un único visitante un código modificado que exponga su llave sin que nadie más lo note. Esto se aplica a todas las herramientas de cifrado que funcionan como sitios web normales, no solo a Locker.

## Cómo reducir esa confianza

- **Usa la extensión del navegador.** El código instalado no cambia cuando cambia el sitio web. Un servidor no puede sustituirlo para una sola visita. Consulta [Extensión del navegador](extension.html).
- **Ejecuta tu propio Locker.** Tú controlas el servidor. Consulta [Alojamiento propio](self-hosting.html).
- **Revisa el código.** Locker es 100 % software libre y de código abierto (FLOSS), con licencia GNU AGPL v3 o posterior. Cualquiera puede comparar el código fuente público con el código que entrega un servidor. Cada versión incluye sumas de verificación SHA-256 de sus paquetes.
- **Usa la dirección onion** cuando esté disponible. Evita las consultas DNS públicas y las autoridades de certificación para esa dirección. Tu proveedor de red transporta el tráfico cifrado, pero no puede ver qué servidor de Locker usas.

## Lo que hace Locker al respecto

Una política de seguridad estricta protege cada página. Solo ejecuta los propios scripts de Locker, no carga nada de otros sitios y no tiene código en línea. Esto evita muchos ataques de inyección de código, pero no que un servidor cambie a propósito sus propios scripts. Consulta [El modelo de amenazas](threat-model.html).
