<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Notas, fotos, gravações e segredos
menu: Ferramentas
description: Escreva notas formatadas, edite fotos, grave voz e vídeo e gere segredos no seu dispositivo.

## Notas

Escreva uma nota na tela inicial ou escolha **{{ui:formattedMemo}}** para títulos, listas, links e uma prévia. O Locker criptografa as notas como os arquivos e as mostra formatadas para o destinatário.

## Fotos

Tire uma foto ou escolha uma. Antes de trancá-la, use **{{ui:peEdit}}** para:

- **Esconder:** Use um pincel ou uma caixa para desfocar (o padrão), pixelizar ou preencher uma área. **{{ui:peFaces}}** aparece se o seu navegador for compatível com detecção de rostos. Use **{{ui:peFill}}** para esconder textos sensíveis. Desfoque e pixelização às vezes podem ser revertidos.
- **{{ui:peDraw}}** em seis cores, adicionar **{{ui:peText}}** ou usar **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** e **{{ui:peFlip}}**.

O Locker aplica suas edições em uma imagem nova. Com **{{ui:loMetaPhoto}}**, ativado por padrão, ele tenta remover os metadados compatíveis de fotos JPEG, PNG e WebP. Ele também tenta remover os metadados de localização compatíveis de gravações MP4, MOV, M4A e 3GP antes da criptografia. Ele não consegue remover todos os detalhes de todos os formatos. Se a remoção falhar ou o formato não for compatível, o Locker pergunta antes de enviar o original. Confira também se o conteúdo visível tem detalhes que identifiquem alguém.

## Voz e vídeo

Grave notas de voz e vídeos direto no navegador. A câmera e o microfone só ficam ligados enquanto o gravador está aberto. A proteção de alta frequência procura tons ocultos acima de 17,8 kHz, usados por alguns sinalizadores de rastreamento. Ela para a gravação se detectar um tom, mas não consegue identificar a origem. Uma detecção não prova rastreamento. A proteção para a gravação em vez de remover os tons dos arquivos salvos.

## Segredos

Use **{{ui:makeSecret}}** para criar no seu dispositivo senhas, frases-senha, códigos de verificação, chaves de palavras e somas de verificação. Ele também lê um código de pixel art do PrivacySafe. Nada sai do seu dispositivo, a menos que você compartilhe em um Locker. Os resultados ficam desfocados até você tocar neles.

Escolha um tipo de segredo. Selecione **{{ui:back}}** para voltar à lista. Seu resultado aparece primeiro, com opções para mostrar, esconder ou gerar outro. Ajuste o segredo em **{{ui:settings}}**.

Frases-senha e chaves de palavras usam a [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist). Ela tem 2.048 palavras amigáveis e adequadas ao trabalho. O [PrivacySafe Bot](https://privacysafe.bot) inspirou as ferramentas de Segredos.

Um código de verificação ajuda a confirmar que um Locker chegou ao destinatário certo. Compartilhe o código em um Locker e compare-o em uma ligação. Ele só ajuda a identificar a pessoa se você já conhecer a voz ou o rosto dela. Onde estiver disponível, use **{{ui:hrTitle}}** para esconder uma mensagem criptografada em uma foto ou um texto (veja [Ocultar ou revelar](hide-or-reveal.html)).
