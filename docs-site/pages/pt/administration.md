<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Administração
description: Gerencie convites, acessos, planos, limites e limpeza com a ferramenta de administração via SSH.

Não há interface web de administração. Conecte-se por SSH e execute a ferramenta de administração com a conta do serviço:

```bash
privacysafe-locker-admin COMMAND [options]
```

Os comandos de acesso se comunicam com o servidor em execução. Eles pedem o código de acesso em vez de aceitá-lo na linha de comando. O comando `revoke` pede confirmação. Os comandos de exclusão mostram uma prévia até você adicionar `--execute`. Use `--offline` só com o servidor parado. Os comandos mudam o estado atual sem registrar nada nem manter histórico.

## Convites e acesso

| Comando | O que faz |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Cria um convite de uso único. Mostrado uma vez; só o hash é guardado. O acesso resultante não expira. |
| `invite-cancel` | Cancela um convite não usado |
| `access-status` | Se ele existe e qual é o plano |
| `tier-set --tier T` | Muda o plano sem zerar o uso |
| `revoke` | Encerra o acesso de forma permanente e exclui os registros. Digite REVOKE para confirmar depois de verificar a compra. |
| `maintenance` | Limpa convites expirados e operações interrompidas |

## Limites

| Comando | O que faz |
|---|---|
| `limits-policy` | Mostra os quatro planos e os limites do servidor |
| `limits-show` | Limites em vigor e o que resta |
| `limits-set --uploads N --bytes N --max-file N` | Limites personalizados para um acesso |
| `limits-clear` | Volta aos limites do plano |
| `allowance-reset` | Devolve a cota inteira na hora |

## Lockers e denúncias

O Locker remove automaticamente os itens expirados. Use a ferramenta para remover Lockers com mais de um número definido de dias. Você também pode tirar do ar um Locker denunciado (`disable` com o código dele). A ferramenta não consegue identificar quem o criou, porque essa informação não é guardada.

## O plugin para WordPress

Use `provision-token` para criar o token do [plugin para WordPress](wordpress-plugin.html). O Locker o mostra uma vez. As solicitações só são aceitas por alguns minutos e não são guardadas.

## Preços de mercado para Cripto e pagamentos

As conversões de moeda dos cartões de contato usam preços públicos. O instalador configura um serviço de preços separado. Ele vem desativado. Para ativá-lo:

1. Guarde sua chave de API da CoinGecko em `/etc/privacysafe-locker/coingecko.key`, com leitura só para root. Use `sudo install -m 0400 /dev/null` para criar o arquivo e depois `sudoedit` para editá-lo. Assim a chave fica fora do histórico do shell.
2. Execute uma vez: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Ele verifica seu plano, seus créditos e as informações públicas dos tokens CIA e AUDD.
3. Defina `MD_TRANSPORT=subscription` em `/etc/privacysafe-locker/market-data.env`. Adicione `MD_PUBLISH_CONFIRMED=yes` só se a CoinGecko tiver confirmado por escrito que você pode publicar este feed. Depois execute `sudo systemctl enable --now privacysafe-locker-market-data`.

O serviço consulta uma lista fixa de ativos em um horário fixo, cerca de 108.000 solicitações por mês. Um orçamento mensal rígido limita o uso. Ele não envia à CoinGecko nenhuma informação sobre seus membros. Todos os outros recursos do Locker funcionam sem ele. Veja `tools/market-data/README.md` para detalhes.

## Manutenção e verificações

| Comando | O que faz |
|---|---|
| `doctor` | Verificações somente leitura de permissões de pastas, índices e arquivos de histórico; sem dados de clientes |
| `privacy-audit` | Verificação somente leitura das configurações de privacidade. Não verifica seu host, proxy nem backups. |
| `defense-audit` | Mostra os limites de taxa e o espaço livre para envios |
| `temp-cleanup` | Remove envios inacabados com mais de 24 horas |
| `purge-older DAYS` | Mostra uma prévia de quais Lockers com mais de DAYS seriam excluídos; adicione `--execute --confirm-all` para excluí-los |

Execute `privacysafe-locker-admin help` para ver a lista completa de comandos e opções.
