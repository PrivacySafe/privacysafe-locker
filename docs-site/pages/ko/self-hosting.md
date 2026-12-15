<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 직접 호스팅
description: nginx나 Apache로, Tor와 함께 또는 Tor 없이 나만의 Locker를 설치하고 운영하세요.

PrivacySafe Locker는 GNU AGPL 버전 3 이상으로 배포되는 100% 자유 오픈 소스 소프트웨어(FLOSS)입니다. 직접 서버를 운영하세요.

## 요구 사항

Ubuntu 24.04 또는 26.04 LTS, Debian 13, Debian unstable, Trisquel 12를 실행하는 새 서버가 필요합니다. 도메인과 `www.` 별칭의 DNS 레코드를 설정하세요. 포트 80과 443을 열고 SSH로 접속할 수 있는지 확인하세요. Docker도 지원합니다.

## 설치

```bash
sudo ./install.sh
```

기본 도메인을 입력하세요(예: `privacysafe.example`). 기본 도메인으로 리디렉션하는 `www.` 별칭을 제공할지 선택하세요. 인증서 알림을 받을 이메일 주소를 입력하세요. 설치 프로그램은 무엇이든 바꾸기 전에 서버를 확인하고, 확인에 실패하면 멈춥니다. 그다음 모든 것을 설치하고, 검증하고, onion 주소를 보여 줍니다. 무인 설치와 기타 옵션은 소스 코드의 `deploy/FRESH_OS_INSTALL.md`를 참고하세요. 안내형 설정은 짧은 9단계입니다. 배포 방식, 서비스 플랜, 웹사이트 주소와 웹 서버, HTTPS, Tor, 공개 연락처 정보, 악용 방지, 보안 업데이트, 그리고 무엇이든 설치하기 전에 모든 변경 사항을 검토하는 단계입니다. 단축 링크는 기본으로 켜져 있습니다. 3단계에서 더 짧은 링크를 위해 직접 소유한 짧은 도메인을 입력할 수 있습니다. 이 도메인은 Locker로 넘겨 주기만 하며, onion으로 접속한 방문자는 항상 onion 링크를 받습니다. 시세는 선택 사항이며 고급 설정에서 정합니다. 마지막에는 실행 중인지뿐 아니라 실제로 제대로 작동하는지 확인합니다.

새 설치는 누구나 무료로 쓸 수 있는 **TEST** 배포입니다. Locker당 25MB, 최대 3일 보관됩니다. 초대 기반 접근, 요금제, 익명 업로드 인증을 쓰려면 **PRODUCTION**(`--production`)을 선택하세요.

## 설정하는 것

- **Locker**는 서비스 계정으로 실행됩니다. 암호화된 Locker를 데이터 디렉터리 안의 무작위 이름 비공개 폴더에 저장합니다(기본값 `/var/lib/privacysafe-locker`. 바꾸려면 `--data-dir`, 앱 위치는 `--prefix`를 사용하세요). 설치 프로그램은 폴더를 한 번 만들며, 이름은 절대 바뀌지 않습니다.
- TLS 1.3 전용, HSTS, 엄격한 보안 헤더, **꺼진 접근 로그**를 포함해 강화된 **nginx 또는 Apache**. 알 수 없는 호스트 이름과 IP 주소 직접 접속은 거부됩니다.
- Tor Browser에 알리는, Locker 전체를 위한 **Tor onion 사이트**.
- 자동으로 갱신되는 Let's Encrypt **인증서**.
- **업데이트**: 설치 프로그램은 먼저 모든 패키지를 업데이트합니다. nginx와 tor는 각 프로젝트에서 받습니다. Node.js 업데이트를 포함한 보안 업데이트는 자동으로 설치됩니다.
- 만료된 Locker **정리**.
- **남용 방지**: 사이트에 요청을 대량으로 보내는 출처를 잠시 자동으로 차단하고(메모리에만 있으며 로그로 남지 않음), 직접 설정한 차단을 적용합니다. 소스의 `docs/ABUSE_PROTECTION.md`를 참고하세요.

## 설정

`server.conf`에서 보관 기간, 파일 크기, 속도 제한, 짧은 링크, 접근, 요금제, WordPress 연결을 설정하세요. 이 파일은 도움말 안내서 주소와 Tor 방문자를 위한 연결 사이트의 onion 주소도 설정합니다. 소스 코드의 `docs/CONFIGURATION.md`를 참고하세요.

SSH로 `privacysafe-locker-admin`을 사용해 서버를 관리하세요. [관리](administration.html)를 참고하세요.

## 소스 받기

소스 코드는 GNU AGPL 버전 3 이상으로 [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker)에서 받을 수 있습니다.

## Nearby(실험적)

Nearby는 베타이며 기본으로 켜져 있습니다. 끄려면 서버 설정에서 `"nearby": {"enabled": false}`를 지정하고 서버를 다시 시작하세요. 개인도 로컬 전송에서 끌 수 있습니다. onion 서비스에서는 Nearby를 절대 제공하지 않습니다.
