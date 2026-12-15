<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Abrir um Locker, tela por tela
menu: Abrir um Locker
description: Saiba como abrir um Locker, digitar uma frase-senha ou chave, ver e baixar arquivos, lidar com avisos de arquivos e denunciar um Locker.

Recebeu um link de Locker? Abra-o em qualquer navegador moderno. Não precisa de conta nem de app.

## Abrir o link

Abra o link para ver **{{ui:openBtn}}**. Seu navegador só baixa o arquivo criptografado quando você o seleciona. Prévias de chat não gastam uma abertura. Depois seu navegador baixa e descriptografa o Locker no seu dispositivo. O Locker remove a chave da barra de endereço ao abrir.

## Se pedir uma frase secreta

**{{ui:ppNeeded}}**: peça a frase-senha ao remetente. Digite-a e selecione **{{ui:ppUnlock}}**. O Locker a confere no seu dispositivo (**{{ui:ppChecking}}**). Maiúsculas, espaços e traços não importam. O Locker criptografado é baixado uma vez, na primeira tentativa. Se a frase-senha estiver errada, o Locker mostra **{{ui:ppWrong}}**. As próximas tentativas rodam no seu dispositivo sem baixar de novo.

## Se pedir uma chave

**{{ui:spKeyNeeded}}** significa que o remetente compartilhou a chave separadamente. Cole a chave ou o link completo. O Locker confere se a chave é deste Locker antes de baixar qualquer coisa.

## Ver o que há dentro

- **Notas** aparecem formatadas. Escolha **{{ui:vwShowSource}}** em **{{ui:more}}** para ler o texto original.
- **Fotos** se ajustam à tela. **{{ui:vwActual}}** mostra cada pixel. **{{ui:peRotate}}** gira a imagem um quarto de volta.
- **Animações** ficam pausadas se você preferir movimento reduzido. Selecione **{{ui:vwPlay}}** para iniciá-las.
- **Áudio e vídeo** tocam aqui se o seu navegador for compatível com o formato.
- **PDFs** são descriptografados no seu dispositivo. Baixe-os para usar seu leitor de PDF.
- **Cartões de contato** mostram o nome, a foto e os dados de contato, com botões **{{ui:copy}}** e **{{ui:cardSave}}**.
- Outros arquivos mostram nome e tamanho. Selecione **{{ui:download}}** para salvá-los.

Selecione **{{ui:download}}** para salvar o arquivo descriptografado no seu dispositivo.

## Arquivos que poderiam executar código

Programas, scripts e documentos com macros são só para download e mostram um aviso. O Locker também avisa se o conteúdo de um arquivo não bate com o nome, como um programa disfarçado de foto. Abra esses arquivos só se confiar no remetente.

## A última abertura

Se esta foi a última abertura permitida, o Locker mostra **{{ui:vnGone}}**.

## Se não puder ser aberto

**{{ui:cantOpen}}** O Locker usa a mesma mensagem em todos os casos, para que o link não revele nada sobre um Locker que não existe mais. Peça um novo link ao remetente.

## Denunciar um Locker

**{{ui:reportTitle}}** abre a página de abuso do operador em uma nova aba. Copie o código do Locker na sua denúncia. O próprio Locker não envia nada, e o código não consegue abri-lo. O operador pode desativar o Locker com esse código.
