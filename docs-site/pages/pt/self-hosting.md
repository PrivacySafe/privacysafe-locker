<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Hospedagem própria
description: Instale e execute seu próprio Locker com nginx ou Apache, com ou sem Tor.

O PrivacySafe Locker é 100% software livre e de código aberto (FLOSS), sob a GNU AGPL v3 ou posterior. Execute seu próprio servidor.

## Requisitos

Você precisa de um servidor novo com Ubuntu 24.04 ou 26.04 LTS, Debian 13 ou Debian unstable, ou Trisquel 12. Configure os registros DNS do seu domínio e do alias `www.`. Abra as portas 80 e 443 e garanta acesso SSH. O Docker também é compatível.

## Instalação

```bash
sudo ./install.sh
```

Digite seu domínio principal (por exemplo `privacysafe.example`). Escolha se vai servir o alias `www.`, que redireciona para o domínio principal. Digite um endereço de e-mail para avisos de certificados. O instalador verifica o servidor antes de fazer qualquer mudança e para se alguma verificação falhar. Ele instala e verifica tudo e depois mostra o endereço onion. Veja `deploy/FRESH_OS_INSTALL.md` no código-fonte para a instalação automática e outras opções. A configuração guiada tem nove passos curtos: implantação, planos do serviço, endereço do site e servidor web, HTTPS, Tor, informações de contato públicas, proteção contra abuso, atualizações de segurança e uma revisão de cada mudança antes de instalar qualquer coisa. Os links curtos vêm ativados por padrão. No passo 3, você pode informar um domínio curto próprio para links ainda mais curtos; ele apenas redireciona para o seu Locker, e quem acessa pelo onion sempre recebe links onion. Os preços de mercado são opcionais e ficam nas configurações avançadas. No final, ele verifica que tudo funciona, não apenas que está rodando.

Novas instalações são uma implantação **TEST** gratuita e aberta a todos: 25 MB por Locker, guardados por até 3 dias. Escolha **PRODUCTION** (`--production`) para acesso por convite, níveis e autorização anônima de envios.

## O que ele configura

- **O Locker** roda com uma conta de serviço. Ele guarda os Lockers criptografados em uma pasta privada com nome aleatório dentro do diretório de dados (padrão `/var/lib/privacysafe-locker`; use `--data-dir` para mudá-lo e `--prefix` para o local do aplicativo). O instalador cria a pasta uma vez. Ela nunca é renomeada.
- **nginx ou Apache**, reforçados com TLS 1.3 apenas, HSTS, cabeçalhos de segurança rígidos e **logs de acesso desativados**. Nomes de host desconhecidos e o endereço IP puro são recusados.
- **Um site onion do Tor** para todo o Locker, anunciado ao Tor Browser.
- **Certificados** do Let's Encrypt, renovados automaticamente.
- **Atualizações**: o instalador atualiza primeiro todos os pacotes. nginx e tor vêm dos próprios projetos. As atualizações de segurança são instaladas automaticamente, inclusive as do Node.js.
- **Limpeza** dos Lockers expirados.
- **Proteção contra abusos**: bloqueios curtos e automáticos de origens que inundam o site (só na memória, nunca registrados) e bloqueios que você mesmo define. Veja `docs/ABUSE_PROTECTION.md` no código-fonte.

## Configuração

Defina a retenção, os tamanhos de arquivo, os limites de taxa, os links curtos, o acesso, os planos e a conexão com o WordPress em `server.conf`. Esse arquivo também define o endereço dos guias de ajuda e os endereços onion dos sites vinculados para quem visita pelo Tor. Veja `docs/CONFIGURATION.md` no código-fonte.

Gerencie o servidor por SSH com `privacysafe-locker-admin`. Veja [Administração](administration.html).

## Obter o código-fonte

Obtenha o código-fonte em [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), licenciado sob a GNU AGPL v3 ou posterior.

## Nearby (experimental)

O Nearby está em beta e vem ativado. Para desativá-lo, defina `"nearby": {"enabled": false}` na configuração do servidor e reinicie o servidor. Cada pessoa também pode desativá-lo em Transferência local. Serviços onion nunca oferecem o Nearby.
