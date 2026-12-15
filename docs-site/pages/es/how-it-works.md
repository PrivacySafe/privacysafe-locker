<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cómo funciona Locker
description: Cómo Locker cifra, entrega y elimina tu contenido, y qué puede ver cada parte del servicio.

| Parte | Dónde | Hace | Nunca ve |
|---|---|---|---|
| **Tu navegador** (o la extensión) | Tu dispositivo | Crea la clave, cifra, descifra y quita los datos de las fotos | Nada sale de él sin cifrar |
| **El servicio de autorización** (cuando se requiere acceso) | El servicio | Comprueba los códigos de acceso y el cupo, firma tokens de subida cegados | Tus Lockers, claves, contenidos, los tokens que firmó |
| **El servicio de almacenamiento** | El servicio | Acepta subidas con un token anónimo, guarda Lockers cifrados, cuenta aperturas y los elimina | Tu código de acceso, claves, frases de contraseña, nombres de archivo, contenidos |
| **El servicio de datos de mercado** (opcional) | El servicio | Obtiene los mismos precios públicos para todos con un horario fijo | Nada sobre ti ni tus pagos |
| **El destinatario** | Su dispositivo | Abre el enlace y descifra | Nada que no hayas enviado |

## La vida de un Locker

### 1. Eliges qué compartir

Elige un archivo, una foto, una nota, una grabación o una tarjeta de contacto. Locker quita primero, en tu dispositivo, los detalles ocultos compatibles de las fotos, como la ubicación. Si no puede, pregunta antes de enviar el original.

### 2. Tu dispositivo crea una clave

Locker crea un **secreto de 256 bits** aleatorio y nuevo para cada Locker. No contiene nada sobre ti ni sobre tu código de acceso.

### 3. Tu dispositivo cifra

El secreto genera un **identificador público** (el nombre del Locker en el servidor) y una **llave de archivo**. Locker rellena el archivo para ocultar su tamaño exacto y lo cifra con AES-256-GCM, incluidos su nombre y su tipo. Consulta [Cómo funciona el cifrado](encryption.html).

### 4. Solo se suben datos cifrados

Locker solo sube el identificador, los datos cifrados y los ajustes de caducidad, aperturas y enlaces cortos. El servidor rechaza las subidas que contengan una llave, una frase de contraseña o un nombre de archivo. Donde se requiere acceso, tu dispositivo obtiene primero un token de subida anónimo del servicio de autorización y sube con él en lugar de tu código de acceso.

### 5. Compartes el enlace

En un enlace estándar, la llave va después de `#`. Los navegadores no envían esa parte al servidor. Los Lockers solo con frase de contraseña o con llave aparte también requieren el otro secreto.

### 6. Lo abren

El navegador del destinatario descarga los datos cifrados, los comprueba y los descifra en su dispositivo.

### 7. Se elimina

Locker elimina los datos al caducar o tras la última apertura permitida. Sin papelera de reciclaje ni copia de seguridad en la app.

## Lo que puede hacer el operador de un servidor

El operador puede ver los Lockers cifrados, sus tamaños redondeados y sus horas de caducidad, y puede eliminarlos. No puede leer el contenido ni encontrar ningún registro guardado de quién los creó o qué código de acceso se usó. Consulta [Nuestras promesas](promises.html) y [El modelo de amenazas](threat-model.html).
