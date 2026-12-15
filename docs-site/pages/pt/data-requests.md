<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Solicitações de dados
description: O que um operador do Locker pode dizer sobre solicitações de dados e quais outros registros verificar.

Esta é uma ficha técnica, não aconselhamento jurídico. Verifique todos os registros que você controla antes de responder a uma solicitação. Nunca apague nada que a lei obrigue você a manter.

## Uma declaração que você pode adaptar

Compare esta declaração com a sua instalação antes de usá-la. Ela descreve os registros do aplicativo. Seu servidor web, seu host, seus backups e sua loja podem ter outros registros.

> O PrivacySafe Locker criptografa o conteúdo dos arquivos no navegador do remetente. Em um link padrão, o segredo de descriptografia vem depois de `#`. Os navegadores não enviam essa parte nas solicitações web. Outros modos exigem uma chave separada ou uma frase-senha. O servidor nunca recebe esses segredos e não consegue descriptografar os arquivos armazenados. O Locker não tem contas. Ele não coleta nem guarda nomes, endereços de e-mail, números de telefone, nomes de usuário, senhas ou dados de pagamento. Onde é preciso acesso para criar Lockers, um convite de uso único o configura. Palavras ou Emojis de acesso o abrem. Guardamos só um identificador aleatório, o plano, material de verificação lacrado e o saldo de envios. O acesso não expira, e o acesso encerrado é excluído por completo. O aplicativo não guarda nenhum registro que ligue um arquivo armazenado ao acesso que o criou. Ele não guarda endereços IP nem históricos de envio. Os arquivos criptografados são excluídos automaticamente quando expiram.

## O que pode existir

- Lockers criptografados que ainda não expiraram, com tamanho, expiração e aberturas restantes.
- Registros por acesso (veja [Privacidade](privacy.html)) e hashes de convites não usados.
- Onde o plugin do WordPress é usado: impressões com chave das referências de gerenciamento, excluídas com cada acesso; as requisições do plugin nunca são guardadas (veja [O que o servidor guarda](what-the-server-keeps.html)).

## Procure também em outros lugares

Verifique também os logs do servidor web e do proxy (desativados nos modelos fornecidos), os registros da hospedagem, os backups, o histórico do shell e sua correspondência. Por exemplo, você pode ter um registro de como compartilhou um convite. Um site que concede acesso, como um que usa o plugin para WordPress, mantém os próprios registros de quem tem acesso no momento. O Locker não tem nenhum desses registros.
