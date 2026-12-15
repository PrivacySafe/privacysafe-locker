<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Como a criptografia funciona
menu: Como a criptografia funciona
description: Conheça a criptografia do Locker, os segredos do link, a derivação de chaves, o formato PLK3, o preenchimento e as frases-senha.

Você não precisa destes detalhes para usar o Locker. Eles estão aqui para quem quer conferir como ele funciona. O código de criptografia está em `client/js/encryption.js`. A extensão usa uma cópia idêntica, verificada por um teste. AES-256-GCM, HKDF e SHA-2 usam a **Web Crypto** do seu navegador. O Locker implementa o scrypt (RFC 7914), que a Web Crypto não oferece. Nenhuma biblioteca de criptografia de terceiros é usada.

## O segredo do link

O Locker cria um **segredo de 256 bits** novo com o gerador aleatório seguro do sistema. Ele usa um valor base64url de 43 caracteres depois de `#` e um prefixo de espaço de nomes do dia UTC:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Os navegadores não enviam a parte depois de `#` nas solicitações web, então ela não chega ao servidor nem aos logs dele. O histórico, as extensões, a área de transferência e os apps onde você colar podem guardá-la mesmo assim. O Locker a remove da barra de endereço ao abrir. As cópias em outros lugares continuam.

## Dois valores a partir de um segredo

**HKDF-SHA-512**, com sal "PrivacySafe Locker PLK3 key derivation" mais um NUL e o espaço de nomes, e um rótulo diferente para cada resultado:

| Resultado | Rótulo | Tamanho | Uso |
|---|---|---|---|
| Identificador público de armazenamento | "public storage identifier" | 128 bits | Nomear o Locker no servidor |
| Chave do arquivo | "file-encryption AES-256-GCM" | 256 bits | Criptografar e descriptografar |

O identificador não revela a chave.

## O formato de arquivo (PLK3)

1. Um **cabeçalho de 24 bytes**: `PLK3`, o tamanho do registro (1 MB), o comprimento dos metadados, um **prefixo de nonce** aleatório de 8 bytes e o número de registros.
2. **Metadados criptografados**: nome, tipo, tamanho real, tamanho com preenchimento.
3. **Registros criptografados**: o arquivo preenchido em pedaços de 1 MB.

Cada parte é criptografada com **AES-256-GCM**:

- **Nonce:** o prefixo de 8 bytes mais o número do registro. As chaves são únicas por Locker, então um nonce nunca se repete com a mesma chave.
- **Dados autenticados:** o cabeçalho mais o número do registro. Alterar, reordenar, remover ou adicionar registros, ou editar o cabeçalho, faz a descriptografia falhar.
- **Tag:** 128 bits por registro.

Os registros permitem transmitir arquivos grandes e detectam danos no primeiro registro inválido. Veja CRYPTOGRAPHY.md no código-fonte para a especificação completa, verificada por um descriptografador independente.

## Ocultar tamanhos

**Tamanho do arquivo:** O Locker preenche os arquivos com zeros até pelo menos 256 KiB e depois até uma de oito classes de tamanho a cada duplicação (até 12,5% acima do mínimo). O preenchimento é criptografado e autenticado. Ele nunca é reduzido para caber em um limite. **Metadados:** sempre 4.096 bytes antes da criptografia. Os registros de dados usam blocos de 1 MiB.

## Frases secretas

Reforçadas com **scrypt** (N = 2^17, r = 8, p = 1; 128 MB por tentativa).

- **Link e frase-senha:** O segredo do link fornece o salt do scrypt (rótulo "passphrase salt"). O Locker deriva a chave dos dois segredos (rótulo "file-encryption AES-256-GCM with passphrase"). O destinatário digita a frase-senha antes de baixar.
- **Só frase-senha:** O link contém um localizador aleatório e o salt, mas não a chave. A proteção depende totalmente da frase-senha. Quatro palavras ou emojis sozinhos protegem pouco contra tentativas offline. Você precisa aceitar esse risco para usar o modo. Prefira link e frase-senha.

O Locker ignora maiúsculas, espaços e pontuação nas frases-senha. Ele nunca as guarda nem as envia.

## Enviar a chave à parte

Compartilhe um link sem o segredo e, separadamente, o segredo de 43 caracteres. O navegador do destinatário confere se a chave corresponde ao Locker antes de baixar.

## Links curtos

Um código curto aponta para o identificador público. O segredo continua depois de `#` durante o redirecionamento e nunca chega ao servidor.

## Do lado do destinatário

O navegador do destinatário deriva a chave, baixa o Locker e verifica o cabeçalho e cada registro. Ele só mostra ou salva o arquivo depois que todas as verificações passam. Arquivos que podem executar código são só para download e nunca abrem na página.

## Por que resiste a computadores quânticos

Só criptografia simétrica protege os Lockers armazenados (AES-256-GCM, HKDF-SHA-512, scrypt, SHA-2). As chaves dos arquivos nunca usam troca de chaves públicas, que computadores quânticos poderiam quebrar. O algoritmo de Grover deixa o AES-256 com cerca de 128 bits de força. Isso protege os arquivos armazenados contra ataques do tipo "grave agora, descriptografe depois". HTTPS ou Tor protege a conexão separadamente. Uma frase-senha fraca continua fraca.

## Transferência local

**Nearby (beta):** WebRTC (DTLS) e registros AES-256-GCM em cada direção usam chaves derivadas de códigos de pareamento privados. As duas pessoas confirmam oito emojis iguais antes de qualquer dado dos arquivos ser enviado. Os endereços de rede podem ficar visíveis. **Códigos de câmera:** o AES-256-GCM usa uma chave derivada das palavras (quatro por padrão, até 24) com PBKDF2-SHA-256 (600.000 rodadas). Códigos gravados permitem adivinhar offline. O modo reforçado usa um código QR separado com uma chave privada de 256 bits. Veja [Transferência local](local-transfer.html).
