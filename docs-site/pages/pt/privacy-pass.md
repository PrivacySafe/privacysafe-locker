<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Autorização anônima de envios
description: Como o Locker autoriza envios sem que suas credenciais de acesso acompanhem seus arquivos criptografados.

Onde criar Lockers exige acesso, o Locker usa a autorização anônima de envios. Suas credenciais de acesso nunca acompanham seus arquivos criptografados: um serviço verifica seu acesso e outro serviço, separado, guarda seus Lockers.

## Como funciona

- **Obter um token:** Seu dispositivo prova seu acesso ao serviço de autorização, que verifica sua cota, desconta dela e assina um token para um envio. A assinatura é cega: o serviço de autorização nunca vê o token que assinou.
- **Enviar:** Seu dispositivo envia o Locker criptografado com esse token. O serviço de armazenamento verifica o token e o aceita uma única vez. Seu código de acesso, sua sessão e outros dados de acesso nunca chegam a ele.
- **Todos iguais:** Todos recebem tokens das mesmas poucas classes de tamanho, assinados com as mesmas chaves, que mudam a cada cinco minutos. Um token não diz de quem é.
- **Nada que os ligue:** O Locker não guarda qual token foi para quem nem qual envio o usou. Tokens gastos ficam só na memória até acabarem seus cinco minutos.

## O que ela protege e o que não protege

- **Ela protege de qual acesso veio um envio.** O serviço que guarda seus Lockers não consegue saber, e nada do que ele guarda liga seu acesso aos seus arquivos.
- **Ela não esconde seu endereço de rede nem o horário.** Os servidores ainda veem as conexões. Quem observar o serviço ou sua rede pode relacionar um envio a um token emitido logo antes. Use o Tor para esconder seu endereço.
- **Tokens já emitidos não podem ser cancelados um a um.** Encerrar o acesso interrompe na hora os novos tokens. Os já emitidos expiram em cinco minutos. Os Lockers que você compartilhou não são afetados.
- **Ela autoriza envios; não criptografa seus arquivos.** A criptografia dos arquivos é separada e usa chaves criadas no seu dispositivo. As assinaturas dos tokens usam RSA de 4096 bits, que um grande computador quântico poderia quebrar. Isso só permitiria enviar além da cota, nunca ler seus arquivos. Veja [Resistência quântica](quantum.html).

## Quando ela é usada

Onde criar Lockers exige acesso, todo envio a usa. Não há alternativa que mande seu acesso junto com um envio: se o Locker não conseguir um token, o envio para. Servidores que não exigem acesso não têm nada a autorizar.

## Detalhes técnicos

O Locker implementa a autorização anônima de envios com os padrões Privacy Pass do IETF (RFC 9576, RFC 9577 e RFC 9578, com assinaturas RSA cegas do RFC 9474), usando chaves de 4096 bits e uma implementação incluída no Locker. Por causa das chaves maiores, seus tokens não funcionam com outros softwares de Privacy Pass. Veja também [O que o servidor guarda](what-the-server-keeps.html).
