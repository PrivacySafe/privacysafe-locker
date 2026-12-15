<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Glossário
description: Termos importantes usados no Locker.

| Termo | Significado |
|---|---|
| **Locker** | Algo que você compartilhou (um arquivo, nota ou cartão de contato), criptografado, com expiração. |
| **Link** | O endereço de um Locker. Num link padrão, a parte depois do `#` é a chave; um link só de frase secreta não contém chave, e uma chave enviada à parte viaja sozinha. |
| **Chave** | O segredo que descriptografa um Locker. Nunca é enviada ao servidor. |
| **Frase secreta** | Um segredo para um único Locker, dado ao destinatário separado do link: necessário junto com o link, ou sozinho (só frase secreta). Não é sua frase de recuperação. |
| **Link curto** | Um endereço mais curto que leva ao mesmo Locker; a chave continua depois do `#`. |
| **Ver uma vez** | Um Locker que abre uma vez e depois é excluído. |
| **Acesso** | Permissão para criar Lockers num servidor que exige isso. Nunca abre arquivos. |
| **Convite** | Um código de uso único ou link de configuração que configura o acesso; se não for usado, expira (7 dias por padrão). |
| **Código de revogação** | Um código mostrado uma vez na configuração (`PSR-…`). Só consegue encerrar seu acesso, na hora e para sempre; não abre nada. Revogar não cancela a cobrança. |
| **Código de acesso** | `PSF-XXXX-XXXX-XXXX`: identifica seu acesso, não é secreto e sozinho não abre nada. |
| **Palavras ou Emojis de acesso** | As quatro palavras ou emojis que você escolhe numa grade de 32, depois do código de acesso, para abrir seu acesso. |
| **Frase de recuperação** | Opcional: 24 palavras mostradas uma vez se você decidir criar uma ao configurar o acesso. Recupera seu acesso por conta própria se você perder o código de acesso ou as Palavras ou Emojis de acesso. O Locker nunca a guarda nem a mostra de novo. Não é frase secreta de nenhum Locker. |
| **{{ui:tabRecovery}}** | Uma chave aleatória escrita em 12 a 24 palavras, criada pela ferramenta Segredos para seus próprios registros, com uma verificação embutida que pega uma palavra digitada errado. Não é sua frase de recuperação. |
| **Plano** | Starter, Plus, Max ou Pro: quanto você pode enviar. |
| **Nearby** | Transferência local direta entre dois dispositivos, pareados por códigos QR (beta). |
| **Códigos de câmera** | Transferência local por códigos QR, sem rede. |
| **Efêmero** | Nada é guardado por mais tempo que o necessário: os Lockers expiram. |
| **Conhecimento zero** | O servidor não consegue ler o que você compartilha. |
