<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Administración
description: Gestiona invitaciones, accesos, planes, límites y limpieza con la herramienta de administración por SSH.

No hay interfaz web de administración. Conéctate por SSH y ejecuta la herramienta de administración como la cuenta del servicio:

```bash
privacysafe-locker-admin COMMAND [options]
```

Los comandos de acceso se comunican con el servidor en ejecución. Piden el código de acceso en lugar de aceptarlo en la línea de comandos. El comando `revoke` pide confirmación. Los comandos de eliminación muestran una vista previa hasta que añades `--execute`. Usa `--offline` solo con el servidor detenido. Los comandos cambian el estado actual sin registrar nada ni guardar historial.

## Invitaciones y acceso

| Comando | Qué hace |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Crea una invitación de un solo uso. Se muestra una vez; solo se guarda su hash. El acceso resultante no caduca. |
| `invite-cancel` | Cancela una invitación sin usar |
| `access-status` | Si existe y cuál es su plan |
| `tier-set --tier T` | Cambia el plan sin reiniciar el uso |
| `revoke` | Termina el acceso para siempre y elimina sus registros. Escribe REVOKE para confirmar después de verificar la compra. |
| `maintenance` | Limpia invitaciones caducadas y operaciones interrumpidas |

## Límites

| Comando | Qué hace |
|---|---|
| `limits-policy` | Muestra los cuatro planes y los límites del servidor |
| `limits-show` | Límites vigentes y lo que queda |
| `limits-set --uploads N --bytes N --max-file N` | Límites personalizados para un acceso |
| `limits-clear` | Vuelve a los límites del plan |
| `allowance-reset` | Devuelve la cuota completa al instante |

## Lockers y denuncias

Locker elimina automáticamente los elementos caducados. Usa la herramienta para eliminar Lockers con más de un número determinado de días. También puedes retirar un Locker denunciado (`disable` con su código). La herramienta no puede identificar quién lo creó porque esa información no se guarda.

## El plugin de WordPress

Usa `provision-token` para crear el token del [plugin de WordPress](wordpress-plugin.html). Locker lo muestra una vez. Las solicitudes solo se aceptan durante unos minutos y no se guardan.

## Precios de mercado para Cripto y pagos

Las conversiones de moneda de las tarjetas de contacto usan precios públicos. El instalador configura un servicio de precios aparte. Está desactivado por defecto. Para activarlo:

1. Guarda tu llave de API de CoinGecko en `/etc/privacysafe-locker/coingecko.key` con lectura solo para root. Usa `sudo install -m 0400 /dev/null` para crear ese archivo y luego `sudoedit` para editarlo. Así la llave no queda en el historial de tu shell.
2. Ejecuta una vez: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Comprueba tu plan, tus créditos y la información pública de los tokens CIA y AUDD.
3. Configura `MD_TRANSPORT=subscription` en `/etc/privacysafe-locker/market-data.env`. Añade `MD_PUBLISH_CONFIRMED=yes` solo si CoinGecko te ha confirmado por escrito que puedes publicar este feed. Después ejecuta `sudo systemctl enable --now privacysafe-locker-market-data`.

El servicio solicita una lista fija de activos según un horario fijo, unas 108.000 solicitudes al mes. Un presupuesto mensual estricto limita el uso. No envía a CoinGecko información sobre tus miembros. Todas las demás funciones de Locker funcionan sin él. Consulta `tools/market-data/README.md` para más detalles.

## Mantenimiento y comprobaciones

| Comando | Qué hace |
|---|---|
| `doctor` | Comprobaciones de solo lectura de permisos de carpetas, índices y archivos de historial; sin datos de clientes |
| `privacy-audit` | Comprobación de solo lectura de los ajustes de privacidad. No verifica tu host, proxy ni copias de seguridad. |
| `defense-audit` | Muestra los límites de frecuencia y el espacio libre para subidas |
| `temp-cleanup` | Elimina subidas sin terminar de más de 24 horas |
| `purge-older DAYS` | Muestra qué Lockers con más de DAYS se eliminarían; añade `--execute --confirm-all` para eliminarlos |

Ejecuta `privacysafe-locker-admin help` para ver la lista completa de comandos y opciones.
