<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Preguntas frecuentes
menu: Preguntas frecuentes
description: Respuestas rápidas sobre acceso, enlaces, frases de contraseña, límites, teléfonos, Tor y privacidad.

## Usar Locker

### ¿Necesito una cuenta?

No. Cualquiera puede abrir un Locker sin cuenta. En servidores que requieren acceso para crear Lockers, usa un código de acceso y cuatro Palabras o Emojis de acceso. También puedes configurar una frase de recuperación opcional. Sin correo ni contraseña. Consulta [Acceso](access.html).

### ¿Cómo consigo acceso?

Selecciona **{{ui:agSeePlans}}** y elige un plan, o pregunta al operador de tu Locker. Recibirás un correo de configuración. Abre el enlace y selecciona **{{ui:agContinue}}**, o elige **{{ui:agHaveInvite}}** y pega tu invitación. Consulta [Primeros pasos](get-started.html#get-access).

### ¿Puedo cambiar de plan?

Sí. Da a soporte tu **{{ui:refLabel}}**, que está en **{{ui:settings}}**. El código por sí solo no abre nada, así que es seguro compartirlo con soporte. Consulta [Planes](plans.html).

### ¿Puedo terminar mi acceso yo mismo?

Sí, en cualquier momento. Usa el código de revocación de la configuración. Elige **{{ui:rvLink}}** en la pantalla de acceso. La revocación es inmediata y permanente. Los archivos compartidos no se ven afectados. Revocar el acceso no cancela la facturación. Para eso, contacta con soporte. Consulta [Acceso](access.html).

### ¿Quién puede abrir un Locker que envío?

Cualquiera que tenga el enlace completo. Una frase de contraseña o una llave aparte añaden otro secreto. Considera **{{ui:loViewOnce}}**. Consulta [Compartir](sharing.html).

### ¿Cuánto dura un Locker?

Hasta su caducidad o su límite de aperturas. Ambos se fijan al seleccionar **{{ui:lockIt}}**. Después Locker elimina los datos cifrados.

### ¿Puedo eliminar un Locker antes?

Sí. En el dispositivo que lo creó, selecciona **{{ui:deleteNow}}** en **{{ui:more}}**.

### ¿De qué tamaño puede ser un archivo?

100 MB por defecto. Tu límite aparece en la pantalla de inicio. Consulta [Planes](plans.html).

### ¿Es seguro enviar el enlace por una app de chat?

Las vistas previas de enlaces no gastan una apertura. El archivo cifrado no se descarga hasta que alguien selecciona **{{ui:openBtn}}**. Aun así, quien lea el chat puede ver el enlace. Para archivos delicados, añade una frase de contraseña y envíala por separado.

### ¿Y si pierdo el enlace u olvido la frase de contraseña?

El servidor nunca recibe las llaves ni las frases de contraseña de los enlaces, así que nadie puede recuperarlas por ti. Crea un Locker nuevo.

### ¿Funciona en mi teléfono?

Sí. Usa cualquier navegador móvil moderno sin instalar nada. Para escanear códigos de cámara necesitas un navegador con lector QR, como Chrome en Android.

### ¿Puedo usarlo en otro idioma, o en modo claro u oscuro?

Sí. Elige entre 17 idiomas con el globo de la cabecera. Locker sigue por defecto el tema de tu dispositivo. Elige Claro u Oscuro en **{{ui:thAppearance}}** dentro de **{{ui:settings}}**. Consulta [Idiomas y accesibilidad](languages-accessibility.html).

## Privacidad y seguridad

### ¿Puede PrivacySafe o el servidor leer mis archivos?

No. Locker cifra los archivos en tu dispositivo. En un enlace estándar, la llave va después de `#`, y los navegadores no envían esa parte al servidor. Consulta [Cómo funciona el cifrado](encryption.html).

### ¿Qué sabe el servidor sobre mí?

Lo mínimo posible. La aplicación no guarda nombres, correos, cuentas ni direcciones IP. Guarda Lockers cifrados, tamaños redondeados y horas de caducidad. Consulta [Privacidad](privacy.html).

### ¿Podría alguien adivinar el enlace de un Locker?

Un enlace estándar contiene un secreto aleatorio de 256 bits, por lo que adivinarlo no es práctico. Los enlaces solo con frase de contraseña son tan fuertes como su frase.

### ¿Está Locker a salvo de las futuras computadoras cuánticas?

Los archivos guardados usan cifrado simétrico (AES-256). Sus llaves nunca usan intercambio de llaves públicas. Está pensado para resistir ataques cuánticos. Una frase de contraseña débil sigue siendo débil.

### ¿Funciona Locker con Tor?

Sí, incluidas las direcciones onion. Tor Browser bloquea Nearby; los códigos de cámara y los Lockers normales funcionan.

### ¿Mi acceso abre mis archivos?

No. Tu código de acceso y tus Palabras o Emojis de acceso te permiten crear Lockers. Para abrir uno, necesitas su enlace y su frase de contraseña, si la tiene.

### ¿Qué hago si alguien conoce mis Palabras o Emojis de acceso?

Usa tu frase de recuperación para elegir otros, termina tu acceso con tu código de revocación, o contacta con el soporte con tu código de acceso. Nada de esto puede abrir ningún Locker. Por tu privacidad, acceso y facturación se gestionan por separado. Revocar el acceso no cancela la facturación. Contacta con el soporte para cancelar la facturación o pedir un acceso de reemplazo.

## Gestionar Locker

### ¿Es Locker software libre?

Sí. PrivacySafe Locker es 100 % software libre y de código abierto (FLOSS), con licencia GNU AGPL versión 3 o posterior. Consulta [Licencia](license.html).

### ¿Puedo tener mi propio Locker?

Sí. Consulta [Alojamiento propio](self-hosting.html) y [Administración](administration.html).

### ¿Dónde informo de un problema?

Los errores, en [psafe.ly/bugs](https://psafe.ly/bugs); los problemas de seguridad, en privado a security@privacysafe.net. Nunca incluyas el enlace, la clave ni la frase de contraseña de un Locker.
