<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Pontos fortes da abordagem do Locker
description: Como o design do Locker protege arquivos enquanto o poder computacional e os ataques criptográficos evoluem.

O Locker foi pensado para proteger os arquivos armazenados contra os avanços da computação, incluindo o aprendizado de máquina e os futuros computadores quânticos.

## Suas chaves ficam com você

O Locker criptografa arquivos e notas no seu dispositivo antes do envio. Nos links padrão, a chave vem depois de `#` e nunca chega ao servidor. O servidor não consegue descriptografar o conteúdo armazenado, mesmo que alguém obtenha a cópia dele. Veja [O que o servidor guarda](what-the-server-keeps.html).

## Nada que a fatoração possa quebrar

Os ataques ao RSA estão ficando mais rápidos. Em setembro de 2026, um assistente de IA coordenou até 2.048 GPUs para fatorar o RSA-896, um número desafio de 270 dígitos. Isso aconteceu 16 dias depois do recorde anterior, que tinha acabado com um intervalo de seis anos. Nenhum dos resultados ameaça chaves de 2048 bits nem usa um algoritmo novo. Eles mostram como a IA pode baratear ataques que já existem.

O Locker não usa RSA para criptografar arquivos. Arquivos, notas e a proteção do acesso usam AES-256-GCM, HKDF, PBKDF2 e SHA-2. Fatorar mais rápido não quebra diretamente essas proteções simétricas.

## Pronto para computadores quânticos

- **O algoritmo de Shor** quebraria o RSA e as curvas elípticas. O Locker não usa nenhum dos dois para as chaves dos arquivos.
- **O algoritmo de Grover** reduz mais ou menos pela metade a força efetiva das chaves simétricas. Uma chave de 256 bits mantém cerca de 128 bits, muito além de ataques práticos.
- **As conexões** usam HTTPS. O AES-256-GCM criptografa os arquivos no seu dispositivo antes que viajem. A proteção do conteúdo deles não depende da troca de chaves da conexão.

Veja [Resistência quântica](quantum.html) para detalhes. Como o resto da web, o Locker ainda usa certificados e assinaturas de software baseados em RSA ou curvas elípticas até que existam versões pós-quânticas. O instalador os mantém atualizados. Resistente à computação quântica, não à prova dela.
