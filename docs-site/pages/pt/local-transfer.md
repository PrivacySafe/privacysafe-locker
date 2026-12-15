<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Transferência local
description: Envie direto para um dispositivo próximo ou use códigos de câmera sem rede.

Envie direto para um dispositivo ao seu lado. Nada passa pelo servidor do Locker. A transferência local envia o arquivo original, incluindo detalhes ocultos das fotos. Crie um Locker para remover antes os metadados compatíveis.

## Nearby

O Nearby (beta) vem ativado onde o servidor o oferece. Desative-o em Transferência local, se preferir. Você precisa de um navegador com leitor de QR e dos dois dispositivos na mesma rede local.

1. Remetente: escolha **{{ui:ltSend}}** e selecione até 16 arquivos (500 MB no total). Crie os códigos de pareamento e mostre-os só ao destinatário.
2. Destinatário: escolha **{{ui:ltReceive}}**. Escaneie todos os códigos de pareamento e mostre os códigos de resposta ao remetente.
3. Remetente: escaneie as respostas. Comparem pessoalmente os oito emojis. Confirmem nos dois dispositivos só se forem iguais.
4. Aceite ou recuse cada arquivo. Salve os arquivos aceitos com **{{ui:ltSave}}** ou em uma pasta escolhida.

Nenhum servidor de retransmissão, sinalização, STUN ou TURN participa. Mantenha os códigos de pareamento em sigilo. Não os compartilhe nem os grave. Dispositivos e redes podem ver detalhes da conexão, que uma VPN talvez não cubra. O Nearby não está disponível por endereços onion. O Locker não guarda histórico de transferências. Sem pasta escolhida, ele guarda até 32 MB por sessão na memória. Ele só salva arquivos depois que passam na verificação.

## Códigos de câmera

Não precisa de rede. Uma tela mostra códigos QR e o outro dispositivo os escaneia. Os dois dispositivos precisam estar com o Locker aberto.

1. Remetente: escolha **{{ui:ltSend}}**, selecione um arquivo (até 1 MB) ou digite um texto e depois selecione **{{ui:ltStart}}**.
2. Compartilhe as **quatro palavras** em particular. Elas nunca vão nos códigos.
3. Destinatário: escaneie todos os códigos, digite as palavras e salve.

Cada código é criptografado. Uma gravação precisa das palavras secretas para ser aberta. Quatro palavras dão cerca de 44 bits de força, o que torna as tentativas offline caras, mas possíveis. Para mais proteção, use a segurança reforçada e compartilhe separadamente o QR da chave aleatória. Quem gravar os dois consegue abrir o arquivo. Para escanear códigos, é preciso um navegador com leitor de QR, como o Chrome no Android.
