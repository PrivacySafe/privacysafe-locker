<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Plugin de WordPress
description: Gestiona el acceso a Locker en WordPress. Envía correos de configuración, cambia niveles, termina o reemplaza el acceso. Sin pagos ni acceso a archivos.

El plugin de WordPress de PrivacySafe Locker permite a los sitios web dar acceso a Locker a sus miembros. El sitio web decide quién cumple los requisitos. El plugin configura el acceso y envía el correo de invitación. Funciona en cualquier sitio de WordPress sin plugin de comercio. Los pagos quedan aparte.

## Lo que hace

- **Crear acceso:** Crea una invitación de un solo uso y envía por correo un enlace de configuración (`#invite=…`). Abrir el enlace solo rellena la invitación. Seleccionar **{{ui:agContinue}}** la usa. Locker solo recibe el hash de la invitación y el nivel, no un nombre, un correo ni un ID de WordPress. El correo usa el idioma de WordPress del miembro.
- **Acciones de soporte** en el perfil de cada usuario (para usuarios con la capacidad *manage_privacysafe_locker*): reenviar correos de configuración, cancelar invitaciones sin usar, cambiar niveles, **terminar el acceso** o **reemplazar el acceso** con una invitación nueva tras terminar el anterior. Terminar el acceso es permanente y requiere confirmación.
- **El estado actual** aparece cuando soporte abre un perfil: invitación pendiente, configuración en curso, activo, configuración necesaria o no se puede verificar. Si alguien revoca su propio acceso, el estado refleja que ya no existe. WordPress no recibe el motivo.

Otorga acceso en el código del sitio web con `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. El acceso automático para nuevos registros está desactivado por defecto. Solo se aplica si el sitio define `PSL_LOCKER_AUTO_PROVISION_TIER`.

## Límites

- El token del plugin puede crear invitaciones y comprobar, cambiar de nivel o terminar los accesos que creó. No puede subir, abrir, listar ni eliminar Lockers, ver enlaces ni llaves, listar accesos ni ver los accesos creados con la herramienta de administración.
- Locker solo guarda huellas con llave del token y de las referencias. WordPress guarda la referencia actual de cada usuario, lee el nivel desde Locker sin guardarlo y conserva el secreto de la invitación solo hasta enviar el correo. Ninguna de las partes registra las solicitudes ni guarda historial de accesos anteriores.
- Las solicitudes usan HTTPS con validación de certificados y sin redirecciones. Las solicitudes fallidas o sin respuesta nunca cuentan como acceso terminado. Una respuesta tardía no puede quitar un acceso más reciente.

## Configuración

1. En el servidor de Locker, ejecuta `privacysafe-locker-admin provision-token`. Pon la línea que se imprime en `server.conf` y reinicia.
2. En `wp-config.php`, define `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` y `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Activa el plugin. Los administradores reciben la capacidad. Otórgala al personal de soporte según haga falta.

Al desinstalarlo se quitan las asociaciones y la capacidad del plugin. Los accesos existentes siguen activos hasta que se terminen en Locker.
