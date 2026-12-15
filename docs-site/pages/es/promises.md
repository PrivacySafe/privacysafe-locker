<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Nuestras promesas de seguridad y privacidad
menu: Nuestras promesas
description: Nuestras promesas de seguridad y privacidad, cómo las probamos y dónde termina la protección.

Cada promesa explica cómo la cumplimos y cómo la probamos. Puedes revisar tú mismo el código fuente público.

## Lo que prometemos

### 1. No podemos leer lo que compartes

Locker cifra el contenido en tu dispositivo antes de subirlo. **Cómo se cumple:** La llave va después de `#` en el enlace o en una llave aparte o frase de contraseña. Nunca llega al servidor. **Cómo se prueba:** Ciframos con el código real del sitio web y de la extensión y comprobamos que la copia del servidor no contiene nada del original.

### 2. Tu acceso nunca abre archivos

Las invitaciones, los códigos de acceso, las Palabras o Emojis de acceso y los planes solo permiten crear Lockers. **Cómo se cumple:** Cada Locker tiene una llave nueva, sin relación con tu código de acceso. **Cómo se prueba:** Probamos un token de aprovisionamiento robado, Palabras de acceso, una invitación, un código de revocación, la dirección pública de un Locker y la llave de otro Locker. Ninguno abre el Locker.

### 3. Sin cuentas convencionales ni perfiles personales

Sin cuenta convencional: ni nombre, ni correo, ni teléfono, ni usuario, ni contraseña. Tu acceso es un registro opaco de tu cupo. **Cómo se cumple:** Invitaciones de un solo uso y Palabras o Emojis de acceso. La facturación queda fuera de Locker. **Cómo se prueba:** Revisamos los registros de acceso en busca de información identificativa.

### 4. Subidas anónimas, sin vínculo guardado entre acceso y archivos

**Cómo se cumple:** Donde crear Lockers requiere acceso, el trabajo lo hacen dos servicios separados. El servicio de autorización comprueba tu acceso y firma un token de subida cegado; nunca ve el token, tus archivos ni tus Lockers. El servicio de almacenamiento acepta ese token anónimo y nunca recibe tu código de acceso, así que no puede saber de qué acceso viene una subida. El cupo cuenta el uso, no qué Lockers creas. **Cómo se prueba:** Comprobamos que las subidas solo llevan el token y, después de subir, buscamos cada identificador de Locker en los registros de acceso. No hay ninguno.

### 5. Guardamos lo mínimo posible, durante el menor tiempo posible

Locker elimina al instante los Lockers caducados y los accesos terminados. Las copias de seguridad del operador quedan fuera de la app. Intencionadamente, no guarda direcciones IP, datos del navegador, historiales de visualización ni registros de administración. Los límites de frecuencia usan identificadores temporales en memoria. Pueden quedar marcas de tiempo del sistema de archivos, y los registros del hosting y del proxy necesitan una revisión aparte. **Cómo se prueba:** Revisamos toda la salida del servidor durante subidas, descargas y fallos en busca de direcciones, identificadores y cadenas del navegador.

### 6. Sin seguimiento ni analítica de terceros

Sin analíticas, rastreadores, scripts, fuentes ni imágenes externas. No se envían referentes. **Cómo se prueba:** Cargamos cada pantalla y buscamos solicitudes externas, cookies y almacenamiento sobrante.

### 7. Locker minimiza lo que queda en el navegador

Locker no guarda llaves de archivo, frases de contraseña ni contenido. La extensión guarda brevemente los enlaces para compartir terminados en el almacenamiento de sesión. Tu dispositivo guarda una llave que solo sirve para eliminar (no puede abrir el Locker) y tus ajustes. Los navegadores y sistemas operativos pueden conservar sus propios datos. **Cómo se prueba:** Buscamos la llave, la frase de contraseña y el contenido en todos los almacenes del navegador de ambos dispositivos.

### 8. Los secretos empiezan ocultos para quien esté cerca

Las llaves, los códigos QR y las frases de contraseña empiezan ocultos. Locker los vuelve a ocultar cuando cambias de app.

### 9. Es software libre que puedes revisar

Locker es 100 % software libre y de código abierto (FLOSS), incluidas sus pruebas. Tiene licencia GNU AGPL v3 o posterior. Cualquiera puede leerlo, ejecutarlo y verificarlo.

### 10. Nearby no necesita un servicio de señalización

Nearby (beta) usa códigos de cámara para emparejar dispositivos y luego envía los archivos directamente. No necesita servidor de señalización, STUN ni TURN. Los dispositivos y las redes aún pueden ver los detalles de la conexión. Nearby no es un transporte de Tor ni de I2P.

## Lo que ningún servicio puede prometer

- **El código que recibes.** Un servidor controla el JavaScript que entrega y podría cambiarlo. La [extensión del navegador](extension.html) ejecuta código instalado. El código fuente público muestra lo que el servidor debería entregar.
- **Tamaños y horas.** El servidor ve los tamaños cifrados, la caducidad y la hora de las solicitudes. El tamaño puede dar pistas sobre la longitud del contenido.
- **Tus dispositivos.** El malware o los navegadores comprometidos pueden ver lo mismo que tú.
- **Registros fuera de Locker.** Tu red, tu host y el sitio web donde compraste pueden guardar sus propios registros.
- **Anonimato en la red.** Los tokens de subida anónimos ocultan de qué acceso viene una subida, no desde dónde te conectas. Quien observe el servicio o tu red podría relacionar solicitudes por la hora. Usa Tor para ocultar tu dirección.

Consulta [El modelo de amenazas](threat-model.html).
