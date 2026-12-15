<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Alojamiento propio
description: Instala y ejecuta tu propio Locker con nginx o Apache, con o sin Tor.

PrivacySafe Locker es 100 % software libre y de código abierto (FLOSS), con licencia GNU AGPL v3 o posterior. Ejecuta tu propio servidor.

## Requisitos

Necesitas un servidor nuevo con Ubuntu 24.04 o 26.04 LTS, Debian 13 o Debian unstable, o Trisquel 12. Configura los registros DNS de tu dominio y de su alias `www.`. Abre los puertos 80 y 443 y asegúrate de tener acceso SSH. Docker también es compatible.

## Instalación

```bash
sudo ./install.sh
```

Introduce tu dominio principal (por ejemplo `privacysafe.example`). Elige si quieres servir el alias `www.`, que redirige al dominio principal. Introduce una dirección de correo para los avisos de certificados. El instalador comprueba el servidor antes de hacer cambios y se detiene si falla alguna comprobación. Instala y verifica todo y luego muestra la dirección onion. Consulta `deploy/FRESH_OS_INSTALL.md` en el código fuente para la instalación desatendida y otras opciones. La configuración guiada tiene nueve pasos cortos: despliegue, planes del servicio, dirección del sitio y servidor web, HTTPS, Tor, información de contacto pública, protección contra abusos, actualizaciones de seguridad y una revisión de cada cambio antes de instalar nada. Los enlaces cortos están activados de forma predeterminada. En el paso 3 puede indicar un dominio corto propio para enlaces aún más cortos; solo redirige a su Locker, y quienes entran por onion siempre reciben enlaces onion. Los precios de mercado son opcionales y se configuran en los ajustes avanzados. Al final comprueba que todo funciona, no solo que se ejecuta.

Las instalaciones nuevas son un despliegue **TEST** gratuito y abierto a todos: 25 MB por Locker, guardados hasta 3 días. Elige **PRODUCTION** (`--production`) para acceso por invitación, niveles y autorización anónima de subidas.

## Lo que configura

- **Locker** se ejecuta con una cuenta de servicio. Guarda los Lockers cifrados en una carpeta privada con nombre aleatorio dentro del directorio de datos (por defecto `/var/lib/privacysafe-locker`; usa `--data-dir` para cambiarlo y `--prefix` para la ubicación de la aplicación). El instalador crea la carpeta una vez. Nunca se renombra.
- **nginx o Apache**, reforzados con solo TLS 1.3, HSTS, encabezados de seguridad estrictos y **registros de acceso desactivados**. Se rechazan los nombres de host desconocidos y la dirección IP sola.
- **Un sitio onion de Tor** para todo Locker, anunciado al Tor Browser.
- **Certificados** de Let's Encrypt, renovados automáticamente.
- **Actualizaciones**: el instalador actualiza primero todos los paquetes. nginx y tor proceden de sus propios proyectos. Las actualizaciones de seguridad se instalan automáticamente, incluidas las de Node.js.
- **Limpieza** de los Lockers caducados.
- **Protección contra abusos**: bloqueos breves y automáticos de las fuentes que inundan el sitio (solo en memoria, nunca registrados) y los bloqueos que configures tú. Consulta `docs/ABUSE_PROTECTION.md` en el código fuente.

## Configuración

Configura la retención, los tamaños de archivo, los límites de frecuencia, los enlaces cortos, el acceso, los planes y la conexión con WordPress en `server.conf`. Este archivo también fija la dirección de las guías de ayuda y las direcciones onion de los sitios enlazados para quienes visitan por Tor. Consulta `docs/CONFIGURATION.md` en el código fuente.

Gestiona el servidor por SSH con `privacysafe-locker-admin`. Consulta [Administración](administration.html).

## Obtener el código fuente

Consigue el código fuente en [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), con licencia GNU AGPL v3 o posterior.

## Nearby (experimental)

Nearby está en beta y activado por defecto. Para desactivarlo, configura `"nearby": {"enabled": false}` en la configuración del servidor y reinícialo. Cada persona también puede desactivarlo en Transferencia local. Los servicios onion nunca ofrecen Nearby.
