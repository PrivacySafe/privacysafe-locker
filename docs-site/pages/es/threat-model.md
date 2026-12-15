<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: El modelo de amenazas
description: De quién te protege Locker, qué pueden ver y dónde termina la protección.

Entiende de quién te protege Locker y cuáles son los límites de esa protección.

## Alguien que observa la red

Esto incluye a tu proveedor de internet, al operador de la wifi o a cualquiera que vigile la red. **Pueden ver** que usas un servidor de Locker y, más o menos, cuántos datos viajan. **No pueden ver** lo que compartes, gracias a HTTPS y al cifrado en tu dispositivo. La llave del enlace nunca llega al servidor. Tor puede ocultar el destino a quienes observan localmente.

## El operador del servidor, o quien entre en él

**Pueden ver** los Lockers cifrados, sus tamaños cifrados exactos, sus horas de caducidad y sus recuentos de aperturas. Mientras gestionan solicitudes, también pueden ver direcciones IP y horas. Ningún registro en disco vincula los códigos de acceso con los Lockers. Pueden eliminar Lockers o negar el servicio, pero no pueden descifrar el contenido sin las llaves. **El límite:** El operador controla el JavaScript que llega a tu navegador y podría cambiarlo en una visita posterior. La extensión instalada y el código fuente público ayudan a reducir este riesgo. Ninguna app web lo elimina por completo.

## Transferencias Nearby

Los dispositivos se emparejan mediante códigos QR en lugar de un servidor. Tras emparejarse, el otro dispositivo puede ver tu dirección de red y los nombres y tamaños de los archivos. Las redes pueden ver los tiempos y el volumen. Mantén en privado los códigos de emparejamiento. Una VPN puede no ocultar todas las direcciones. Nearby no es un transporte de Tor ni de I2P. Usa Tor o los códigos de cámara si esto te importa.

## El proveedor de alojamiento

El host puede ver lo que ve el operador del servidor, más los registros de red que guarde. Locker desactiva los registros de acceso en los ajustes de su servidor web. Revisa por separado los ajustes de tu proveedor de hosting.

## El sitio web que otorga el acceso

El sitio web que otorga accesos, como la tienda de Ivy Cyber o un sitio que use el plugin de WordPress, puede crear invitaciones. Solo puede comprobar, cambiar de nivel o terminar los accesos que creó. Guarda sus propios registros. **No puede** subir, abrir, listar ni eliminar Lockers, ni ver enlaces ni llaves. Consulta [Plugin de WordPress](wordpress-plugin.html).

## Alguien que conoce tu acceso

Alguien con tu código de acceso y tus Palabras o Emojis de acceso podría usar tu cuota para crear Lockers. **No puede** abrir ningún Locker con ese acceso. Termina el acceso con tu código de revocación, usa tu frase de recuperación para elegir nuevas Palabras o Emojis de acceso, o contacta con soporte con tu código de acceso.

## Alguien con el enlace de un Locker

**Con un enlace estándar, pueden** abrir ese Locker porque el enlace contiene la llave. Otros modos requieren además una frase de contraseña o una llave aparte. Comparte los enlaces solo con el destinatario. Considera un límite de aperturas o Ver una vez. **No pueden** usar el enlace para abrir ningún otro Locker.

## Alguien con un enlace solo con frase de contraseña

**Pueden** descargar los datos cifrados e intentar adivinar la frase de contraseña sin conexión. scrypt hace que cada intento sea costoso. Ocho o más palabras generadas (88 bits con ocho palabras) hacen que adivinarla no sea práctico. Cuatro palabras solas no.

## Alguien a tu lado

**Podrían** ver tu pantalla. Locker oculta llaves, códigos QR y frases de contraseña hasta que los muestras, y los vuelve a ocultar cuando cambias de app. Con Nearby, comparad en persona los ocho emojis en ambas pantallas. Que coincidan no demuestra la identidad de la otra persona.

## Alguien con tu dispositivo

Locker no guarda contenido ni llaves de archivo. Los navegadores y sistemas operativos pueden conservar sus propios datos. Tu dispositivo guarda una llave que solo sirve para eliminar los Lockers que creó, y tu código de acceso si elegiste recordarlo.

## Alguien que sube algo dañino

El servidor no puede leer el contenido de los Lockers. Los archivos que pueden ejecutar código son solo para descargar y muestran un aviso. Cualquiera puede denunciar un Locker en la página de abusos del operador usando su código. El código no puede abrir el Locker.

## Fuera del modelo

La protección no cubre el malware, los navegadores comprometidos, la retención de datos del sistema ni las capturas de pantalla privilegiadas. Los destinatarios pueden guardar lo que envías. Eso forma parte de compartir.
