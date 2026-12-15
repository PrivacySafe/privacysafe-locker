<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: O que o servidor guarda
description: Veja quais registros o Locker guarda, por quanto tempo e o que ele nunca registra.

A primeira regra do Locker é simples: **informação que nunca é coletada não pode ser perdida, roubada nem entregue.** Em vez de anonimizar ou criptografar registros desnecessários sobre você, o Locker evita criá-los. Seus arquivos são criptografados no seu dispositivo. O servidor guarda só o que precisa para entregá-los e excluí-los.

## Nunca recebido, ou nunca guardado

O servidor nunca recebe nomes de arquivos em texto puro, conteúdo de arquivos, chaves de arquivo nem frases-senha. Eles estão criptografados ou ficam depois de `#` no link, e os navegadores não enviam essa parte ao servidor. O Locker não pede nomes, endereços de e-mail nem números de telefone. Ele não tem contas nem perfis e não guarda histórico de envios ou downloads. Ele não guarda endereços IP nem detalhes do navegador. Ele não guarda nenhum registro que ligue códigos de acesso aos Lockers que eles criaram.

## Guardado, e por quanto tempo

- **O Locker criptografado**, até a validade (14 dias no máximo) ou a última abertura permitida. Depois o Locker o exclui. O preenchimento esconde o tamanho original exato.
- **A validade e a contagem de aberturas**, excluídas junto com o Locker.
- **Um marcador contra reutilização** para cada identificador, até o fim do dia do envio.
- **Contadores de taxa**, guardados só na memória como impressões digitais com chave que mudam a cada hora. Nunca gravados em disco.
- **Registros de acesso**, apenas onde o acesso é exigido: um identificador aleatório, o plano, o saldo atual de envios (não um histórico de envios) e dados de verificação selados das suas Palavras ou Emojis de acesso. Apagados quando o acesso termina. Nada neles identifica você ou os liga aos seus Lockers.
- **Registros de provisionamento** (para acessos criados pelo plugin para WordPress): uma impressão digital com chave da referência de gerenciamento do acesso, excluída quando o acesso termina. As solicitações só são aceitas por alguns minutos e nunca são gravadas em disco.
- **Impressões digitais de revogação e recuperação:** impressões digitais de mão única, com chave, que não podem ser convertidas de volta nos seus códigos. Excluídas quando o acesso termina.

## Sem registros de requisições

O servidor não registra endereços das solicitações, identificadores, tokens nem detalhes do navegador. As configurações de nginx fornecidas desativam os logs de acesso, o cache e o buffer do proxy. A unidade do serviço descarta a saída do servidor e desativa os despejos de memória e a memória de troca para o serviço. Os comandos de administração só mudam o estado atual. Eles não guardam histórico.

## O que fica fora do Locker

O servidor vê as conexões enquanto processa as solicitações. Sua rede, seu provedor de hospedagem, os backups, os snapshots, o DNS e quem observa a rede ficam fora do Locker. O Tor ou uma VPN confiável podem reduzir a exposição na rede. Os horários de criação e alteração dos arquivos podem ficar no disco do servidor.

Para uma lista detalhada de registros e conexões, veja o [inventário de dados](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) e o [inventário de conexões de rede](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md).
