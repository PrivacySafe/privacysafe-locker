<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Como o Locker funciona
description: Veja como o Locker criptografa, entrega e exclui seu conteúdo, e o que cada parte do serviço consegue ver.

| Parte | Onde | Faz | Nunca vê |
|---|---|---|---|
| **Seu navegador** (ou a extensão) | Seu dispositivo | Cria a chave, criptografa, descriptografa, remove detalhes das fotos | Nada sai dele sem criptografia |
| **O serviço de autorização** (quando o acesso é exigido) | O serviço | Verifica códigos de acesso e a cota, assina tokens de envio cegos | Seus Lockers, chaves, conteúdos, os tokens que assinou |
| **O serviço de armazenamento** | O serviço | Aceita envios com um token anônimo, guarda Lockers criptografados, conta aberturas e os apaga | Seu código de acesso, chaves, frases secretas, nomes de arquivos, conteúdos |
| **O serviço de dados de mercado** (opcional) | O serviço | Busca os mesmos preços públicos para todos em horários fixos | Nada sobre você ou seus pagamentos |
| **O destinatário** | O dispositivo dele | Abre o link e descriptografa | Nada que você não enviou |

## A vida de um Locker

### 1. Você escolhe o que compartilhar

Escolha um arquivo, uma foto, uma nota, uma gravação ou um cartão de contato. O Locker remove primeiro, no seu dispositivo, os detalhes ocultos compatíveis das fotos, como a localização. Se não conseguir, ele pergunta antes de enviar o original.

### 2. Seu dispositivo cria uma chave

O Locker cria um **segredo de 256 bits** aleatório e novo para cada Locker. Ele não contém nada sobre você nem sobre seu código de acesso.

### 3. Seu dispositivo criptografa

O segredo gera um **identificador público** (o nome do Locker no servidor) e uma **chave de arquivo**. O Locker preenche o arquivo para esconder o tamanho exato e o criptografa com AES-256-GCM, incluindo nome e tipo. Veja [Como a criptografia funciona](encryption.html).

### 4. Só dados criptografados são enviados

O Locker envia só o identificador, os dados criptografados e as configurações de validade, aberturas e links curtos. O servidor recusa envios que contenham uma chave, uma frase-senha ou um nome de arquivo. Onde o acesso é exigido, seu dispositivo primeiro obtém um token de envio anônimo do serviço de autorização e envia com ele, em vez do seu código de acesso.

### 5. Você compartilha o link

Em um link padrão, a chave vem depois de `#`. Os navegadores não enviam essa parte ao servidor. Lockers só com frase-senha ou com chave separada também exigem o outro segredo.

### 6. Eles abrem

O navegador do destinatário baixa os dados criptografados, verifica-os e os descriptografa no dispositivo dele.

### 7. Ele é excluído

O Locker exclui os dados na validade ou depois da última abertura permitida. Sem lixeira nem backup no app.

## O que o operador de um servidor pode fazer

O operador consegue ver os Lockers criptografados, os tamanhos arredondados e os horários de validade, e pode excluí-los. Ele não consegue ler o conteúdo nem encontrar um registro guardado de quem os criou ou de qual código de acesso foi usado. Veja [Nossas promessas](promises.html) e [O modelo de ameaças](threat-model.html).
