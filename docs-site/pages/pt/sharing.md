<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Compartilhar um Locker
menu: Compartilhar
description: Escolha como compartilhar um Locker: links, links curtos, códigos QR, frases-senha, chaves separadas e Ver uma vez.

## Compartilhar um link de Locker

Um link padrão tem esta cara: `https://your-locker/#key`. A parte depois de `#` é a chave. Os navegadores não a enviam ao servidor. O Locker a remove da barra de endereço ao abrir. **Qualquer pessoa com o link completo pode abrir esse Locker,** então compartilhe-o só com o destinatário certo. Links só com frase-senha não contêm a chave.

## Links curtos

Os links curtos vêm ativados, a menos que seu operador os tenha desativado. Você pode desativá-los em qualquer Locker. Um link curto leva só a chave depois de `#` e tem cerca de metade do tamanho de um link completo. O servidor guarda o identificador aleatório do Locker e um valor derivado da chave que não permite recuperá-la. Com **{{ui:spSeparately}}**, o link sem a chave vira um endereço curto `/s/`.

## Códigos QR

Na tela final, selecione **{{ui:shMoreWays}}** › **{{ui:qrBtn}}** para mostrar o link como código QR. Ele fica desfocado até você tocar nele.

## Adicionar uma frase-senha

Adicione um segundo segredo e envie-o separadamente, pessoalmente ou por outro app. Na etapa de trancar, abra **{{ui:more}}** e escolha:

- **Link e frase-senha:** Os dois são necessários.
- **Só frase-senha:** O link não contém a chave. Quem o tiver pode baixar o Locker criptografado e tentar adivinhar a frase-senha offline. Use de 12 a 24 palavras geradas, ou use o link e a frase-senha juntos para arquivos sensíveis.

O Locker usa o scrypt para atrasar cada tentativa. Ele não consegue recuperar sua frase-senha.

## Enviar a chave separada

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** dá a você um link sem a chave e a chave sozinha. Envie-os por canais diferentes. Nenhum dos dois abre o Locker sozinho.

## Favoritos

Selecione **{{ui:bmAdd}}** para manter um Locker à mão nesta aba e compartilhá-lo de novo, com Copiar, Compartilhar, código QR e Remover. Os favoritos nunca são salvos e somem quando você fecha ou recarrega a aba. Para guardá-los, abra a lista de favoritos e escolha **{{ui:bmExport}}**: um arquivo criptografado protegido por uma frase-senha, ou texto simples que qualquer pessoa que obtiver o arquivo pode usar. **{{ui:bmImport}}** traz de volta. Tudo acontece só no seu dispositivo; nada é enviado.

## Ver uma vez e limites de aberturas

Escolha **{{ui:loViewOnce}}** ou outro limite de aberturas. Um Locker indisponível pode ter expirado, atingido o limite ou sido excluído. O Locker não revela quem o abriu. Na última abertura, ele sugere ao destinatário salvar uma cópia.

## Apagar um Locker antes

Abra o Locker no dispositivo que o criou. Selecione **{{ui:vwDelete}}** em **{{ui:more}}**. Escolha **{{ui:vwForgetBtn}}** para remover só o registro de exclusão.

## Cartões de contato

Compartilhe seu nome, sua foto e seus dados de contato em um Locker criptografado. As exportações (código QR, vCard, PDF e imagem) **não são criptografadas**. A exceção é **{{ui:exEnc}}**: protegido por uma frase-senha, criado no seu dispositivo e aberto de novo com Importar.
