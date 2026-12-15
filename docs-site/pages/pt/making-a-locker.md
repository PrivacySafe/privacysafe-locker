<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Criar um Locker, tela por tela
menu: Criar um Locker
description: Conheça a tela inicial, a etapa de trancar e a tela final.

Conheça cada tela e suas opções. Para uma introdução rápida, veja [Primeiros passos](get-started.html).

## A tela inicial

| Botão | O que faz |
|---|---|
| **{{ui:tileMemo}}** | Digite ou cole uma nota, ou solte um arquivo, e depois **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | Qualquer arquivo, até o tamanho em **{{ui:settings}}** |
| **{{ui:recStart}}** | **{{ui:capVideo}}** ou **{{ui:capVoice}}** (e **{{ui:capPhoto}}** onde houver suporte) |
| **{{ui:tileContact}}** | Um cartão de contato |
| **{{ui:tileSecret}}** | Senhas, frases secretas, códigos e somas de verificação ([Ferramentas](tools.html)) |
| **{{ui:ltTitle}}** | Enviar para um dispositivo ao seu lado ([Transferência local](local-transfer.html)) |

Você também pode soltar um arquivo na página ou selecionar **{{ui:paste}}**. Use **{{ui:formattedMemo}}** para títulos, listas e uma prévia. O Locker não salva rascunhos. Seu navegador pergunta antes de você sair de um trabalho não enviado. Se o servidor exigir um código de acesso, você será convidado a abrir seu acesso ([Acesso](access.html)).

## Notas de voz e vídeos

Use **{{ui:recStart}}** para gravar uma nota de voz ou um vídeo no navegador. Escolha uma voz enquanto grava. **{{ui:vcLower}}**, **{{ui:vcHigher}}** e **{{ui:vcRobot}}** disfarçam sua voz. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** e **{{ui:vcCave}}** são para diversão. O Locker grava só a voz alterada. Se o disfarce não iniciar, nada é gravado. Os disfarces dificultam o reconhecimento, mas não o tornam impossível. A gravação para quando você troca de app.

## A etapa de trancar

Você vê o conteúdo selecionado e um resumo rápido. Selecione **{{ui:change}}** para todas as opções.

### Expiração

Escolha um período ou selecione **{{ui:loChoose}}** para uma data e hora exatas (com **{{ui:loZone}}**). Vale o máximo do servidor.

### Quantas vezes pode ser aberto

Permita aberturas ilimitadas ou defina um limite dentro do máximo do servidor. Um Locker indisponível pode ter expirado, atingido o limite ou sido excluído. Ele nunca diz quem o abriu.

### Ver uma vez

**{{ui:loViewOnce}}** abre uma vez e depois se exclui. Você também pode escolher 2, 3, 5 ou 10 aberturas.

### Link curto

**{{ui:loShort}}** cria um link mais curto. A chave continua depois de `#`. Veja [Compartilhar](sharing.html#short-links).

### Detalhes de fotos e arquivos ocultos

**{{ui:loMetaPhoto}}** vem ativado. Ele remove a localização e os detalhes da câmera das fotos compatíveis. Se não conseguir, o Locker pergunta antes de enviar o original, ainda criptografado. Confira também a imagem visível.

### Adicionar uma frase secreta

Com **{{ui:ppAdd}}**, os destinatários precisam do link *e* da frase-senha. Gere uma com **{{ui:ppNewWords}}** ou **{{ui:ppEmoji}}**. Escolha:

- **{{ui:ppModeBoth}}** (mais forte), ou
- **{{ui:ppModeOnly}}** (o link não contém a chave; use uma frase-senha longa para resistir a tentativas offline).

Compartilhe a frase-senha separadamente. O Locker não consegue recuperá-la.

Selecione **{{ui:lockIt}}**. Seu dispositivo criptografa o conteúdo e envia só dados criptografados.

## A tela de concluído

- **O link,** oculto até você selecionar **{{ui:spShow}}**. Selecione **{{ui:copy}}** para copiá-lo sem revelá-lo.
- **{{ui:sendIt}}** abre o menu de compartilhamento do celular.
- **{{ui:shMoreWays}}**: **{{ui:qrBtn}}**, **{{ui:spSeparately}}** para compartilhar o link e a chave por apps diferentes, e uma opção para esconder o link em uma foto.
- **{{ui:more}}**: **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** e outras opções.
- Horário de validade e aberturas restantes.

O Locker esconde os segredos de novo quando você troca de app.

## Depois que você sai

Este dispositivo guarda a chave que só serve para excluir, para você poder usar **{{ui:deleteNow}}** depois. Selecione **{{ui:vwForgetBtn}}** para remover esse registro. O Locker não guarda nenhum link, chave de descriptografia nem conteúdo.
