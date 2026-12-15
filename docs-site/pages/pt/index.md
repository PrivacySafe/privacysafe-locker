<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: Visão geral
description: Compartilhe arquivos, notas e cartões de contato com criptografia feita no seu próprio dispositivo.

Compartilhe arquivos, notas e cartões de contato com o PrivacySafe Locker. Tudo é **criptografado no seu dispositivo** antes de sair. Compartilhe um link completo ou exija também uma chave separada, uma frase-senha ou as duas. O servidor não consegue ler os dados criptografados e os exclui quando o Locker expira.

O Locker serve para **compartilhar temporariamente, não para armazenar**. Guarde sua própria cópia de tudo o que quiser manter.

## Comece aqui

| Eu quero | Leia |
|---|---|
| Entender como o Locker funciona e o que promete | [Como o Locker funciona](how-it-works.html), [Nossas promessas](promises.html) |
| Ver o resumo de privacidade e segurança e as perguntas frequentes | [Privacidade e segurança](privacy-and-security.html) |
| Conferir exatamente como ele criptografa | [Como funciona a criptografia](encryption.html) e [O modelo de ameaças](threat-model.html) |
| Enviar um arquivo, nota ou foto | [Primeiros passos](get-started.html) |
| Adicionar uma frase secreta, permitir uma só abertura ou enviar a chave à parte | [Compartilhar um Locker](sharing.html) |
| Enviar algo para um celular ou notebook ao meu lado | [Transferência local](local-transfer.html) |
| Configurar, recuperar ou encerrar meu acesso | [Acesso](access.html) |
| Saber o que o serviço pode e não pode ver | [Privacidade](privacy.html) e [Segurança](security.html) |
| Ter meu próprio Locker | [Hospedagem própria](self-hosting.html) |

## O que torna o Locker diferente

- **Criptografado no seu dispositivo.** O Locker usa AES-256-GCM no seu navegador. Em um link padrão, a chave vem depois de `#`, e os navegadores não enviam essa parte ao servidor. Outros modos de compartilhar mantêm o segredo separado.
- **Sem cadastro.** Abrir um Locker nunca exige conta. Onde criar Lockers exige acesso, use um convite de uso único e quatro Palavras ou Emojis de acesso. Sem e-mail nem senha.
- **Efêmero.** Todo Locker expira. Escolha quando, ou deixe que abra só uma vez.
- **Simples no celular.** O Locker foi feito para telas sensíveis ao toque, teclados e leitores de tela. Escolha entre 17 idiomas.
- **Software livre.** O Locker é 100% software livre e de código aberto (FLOSS), licenciado sob a GNU AGPL v3 ou posterior. Qualquer pessoa pode inspecionar, executar e verificar o código.

## Acesso não é acesso aos arquivos

Seu acesso permite **criar** Lockers. Ele nunca abre arquivos. Cada Locker abre com o próprio link e com a chave separada ou a frase-senha que você exigir. Veja [Segurança](security.html#access-is-not-file-access).
