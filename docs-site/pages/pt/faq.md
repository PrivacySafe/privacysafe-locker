<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Perguntas frequentes
menu: Perguntas frequentes
description: Respostas rápidas sobre acesso, links, frases-senha, limites, celulares, Tor e privacidade.

## Usar o Locker

### Preciso de uma conta?

Não. Qualquer pessoa pode abrir um Locker sem conta. Em servidores que exigem acesso para criar Lockers, use um código de acesso e quatro Palavras ou Emojis de acesso. Você também pode configurar uma frase de recuperação opcional. Sem e-mail nem senha. Veja [Acesso](access.html).

### Como consigo acesso?

Selecione **{{ui:agSeePlans}}** e escolha um plano, ou pergunte ao operador do seu Locker. Você vai receber um e-mail de configuração. Abra o link e selecione **{{ui:agContinue}}**, ou escolha **{{ui:agHaveInvite}}** e cole seu convite. Veja [Primeiros passos](get-started.html#get-access).

### Posso mudar de plano?

Sim. Passe ao suporte seu **{{ui:refLabel}}**, que fica em **{{ui:settings}}**. O código sozinho não abre nada, então é seguro compartilhá-lo com o suporte. Veja [Planos](plans.html).

### Posso encerrar meu acesso eu mesmo?

Sim, a qualquer momento. Use o código de revogação da configuração. Escolha **{{ui:rvLink}}** na tela de acesso. A revogação é imediata e permanente. Os arquivos compartilhados não são afetados. Revogar o acesso não cancela a cobrança. Para isso, fale com o suporte. Veja [Acesso](access.html).

### Quem pode abrir um Locker que eu envio?

Qualquer pessoa com o link completo. Uma frase-senha ou uma chave separada adiciona outro segredo. Considere **{{ui:loViewOnce}}**. Veja [Compartilhar](sharing.html).

### Quanto tempo dura um Locker?

Até a validade ou o limite de aberturas. Você define os dois ao selecionar **{{ui:lockIt}}**. Depois o Locker exclui os dados criptografados.

### Posso excluir um Locker antes?

Sim. No dispositivo que o criou, selecione **{{ui:deleteNow}}** em **{{ui:more}}**.

### Qual o tamanho máximo de um arquivo?

100 MB por padrão. Seu limite aparece na tela inicial. Veja [Planos](plans.html).

### É seguro enviar o link por um app de mensagens?

Prévias de links não gastam uma abertura. O arquivo criptografado só é baixado quando alguém seleciona **{{ui:openBtn}}**. Quem lê a conversa ainda consegue ver o link. Para arquivos sensíveis, adicione uma frase-senha e envie-a separadamente.

### E se eu perder o link ou esquecer a frase secreta?

O servidor nunca recebe as chaves nem as frases-senha dos links, então ninguém consegue recuperá-las para você. Crie um novo Locker.

### Funciona no meu celular?

Sim. Use qualquer navegador moderno de celular sem instalar nada. Para escanear códigos de câmera, é preciso um navegador com leitor de QR, como o Chrome no Android.

### Posso usar em outro idioma, ou no modo claro ou escuro?

Sim. Escolha entre 17 idiomas no globo do cabeçalho. O Locker segue o tema do seu dispositivo por padrão. Escolha Claro ou Escuro em **{{ui:thAppearance}}** dentro de **{{ui:settings}}**. Veja [Idiomas e acessibilidade](languages-accessibility.html).

## Privacidade e segurança

### A PrivacySafe ou o servidor conseguem ler meus arquivos?

Não. O Locker criptografa os arquivos no seu dispositivo. Em um link padrão, a chave vem depois de `#`, e os navegadores não enviam essa parte ao servidor. Veja [Como a criptografia funciona](encryption.html).

### O que o servidor sabe sobre mim?

O mínimo possível. O aplicativo não guarda nomes, e-mails, contas nem endereços IP. Ele guarda Lockers criptografados, tamanhos arredondados e horários de validade. Veja [Privacidade](privacy.html).

### Alguém poderia adivinhar o link de um Locker?

Um link padrão contém um segredo aleatório de 256 bits, o que torna adivinhá-lo inviável. Links só com frase-senha são tão fortes quanto a frase-senha.

### O Locker está protegido contra futuros computadores quânticos?

Os arquivos armazenados usam criptografia simétrica (AES-256). As chaves deles nunca usam troca de chaves públicas. Isso foi pensado para resistir a ataques quânticos. Uma frase-senha fraca continua fraca.

### O Locker funciona com Tor?

Sim, inclusive endereços onion. O Tor Browser bloqueia o Nearby; códigos de câmera e Lockers comuns funcionam.

### Meu acesso abre meus arquivos?

Não. Seu código de acesso e suas Palavras ou Emojis de acesso permitem criar Lockers. Para abrir um, você precisa do link dele e da frase-senha, se houver.

### O que faço se alguém souber minhas Palavras ou Emojis de acesso?

Use sua frase de recuperação para escolher novos, encerre seu acesso com o código de revogação, ou fale com o suporte com seu código de acesso. Nada disso abre um Locker. Pela sua privacidade, acesso e cobrança são gerenciados separadamente. Revogar o acesso não cancela a cobrança. Fale com o suporte para cancelar a cobrança ou pedir um novo acesso.

## Administrar o Locker

### O Locker é software livre?

Sim. O PrivacySafe Locker é 100% software livre e de código aberto (FLOSS), licenciado sob a GNU AGPL versão 3 ou posterior. Veja [Licença](license.html).

### Posso ter meu próprio Locker?

Sim. Veja [Hospedagem própria](self-hosting.html) e [Administração](administration.html).

### Onde relato um problema?

Erros em [psafe.ly/bugs](https://psafe.ly/bugs); problemas de segurança em particular para security@privacysafe.net. Nunca inclua o link, a chave ou a frase secreta de um Locker.
