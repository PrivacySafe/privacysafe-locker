<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Glosario
description: Términos clave de Locker.

| Término | Significado |
|---|---|
| **Locker** | Algo que compartiste (un archivo, una nota o una tarjeta de contacto), cifrado y con caducidad. |
| **Enlace** | La dirección de un Locker. En un enlace estándar, la parte tras el `#` es su clave; un enlace solo con frase de contraseña no contiene clave, y una clave enviada aparte viaja por su cuenta. |
| **Clave** | El secreto que descifra un Locker. Nunca se envía al servidor. |
| **Frase de contraseña** | Un secreto para un solo Locker, que se da al destinatario aparte del enlace: necesario junto con el enlace, o por sí solo (solo frase de contraseña). No es tu frase de recuperación. |
| **Enlace corto** | Una dirección más corta que lleva al mismo Locker; la clave sigue tras el `#`. |
| **Ver una vez** | Un Locker que se abre una vez y después se elimina. |
| **Acceso** | Permiso para crear Lockers en un servidor que lo exige. Nunca abre archivos. |
| **Invitación** | Un código de un solo uso o un enlace de configuración que configura el acceso; si no se usa, caduca (7 días por defecto). |
| **Código de revocación** | Un código que se muestra una vez al configurar (`PSR-…`). Solo puede terminar tu acceso, de inmediato y para siempre; no puede abrir nada. Revocar no cancela la facturación. |
| **Código de acceso** | `PSF-XXXX-XXXX-XXXX`: identifica tu acceso, no es secreto y por sí solo no abre nada. |
| **Palabras o Emojis de acceso** | Las cuatro palabras o emojis que eliges en una cuadrícula de 32, tras tu código de acceso, para abrir tu acceso. |
| **Frase de recuperación** | Opcional: 24 palabras que se muestran una vez si decides crearla al configurar el acceso. Te permite recuperar el acceso tú mismo si pierdes tu código de acceso o tus Palabras o Emojis de acceso. Locker nunca la guarda ni la vuelve a mostrar. No es la frase de contraseña de ningún Locker. |
| **{{ui:tabRecovery}}** | Una clave aleatoria escrita como 12 a 24 palabras, creada por la herramienta Secretos para tus propios registros, con una comprobación integrada que detecta una palabra mal escrita. No es tu frase de recuperación. |
| **Plan** | Starter, Plus, Max o Pro: cuánto puedes subir. |
| **Nearby** | Transferencia local directa entre dos dispositivos, emparejados con códigos QR (beta). |
| **Códigos de cámara** | Transferencia local mediante códigos QR, sin red. |
| **Efímero** | Nada se guarda más de lo necesario: los Lockers caducan. |
| **Conocimiento cero** | El servidor no puede leer lo que compartes. |
