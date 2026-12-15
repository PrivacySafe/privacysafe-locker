<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: O modelo de ameaças
description: De quem o Locker protege você, o que essas pessoas conseguem ver e onde a proteção termina.

Entenda de quem o Locker protege você e quais são os limites dessa proteção.

## Alguém observando a rede

Isso inclui seu provedor de internet, quem opera o Wi-Fi ou qualquer pessoa que observe a rede. **Eles conseguem ver** que você usa um servidor do Locker e, mais ou menos, quantos dados trafegam. **Eles não conseguem ver** o que você compartilha, graças ao HTTPS e à criptografia no seu dispositivo. A chave do link nunca chega ao servidor. O Tor pode esconder o destino de observadores locais.

## O operador do servidor, ou quem invadir o servidor

**Eles conseguem ver** os Lockers criptografados, os tamanhos criptografados exatos, os horários de validade e as contagens de aberturas. Enquanto cuidam das solicitações, também veem endereços IP e horários. Nenhum registro em disco liga códigos de acesso a Lockers. Eles podem excluir Lockers ou recusar o serviço, mas não conseguem descriptografar o conteúdo sem as chaves. **O limite:** O operador controla o JavaScript entregue ao seu navegador e poderia mudá-lo em uma visita posterior. A extensão instalada e o código-fonte público ajudam a reduzir esse risco. Nenhum app web o elimina por completo.

## Transferências Nearby

Os dispositivos se pareiam por códigos QR em vez de um servidor. Depois do pareamento, o outro dispositivo pode ver seu endereço de rede e os nomes e tamanhos dos arquivos. As redes conseguem ver o momento e o volume. Mantenha os códigos de pareamento em sigilo. Uma VPN talvez não esconda todos os endereços. O Nearby não é um transporte do Tor nem do I2P. Use o Tor ou os códigos de câmera se isso importar para você.

## O provedor de hospedagem

O host vê o que o operador do servidor vê, mais os registros de rede que mantiver. O Locker desativa os logs de acesso nas configurações do servidor web. Confira separadamente as configurações do seu provedor de hospedagem.

## O site que concede o acesso

O site que concede acesso, como a loja da Ivy Cyber ou um site com o plugin para WordPress, pode criar convites. Ele só pode verificar, mudar o nível ou encerrar os acessos que criou. Ele mantém os próprios registros. **Ele não consegue** enviar, abrir, listar ou excluir Lockers, nem ver links ou chaves. Veja [Plugin para WordPress](wordpress-plugin.html).

## Alguém que conhece seu acesso

Alguém com seu código de acesso e suas Palavras ou Emojis de acesso poderia usar sua cota para criar Lockers. **Essa pessoa não consegue** abrir nenhum Locker com esse acesso. Encerre o acesso com seu código de revogação, use sua frase de recuperação para escolher novas Palavras ou Emojis de acesso ou fale com o suporte informando seu código de acesso.

## Alguém com o link de um Locker

**Com um link padrão, eles conseguem** abrir aquele Locker, porque o link contém a chave. Outros modos exigem também uma frase-senha ou uma chave separada. Compartilhe os links só com o destinatário. Considere um limite de aberturas ou Ver uma vez. **Eles não conseguem** usar o link para abrir outro Locker.

## Alguém com um link só de frase secreta

**Eles conseguem** baixar os dados criptografados e tentar adivinhar a frase-senha offline. O scrypt torna cada tentativa cara. Oito ou mais palavras geradas (88 bits com oito palavras) tornam a adivinhação inviável. Quatro palavras sozinhas, não.

## Alguém ao seu lado

**Eles podem** ver sua tela. O Locker esconde chaves, códigos QR e frases-senha até você revelá-los e os esconde de novo quando você troca de app. No Nearby, comparem pessoalmente os oito emojis nas duas telas. Serem iguais não prova a identidade da outra pessoa.

## Alguém com seu dispositivo

O Locker não guarda conteúdo nem chaves de arquivo. Navegadores e sistemas operacionais podem guardar os próprios dados. Seu dispositivo guarda uma chave que só serve para excluir os Lockers que criou, além do seu código de acesso se você escolheu lembrá-lo.

## Alguém que envia algo nocivo

O servidor não consegue ler o conteúdo dos Lockers. Arquivos que podem executar código são só para download e mostram um aviso. Qualquer pessoa pode denunciar um Locker na página de abuso do operador usando o código dele. O código não consegue abrir o Locker.

## Fora do modelo

A proteção não cobre malware, navegadores comprometidos, retenção de dados pelo sistema nem captura de tela privilegiada. Os destinatários podem salvar o que você envia. Isso faz parte de compartilhar.
