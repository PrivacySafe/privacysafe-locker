<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: WordPress 플러그인
description: WordPress에서 Locker 접근을 관리하세요. 설정 이메일을 보내고, 등급을 바꾸고, 접근을 종료하거나 교체하세요. 결제와 파일 접근은 없습니다.

WordPress용 PrivacySafe Locker 플러그인으로 사이트가 회원에게 Locker 접근을 줄 수 있습니다. 누가 자격이 있는지는 사이트가 정합니다. 플러그인은 접근을 설정하고 초대 이메일을 보냅니다. 전자상거래 플러그인 없이 모든 WordPress 사이트에서 작동합니다. 결제는 별도로 유지됩니다.

## 하는 일

- **접근 만들기:** 일회용 초대를 만들고 설정 링크(`#invite=…`)를 이메일로 보냅니다. 링크를 열면 초대가 입력되기만 하고, **{{ui:agContinue}}**를 선택해야 사용됩니다. Locker는 초대의 해시와 등급만 받으며 이름, 이메일, WordPress ID는 받지 않습니다. 이메일은 회원의 WordPress 언어를 사용합니다.
- 각 사용자 프로필의 **지원 작업**(*manage_privacysafe_locker* 권한이 있는 사용자용): 설정 이메일 다시 보내기, 사용하지 않은 초대 취소, 등급 변경, **접근 종료**, 또는 이전 접근을 종료한 뒤 새 초대로 **접근 교체**. 접근 종료는 영구적이며 확인이 필요합니다.
- 지원팀이 프로필을 열면 **현재 상태**가 표시됩니다: 초대 대기 중, 설정 중, 활성, 설정 필요, 확인 불가. 누군가 스스로 접근을 취소했다면 상태에 더 이상 존재하지 않는 것으로 반영됩니다. WordPress는 이유를 받지 않습니다.

사이트 코드에서 `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`로 접근을 부여하세요. 신규 가입자 자동 접근은 기본으로 꺼져 있으며, 사이트가 `PSL_LOCKER_AUTO_PROVISION_TIER`를 설정한 경우에만 적용됩니다.

## 경계

- 플러그인 토큰은 초대를 만들고, 직접 만든 접근을 확인하고, 등급을 바꾸고, 종료할 수 있습니다. Locker를 업로드, 열기, 나열, 삭제하거나, 링크나 키를 보거나, 접근을 나열하거나, 관리 도구로 만든 접근을 볼 수는 없습니다.
- Locker는 토큰과 참조의 키 기반 지문만 보관합니다. WordPress는 각 사용자의 현재 참조를 보관하고, 등급은 저장하지 않고 Locker에서 읽으며, 초대 비밀은 이메일을 보낼 때까지만 보관합니다. 어느 쪽도 요청을 로그로 남기거나 이전 접근 기록을 보관하지 않습니다.
- 요청은 인증서 검증을 거치고 리디렉션 없이 HTTPS를 사용합니다. 실패했거나 응답을 받지 못한 요청은 절대 종료된 접근으로 처리하지 않습니다. 늦게 도착한 응답이 더 새로운 접근을 지울 수 없습니다.

## 설정

1. Locker 서버에서 `privacysafe-locker-admin provision-token`을 실행하세요. 출력된 줄을 `server.conf`에 넣고 다시 시작하세요.
2. `wp-config.php`에서 `PSL_LOCKER_API_BASE`(`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN`, `PSL_LOCKER_SITE_URL`(`https://YOUR-LOCKER`)을 설정하세요.
3. 플러그인을 활성화하세요. 관리자에게 권한이 주어집니다. 필요에 따라 지원 담당자에게도 부여하세요.

제거하면 플러그인의 연결과 권한이 사라집니다. 기존 접근은 Locker에서 종료할 때까지 활성 상태로 남습니다.
