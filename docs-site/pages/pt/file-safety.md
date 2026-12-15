<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Segurança de arquivos
description: Prévias, arquivos só para download e avisos sobre programas, arquivos disfarçados e macros.

O Locker aceita qualquer tipo de arquivo. Como o remetente escolhe o nome e o tipo, o navegador do destinatário os verifica em vez de confiar neles. Todas as verificações abaixo rodam no dispositivo do destinatário depois da descriptografia. Nada é enviado, e o servidor não descobre nada de novo.

## Ver e baixar

- **{{ui:download}}** salva o arquivo como bytes simples. Ele não consegue abrir como uma página com as permissões do Locker.
- **Ver na página** só vale para fotos (não SVG), áudio, vídeo e texto simples.
- **Só para download:** SVG, páginas web, PDFs, documentos e todos os outros tipos de arquivo. O Locker nunca mostra prévia de PDFs.

## Nomes de arquivos

O Locker remove caracteres invisíveis e controles de direção que poderiam disfarçar um nome de arquivo. Ele também remove caracteres de controle, separadores de pasta e nomes de dispositivo reservados. Um nome que parece terminar em `photo.jpg` mas termina de fato em `.exe` aparece como é. O Locker mostra o tipo de arquivo separadamente.

## Avisos

- **Programas e scripts** são só para download e mostram um aviso. Isso inclui programas e instaladores de Windows, macOS, GNU/Linux e Android, scripts de shell e PowerShell, macros do Office, extensões de navegador e do LibreOffice e páginas web salvas que executam scripts a partir do disco.
- **Conteúdos que não batem com o nome** mostram um aviso. O Locker compara os primeiros bytes do arquivo com o nome dele. Ele detecta disfarces comuns, mas não todos os possíveis. Por exemplo, ele consegue identificar um `.jpg` que na verdade é um programa do Windows ou um `.png` que na verdade é uma página web.
- **Documentos com macros** mostram um aviso. O Locker verifica o índice do arquivo em busca de scripts do OpenDocument e macros do Office sem abri-los nem executá-los. Esses arquivos podem ter nomes comuns de documentos, então o nome sozinho não basta.

Só abra esses arquivos se confiar em quem enviou.

## Formatos abertos

O Locker também verifica formatos abertos e livres: OpenDocument (textos, planilhas, apresentações, desenhos e mais), EPUB, Ogg, FLAC, WebM e Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster e arquivos do Krita, GIMP e Blender. As prévias de áudio e vídeo dependem do navegador. **{{ui:download}}** permite salvar qualquer um desses formatos.

## Denunciar um Locker

**{{ui:reportTitle}}** abre a página de abuso do operador em uma nova aba (https://ivycyber.com/abuse para o Locker da Ivy Cyber). Ela mostra o código do Locker para incluir na denúncia. O código não consegue abrir o Locker. O próprio Locker não envia nem guarda nenhuma denúncia. O operador pode usar o código para tirar o Locker do ar.
