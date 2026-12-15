<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Solicitudes de datos
description: Qué puede decir un operador de Locker ante solicitudes de datos y qué otros registros revisar.

Esta es una ficha técnica, no asesoramiento legal. Revisa todos los registros que controlas antes de responder a una solicitud. Nunca elimines nada que la ley te obligue a conservar.

## Una declaración que puedes adaptar

Contrasta esta declaración con tu instalación antes de usarla. Describe los registros de la aplicación. Tu servidor web, tu host, tus copias de seguridad y tu tienda pueden tener otros registros.

> PrivacySafe Locker cifra el contenido de los archivos en el navegador del remitente. En un enlace estándar, el secreto de descifrado va después de `#`. Los navegadores no envían esa parte en las solicitudes web. Otros modos requieren una llave aparte o una frase de contraseña. El servidor nunca recibe esos secretos y no puede descifrar los archivos guardados. Locker no tiene cuentas. No recopila ni guarda nombres, direcciones de correo, números de teléfono, nombres de usuario, contraseñas ni datos de pago. Donde se requiere acceso para crear Lockers, una invitación de un solo uso lo configura. Las Palabras o Emojis de acceso lo abren. Solo guardamos un identificador aleatorio, el plan, material de verificación sellado y el saldo de subidas. El acceso no caduca, y el acceso terminado se elimina por completo. La aplicación no guarda ningún registro que vincule un archivo guardado con el acceso que lo creó. No guarda direcciones IP ni historiales de subida. Los archivos cifrados se eliminan automáticamente al caducar.

## Lo que puede existir

- Lockers cifrados que aún no han caducado, con su tamaño, caducidad y aperturas restantes.
- Registros por acceso (consulta [Privacidad](privacy.html)) y hashes de invitaciones no usadas.
- Donde se usa el plugin de WordPress: huellas con clave de las referencias de gestión, eliminadas con cada acceso; las peticiones del plugin nunca se guardan (consulta [Qué guarda el servidor](what-the-server-keeps.html)).

## Busca también en otros sitios

Revisa también los registros del servidor web y del proxy (desactivados en las plantillas incluidas), los registros del hosting, las copias de seguridad, el historial de la shell y tu correspondencia. Por ejemplo, puede que tengas constancia de cómo compartiste una invitación. Un sitio web que otorga accesos, como uno que use el plugin de WordPress, guarda sus propios registros de quién tiene acceso. Locker no tiene ninguno de esos registros.
