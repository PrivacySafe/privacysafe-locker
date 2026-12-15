<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Resistência quântica
description: Por que a criptografia dos arquivos armazenados resiste a ataques quânticos, como as conexões diferem e como escolher uma frase-senha.

O Locker usa criptografia **resistente à computação quântica** para os arquivos armazenados. As chaves dos arquivos nunca dependem da criptografia de chave pública que computadores quânticos poderiam quebrar.

## Seus arquivos: só chaves simétricas

Cada Locker usa AES-256-GCM. O Locker deriva as chaves de criptografia com HKDF-SHA-512 a partir de um segredo aleatório de 256 bits criado no seu dispositivo. Esse segredo nunca usa troca de chaves públicas. No compartilhamento padrão, ele viaja depois de `#` no link e nunca chega ao servidor.

- **O algoritmo de Grover** acelera a busca por chaves simétricas e reduz mais ou menos pela metade a força efetiva delas. Uma chave de 256 bits mantém cerca de 128 bits, muito além de ataques práticos.
- **O algoritmo de Shor** quebra o RSA e a troca de chaves com curvas elípticas. O Locker não usa nenhum dos dois para as chaves dos arquivos, então os Lockers armazenados não dependem desses algoritmos.

## Conexões: troca de chaves híbrida onde houver suporte

O HTTPS protege a conexão com o servidor. Os certificados web provam a identidade do servidor, mas ainda não são pós-quânticos. O Locker não depende de criptografia baseada em reticulados para proteger os arquivos, por causa de tentativas recentes de quebrá-la ou enfraquecê-la. Como diz [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html), "the new post-quantum lattice-based algorithms are easier targets." O AES-256-GCM protege seus arquivos com uma chave que nunca atravessa a conexão com o servidor.

Veja [Pontos fortes da abordagem do Locker](strengths.html) para saber como o design lida com ataques cada vez melhores, incluindo a fatoração mais rápida.

## Onde você faz diferença: frases secretas

O tamanho da frase-senha importa, com ou sem computadores quânticos. Quem tem um link só com frase-senha pode tentar adivinhar uma frase curta offline. Para arquivos sensíveis, use o link e uma frase-senha, ou escolha uma frase gerada mais longa.

Resistente à computação quântica, não à prova dela. Ninguém consegue prever todos os avanços futuros da pesquisa.
