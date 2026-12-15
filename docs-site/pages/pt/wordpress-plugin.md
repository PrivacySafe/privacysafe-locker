<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Plugin para WordPress
description: Gerencie o acesso ao Locker no WordPress. Envie e-mails de configuração, mude níveis, encerre ou substitua acessos. Sem pagamentos nem acesso a arquivos.

O plugin do PrivacySafe Locker para WordPress permite que sites deem acesso ao Locker aos seus membros. O site decide quem tem direito. O plugin configura o acesso e envia o e-mail de convite. Ele funciona em qualquer site WordPress sem plugin de comércio. Os pagamentos ficam separados.

## O que ele faz

- **Criar acesso:** Cria um convite de uso único e envia um link de configuração por e-mail (`#invite=…`). Abrir o link só preenche o convite. Selecionar **{{ui:agContinue}}** o usa. O Locker recebe só o hash do convite e o nível, nunca um nome, um e-mail ou um ID do WordPress. O e-mail usa o idioma do WordPress do membro.
- **Ações de suporte** no perfil de cada usuário (para usuários com a permissão *manage_privacysafe_locker*): reenviar e-mails de configuração, cancelar convites não usados, mudar níveis, **encerrar o acesso** ou **substituir o acesso** por um convite novo depois de encerrar o antigo. Encerrar o acesso é permanente e exige confirmação.
- **O status atual** aparece quando o suporte abre um perfil: convite pendente, configuração em andamento, ativo, configuração necessária ou não foi possível verificar. Se alguém revogar o próprio acesso, o status mostra que ele não existe mais. O WordPress não recebe o motivo.

Conceda acesso no código do site com `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. O acesso automático para novos cadastros vem desativado. Ele só vale se o site definir `PSL_LOCKER_AUTO_PROVISION_TIER`.

## Limites

- O token do plugin pode criar convites e verificar, mudar o nível ou encerrar os acessos que criou. Ele não consegue enviar, abrir, listar ou excluir Lockers, ver links ou chaves, listar acessos nem ver acessos criados com a ferramenta de administração.
- O Locker guarda só impressões digitais com chave do token e das referências. O WordPress guarda a referência atual de cada usuário, lê o nível no Locker sem guardá-lo e mantém o segredo do convite só até enviar o e-mail. Nenhum dos lados registra as solicitações nem guarda histórico de acessos anteriores.
- As solicitações usam HTTPS com validação de certificado e sem redirecionamentos. Solicitações com falha ou sem resposta nunca contam como acesso encerrado. Uma resposta atrasada não consegue remover um acesso mais novo.

## Configuração

1. No servidor do Locker, execute `privacysafe-locker-admin provision-token`. Coloque a linha exibida em `server.conf` e reinicie.
2. Em `wp-config.php`, defina `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` e `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Ative o plugin. Os administradores recebem a permissão. Conceda-a à equipe de suporte conforme necessário.

A desinstalação remove as associações e a permissão do plugin. Os acessos existentes continuam ativos até serem encerrados no Locker.
