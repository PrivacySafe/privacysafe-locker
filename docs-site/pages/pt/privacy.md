<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Privacidade
description: Veja o que o servidor guarda, o que seu navegador mantém e como o Locker ajuda a proteger sua tela.

O Locker é **efêmero**: todo Locker expira e é excluído. Ele também é de **conhecimento zero**: o servidor guarda dados criptografados sem as chaves para lê-los.

## O que o servidor guarda

- **Lockers criptografados** até a validade, com identificadores aleatórios. O servidor guarda o tamanho, a validade e as aberturas restantes. Os identificadores incluem o dia do envio. Lockers excluídos deixam um marcador vazio até a limpeza daquele dia.
- **Por código de acesso** (quando exigido): um identificador aleatório, o plano, as Palavras ou Emojis de acesso lacrados, o saldo de envios e impressões digitais de mão única, com chave, da frase de recuperação (se houver) e do código de revogação. Sem data de validade, sem histórico e sem nenhum registro que ligue o acesso a um Locker. O acesso encerrado é excluído por completo.
- **Só na memória:** contadores temporários de taxa por endereço, com impressões digitais que mudam a cada hora.
- **Links curtos** (ativados por padrão): uma associação entre um código curto e o identificador de um Locker, nunca a chave dele.

Alguns registros de data e hora do sistema de arquivos podem permanecer.

## O que ele nunca guarda

O aplicativo não guarda nomes, dados de pagamento, endereços IP, detalhes do navegador, históricos de envio ou download, nem associações entre códigos de acesso e Lockers. O app compatível nunca envia nomes de arquivos, conteúdo nem chaves. O servidor vê os detalhes das solicitações enquanto cuida das conexões. Você ainda precisa confiar nos registros do seu host e no código que o servidor entrega. Para proteger o serviço, uma origem que o inunda pode ser bloqueada por um tempo: esse registro fica só na memória, termina em no máximo 24 horas e nunca é guardado como log. Os administradores também podem bloquear endereços, redes e operadoras de rede (ASN).

## O que seu navegador mantém

Seu navegador guarda uma chave que só serve para excluir os Lockers criados neste dispositivo. Ela não consegue abri-los. Ele também guarda o idioma e as configurações, além do seu código de acesso se você escolher lembrá-lo. Sua sessão dura o tempo da aba. O Locker não guarda conteúdo, chaves de arquivo nem frases-senha. A extensão guarda por pouco tempo os links concluídos no armazenamento de sessão. Navegadores e sistemas operacionais podem guardar os próprios dados.

## Pessoas por perto

O Locker esconde chaves, códigos QR e frases-senha até você selecionar **Mostrar**. Ele os esconde de novo quando você troca de app. Copie sem revelar. **{{ui:ssLabel}}** esconde tudo quando você troca de app. Veja [Assistentes de IA e captura de tela](ai-assistants.html).

## Fora do aplicativo

Sua rede, seu host, os proxies e os backups ficam fora do Locker. As configurações de nginx fornecidas desativam os logs de acesso e o cache do proxy. O Tor ou uma VPN podem reduzir a exposição na rede, mas não eliminam a análise de tráfego. O Nearby não é um transporte do Tor nem do I2P. A loja da Ivy Cyber mantém os próprios registros de cobrança. Para proteger sua privacidade, o acesso e a cobrança são gerenciados separadamente. Revogar o acesso não cancela a cobrança. Fale com o suporte para cancelar a cobrança ou pedir um acesso substituto. O Locker nunca avisa o suporte nem a cobrança de que um acesso terminou. Veja [Solicitações de dados](data-requests.html).
