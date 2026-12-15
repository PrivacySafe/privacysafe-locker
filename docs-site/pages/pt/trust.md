<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: No que você precisa confiar
description: O que a criptografia protege, por que apps web exigem confiança e como reduzir essa confiança.

## O que a criptografia protege

O Locker criptografa os arquivos no seu dispositivo antes do envio. Os links padrão levam a chave depois de `#`, e os navegadores não enviam essa parte nas solicitações web. Outros modos precisam de uma chave separada ou de uma frase-senha. Quem copiar os dados criptografados armazenados continua sem conseguir lê-los sem o segredo necessário.

## A única coisa em que você ainda confia

A criptografia não consegue proteger você do código que a executa. Seu navegador baixa o código do site do servidor sempre que você abre o Locker. Um servidor comprometido ou coagido poderia enviar a um único visitante um código alterado que expõe a chave dele, sem que mais ninguém perceba. Isso vale para todas as ferramentas de criptografia que funcionam como sites comuns, não só para o Locker.

## Como reduzir essa confiança

- **Use a extensão do navegador.** O código instalado não muda quando o site muda. Um servidor não consegue trocá-lo para uma única visita. Veja [Extensão do navegador](extension.html).
- **Execute seu próprio Locker.** Você controla o servidor. Veja [Hospedagem própria](self-hosting.html).
- **Confira o código.** O Locker é 100% software livre e de código aberto (FLOSS), sob a GNU AGPL v3 ou posterior. Qualquer pessoa pode comparar o código-fonte público com o código que um servidor entrega. Cada versão vem com somas de verificação SHA-256 dos seus pacotes.
- **Use o endereço onion** onde houver. Ele evita consultas DNS públicas e autoridades certificadoras para esse endereço. Seu provedor de rede transporta o tráfego criptografado, mas não consegue ver qual servidor do Locker você usa.

## O que o Locker faz a respeito

Uma política de segurança rígida protege cada página. Ela só executa os scripts do próprio Locker, não carrega nada de outros sites e não tem código embutido na página. Isso evita muitos ataques de injeção de código, mas não impede que um servidor mude de propósito os próprios scripts. Veja [O modelo de ameaças](threat-model.html).
