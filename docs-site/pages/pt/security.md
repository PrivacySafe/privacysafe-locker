<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Segurança
description: Saiba como o Locker criptografa seus dados, o que o acesso pode fazer e onde termina a segurança de um app web.

## Criptografia

- **No seu dispositivo:** O Locker divide os arquivos em blocos e criptografa cada um com **AES-256-GCM**. Links padrão derivam as chaves de um segredo novo de 256 bits com **HKDF-SHA-512**. Outros modos derivam as chaves dos segredos que exigem. O Locker detecta adulteração em qualquer bloco.
- **Frases-senha** usam **scrypt** (128 MB por tentativa) no seu dispositivo.
- **Tamanhos:** O preenchimento esconde o tamanho exato de arquivos pequenos.
- O servidor confere se os dados enviados têm o formato esperado de um Locker criptografado. Ele não consegue ler o conteúdo porque não tem a chave.

## Camadas de proteção

Várias camadas independentes protegem seus arquivos, da chave aleatória no seu dispositivo até a conexão de rede. O diagrama abaixo usa verde para a proteção dos arquivos, azul para os registros limitados do servidor e laranja para transferências e conexões.

## Acesso não é acesso aos arquivos

Estas quatro partes ficam separadas:

| Parte | Pode | Nunca pode |
|---|---|---|
| O plugin do WordPress | Criar convites; consultar, mudar o plano ou encerrar o acesso que criou | Enviar, abrir, listar ou excluir Lockers, ver links ou chaves, ou ver outros acessos |
| O serviço de autorização | Verificar acesso e cotas, assinar tokens de envio cegos | Ver envios, Lockers ou os tokens que assinou |
| O serviço de armazenamento | Aceitar envios com um token anônimo, guardar dados criptografados | Receber códigos de acesso; receber, criar ou guardar chaves de arquivos; vincular acesso a arquivos |
| Seu navegador | Criar chaves, criptografar e descriptografar | Usar acesso ou convites como chaves |

Qualquer pessoa com o endereço de um Locker pode baixar os dados **criptografados**. Para abri-lo, é preciso ter os segredos do modo de compartilhamento: a chave do link, uma chave separada ou uma frase-senha. Os testes tentam abrir um Locker com um token de provisionamento roubado, Palavras de acesso, convites, códigos de revogação e chaves de outros Lockers. Nenhum consegue.

## Resistência quântica

Veja [Resistência quântica](quantum.html) para detalhes. O Locker usa criptografia simétrica para os arquivos armazenados (AES-256, HKDF, scrypt, SHA-2). As chaves dos arquivos nunca usam troca de chaves públicas. Esse design ajuda a resistir a ataques do tipo "colete agora, descriptografe depois" por futuros computadores quânticos.

## O que nenhum app web pode prometer

- **O código entregue.** O operador do servidor controla o JavaScript que entrega e poderia mudá-lo para capturar o que você digita em visitas futuras. O código-fonte público pode ser conferido. A [extensão do navegador](extension.html) executa o próprio código embutido.
- **Os destinatários** podem guardar cópias do seu conteúdo ou dos links.
- **Seu dispositivo:** Malware ou navegadores comprometidos veem o mesmo que você.

## Relatar um problema

Use a chave GPG publicada para relatar problemas de segurança em particular para security@privacysafe.net.
