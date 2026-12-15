<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Nossas promessas de segurança e privacidade
menu: Nossas promessas
description: Leia nossas promessas de segurança e privacidade, como as testamos e onde a proteção termina.

Cada promessa explica como a cumprimos e como a testamos. Você mesmo pode examinar o código-fonte público.

## O que prometemos

### 1. Não conseguimos ler o que você compartilha

O Locker criptografa o conteúdo no seu dispositivo antes do envio. **Como cumprimos:** A chave fica depois de `#` no link ou em uma chave separada ou frase-senha. Ela nunca chega ao servidor. **Como testamos:** Criptografamos com o código real do site e da extensão e conferimos que a cópia do servidor não contém nada do original.

### 2. Seu acesso nunca abre arquivos

Convites, códigos de acesso, Palavras ou Emojis de acesso e planos só permitem criar Lockers. **Como cumprimos:** Cada Locker tem uma chave nova, sem relação com seu código de acesso. **Como testamos:** Tentamos um token de provisionamento roubado, Palavras de acesso, um convite, um código de revogação, o endereço público de um Locker e a chave de outro Locker. Nenhum abre o Locker.

### 3. Sem contas convencionais nem perfis pessoais

Sem conta convencional: nada de nome, e-mail, telefone, nome de usuário ou senha. Seu acesso é um registro opaco da sua cota. **Como cumprimos:** Convites de uso único e Palavras ou Emojis de acesso. A cobrança fica fora do Locker. **Como testamos:** Verificamos os registros de acesso em busca de informações que identifiquem alguém.

### 4. Envios anônimos, sem vínculo guardado entre acesso e arquivos

**Como cumprimos:** Onde criar Lockers exige acesso, dois serviços separados fazem o trabalho. O serviço de autorização verifica seu acesso e assina um token de envio cego; ele nunca vê o token, seus arquivos nem seus Lockers. O serviço de armazenamento aceita esse token anônimo e nunca recebe seu código de acesso, então não consegue saber de qual acesso veio um envio. A cota conta o uso, não quais Lockers você cria. **Como testamos:** Verificamos que os envios levam só o token e, depois dos envios, procuramos cada identificador de Locker nos registros de acesso. Nenhum fica guardado lá.

### 5. Guardamos o mínimo possível, pelo menor tempo possível

O Locker exclui na hora os Lockers expirados e os acessos encerrados. Os backups do operador ficam fora do app. Ele intencionalmente não guarda endereços IP, detalhes do navegador, históricos de visualização nem logs administrativos. Os limites de taxa usam identificadores temporários na memória. Registros de data e hora do sistema de arquivos podem permanecer, e os logs da hospedagem e do proxy precisam de uma revisão à parte. **Como testamos:** Verificamos toda a saída do servidor durante envios, downloads e falhas em busca de endereços, identificadores e textos do navegador.

### 6. Sem rastreamento nem análise de terceiros

Sem análises, rastreadores, scripts, fontes ou imagens externas. Nenhum referenciador é enviado. **Como testamos:** Carregamos cada tela e procuramos solicitações externas, cookies e armazenamento que tenha sobrado.

### 7. O Locker minimiza o que fica no navegador

O Locker não guarda chaves de arquivo, frases-senha nem conteúdo. A extensão guarda por pouco tempo os links de compartilhamento concluídos no armazenamento de sessão. Seu dispositivo guarda uma chave que só serve para excluir (que não consegue abrir o Locker) e suas configurações. Navegadores e sistemas operacionais podem guardar os próprios dados. **Como testamos:** Procuramos a chave, a frase-senha e o conteúdo em todos os armazenamentos do navegador nos dois dispositivos.

### 8. Os segredos começam ocultos para quem está por perto

Chaves, códigos QR e frases-senha começam ocultos. O Locker os esconde de novo quando você troca de app.

### 9. É software livre que você pode verificar

O Locker é 100% software livre e de código aberto (FLOSS), incluindo os testes. Ele é licenciado sob a GNU AGPL v3 ou posterior. Qualquer pessoa pode lê-lo, executá-lo e verificá-lo.

### 10. O Nearby não precisa de serviço de sinalização

O Nearby (beta) usa códigos de câmera para parear dispositivos e depois envia os arquivos diretamente. Ele não precisa de servidor de sinalização, STUN nem TURN. Dispositivos e redes ainda podem ver detalhes da conexão. O Nearby não é um transporte do Tor nem do I2P.

## O que nenhum serviço pode prometer

- **O código que você recebe.** Um servidor controla o JavaScript que entrega e poderia mudá-lo. A [extensão do navegador](extension.html) executa código instalado. O código-fonte público mostra o que o servidor deveria entregar.
- **Tamanhos e horários.** O servidor vê os tamanhos criptografados, a validade e o horário das solicitações. O tamanho pode dar pistas sobre o comprimento do conteúdo.
- **Seus dispositivos.** Malware ou navegadores comprometidos veem o mesmo que você.
- **Registros fora do Locker.** Sua rede, seu host e o site onde você comprou podem manter os próprios registros.
- **Anonimato na rede.** Os tokens de envio anônimos escondem de qual acesso veio um envio, não de onde você se conecta. Quem observar o serviço ou sua rede pode relacionar pedidos pelo horário. Use o Tor para esconder seu endereço.

Veja [O modelo de ameaças](threat-model.html).
