<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Esconder ou revelar
menu: Esconder ou revelar
description: Esconda uma mensagem criptografada numa foto ou texto, revele-a ou inspecione conteúdo oculto. Beta; tudo no seu dispositivo.

**{{ui:hrTitle}}** esconde mensagens criptografadas curtas em fotos ou em texto comum. É um recurso beta em **{{ui:makeSecret}}**, marcado como **{{ui:hrBeta}}**, a menos que o operador o desative. Nada sai do seu dispositivo.

O Locker criptografa a mensagem antes de escondê-la. Quem encontrar os dados ocultos ainda precisa da frase-senha ou da chave.

## Esconder uma mensagem numa foto

Escolha uma foto PNG ou JPEG. O Locker recusa outros formatos, arquivos danificados e PNGs com cor transparente antes de decodificá-los. Escreva sua mensagem, escolha a proteção e selecione **{{ui:hrHideBtn}}**. O Locker confere o resultado antes de você selecionar **{{ui:hrSave}}**. O novo PNG não tem detalhes da câmera nem metadados de localização. Seu original não muda.

Atalhos: **{{ui:hrShortcutLink}}** (tela de concluído), **{{ui:hrShortcutPhoto}}** (uma foto que você está enviando), **{{ui:hrShortcutSecret}}** (um segredo gerado, em **{{ui:more}}**), **{{ui:hrHideText}}** (abaixo de uma nota).

Envie a foto **como arquivo**. Converter, redimensionar, editar, tirar uma captura de tela ou postar na maioria das redes sociais destrói a mensagem oculta.

## Escolher a proteção

- **{{ui:hrPassMode}}:** Quatro palavras por padrão. Alguém pode tentar adivinhá-las offline, então use este modo para mensagens de baixo risco.
- **{{ui:hrKeyMode}}:** Uma chave aleatória de 256 bits. Envie a chave separadamente, nunca junto com a foto ou o texto.

## Revelar uma mensagem oculta

Escolha **{{ui:hrReveal}}** e selecione a foto ou o texto. Digite a frase-senha ou a chave. O Locker mostra links como texto simples, não como links clicáveis. Se algo estiver errado, ele só diz que nada foi encontrado.

## Esconder uma mensagem num texto

Digite o texto visível e a mensagem oculta. Selecione **{{ui:hrHideBtn}}**. O Locker adiciona caracteres invisíveis sem mudar o texto visível. Alguns apps removem esses caracteres e destroem a mensagem.

## Inspecionar uma foto ou texto

**{{ui:hrInspect}}** procura caracteres invisíveis no texto e detalhes ocultos ou dados extras nas fotos. Um resultado vazio não prova que nada está escondido.

## O que não é

- **Não é indetectável.** A análise muitas vezes consegue detectar dados ocultos. A criptografia mantém a mensagem privada.
- **Não é mais forte que o segredo.** Escolha **{{ui:hrKeyMode}}** para mensagens sensíveis.
- **Não é para arquivos.** Fotos comportam até 16.337 bytes, menos em imagens menores. Texto comporta até 465 bytes. Letras fora do latim básico usam mais de um byte cada. Use um Locker para arquivos.
- **A inspeção não é garantia.** O Locker informa tudo o que não conseguiu verificar por causa do tamanho ou do formato. Um resultado vazio nunca prova que nada está escondido. A inspeção não remove conteúdo oculto.

Desenvolvedores: veja STEGANOGRAPHY_FORMAT.md.
