<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 관리
description: SSH로 관리 도구를 사용해 초대, 접근, 요금제, 한도, 정리를 관리하세요.

웹 관리 인터페이스는 없습니다. SSH로 접속해 서비스 계정으로 관리 도구를 실행하세요:

```bash
privacysafe-locker-admin COMMAND [options]
```

접근 명령은 실행 중인 서버와 통신합니다. 명령줄에서 접근 코드를 받는 대신 입력하라고 요청합니다. `revoke`는 확인을 요청합니다. 삭제 명령은 `--execute`를 추가하기 전까지 미리보기만 보여 줍니다. `--offline`은 서버가 멈춰 있을 때만 사용하세요. 명령은 로그나 기록을 남기지 않고 현재 상태를 바꿉니다.

## 초대와 접근

| 명령 | 기능 |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | 한 번만 쓰는 초대를 만듭니다. 한 번 표시되며 해시만 저장됩니다. 만들어진 접근은 만료되지 않습니다. |
| `invite-cancel` | 사용하지 않은 초대를 취소합니다 |
| `access-status` | 존재 여부와 요금제 |
| `tier-set --tier T` | 사용량을 초기화하지 않고 요금제를 바꿉니다 |
| `revoke` | 접근을 영구적으로 종료하고 기록을 삭제합니다. 구매를 확인한 뒤 REVOKE를 입력해 확인하세요. |
| `maintenance` | 만료된 초대와 멈춘 작업을 정리합니다 |

## 한도

| 명령 | 기능 |
|---|---|
| `limits-policy` | 네 가지 요금제와 서버 한도를 보여 줍니다 |
| `limits-show` | 적용 중인 한도와 남은 양 |
| `limits-set --uploads N --bytes N --max-file N` | 접근 하나에 대한 사용자 지정 한도 |
| `limits-clear` | 요금제 한도로 되돌립니다 |
| `allowance-reset` | 할당량을 즉시 가득 채웁니다 |

## Locker와 신고

Locker는 만료된 항목을 자동으로 삭제합니다. 도구로 지정한 일수보다 오래된 Locker를 삭제하세요. 신고된 Locker를 중지할 수도 있습니다(해당 코드로 `disable`). 이 정보는 저장되지 않으므로 도구는 누가 만들었는지 알 수 없습니다.

## WordPress 플러그인

`provision-token`으로 [WordPress 플러그인](wordpress-plugin.html)용 토큰을 만드세요. Locker는 이를 한 번 보여 줍니다. 요청은 몇 분 동안만 허용되며 저장되지 않습니다.

## 암호화폐 시세와 결제

연락처 카드의 통화 환산은 공개 가격을 사용합니다. 설치 프로그램은 별도의 가격 서비스를 설정하며, 기본값은 꺼짐입니다. 켜려면:

1. CoinGecko API 키를 root만 읽을 수 있도록 `/etc/privacysafe-locker/coingecko.key`에 저장하세요. `sudo install -m 0400 /dev/null`로 파일을 만들고 `sudoedit`로 편집하세요. 그러면 키가 셸 기록에 남지 않습니다.
2. 다음을 한 번 실행하세요: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. 요금제, 잔액, CIA와 AUDD 토큰의 공개 정보를 확인합니다.
3. `/etc/privacysafe-locker/market-data.env`에 `MD_TRANSPORT=subscription`을 설정하세요. `MD_PUBLISH_CONFIRMED=yes`는 CoinGecko가 이 피드를 게시해도 된다고 서면으로 확인한 경우에만 추가하세요. 그런 다음 `sudo systemctl enable --now privacysafe-locker-market-data`를 실행하세요.

이 서비스는 정해진 일정에 따라 정해진 자산 목록을 요청하며, 한 달에 약 108,000건입니다. 엄격한 월 예산이 사용량을 제한합니다. CoinGecko에 회원 정보는 전혀 보내지 않습니다. Locker의 다른 모든 기능은 이 서비스 없이도 작동합니다. 자세한 내용은 `tools/market-data/README.md`를 참고하세요.

## 유지 관리와 점검

| 명령 | 기능 |
|---|---|
| `doctor` | 폴더 권한, 인덱스, 로그 파일에 대한 읽기 전용 점검. 고객 데이터는 포함하지 않음 |
| `privacy-audit` | 개인정보 보호 설정의 읽기 전용 점검. 호스트, 프록시, 백업은 점검하지 않습니다. |
| `defense-audit` | 속도 제한과 업로드용 여유 공간을 보여 줍니다 |
| `temp-cleanup` | 24시간보다 오래된 미완료 업로드를 삭제합니다 |
| `purge-older DAYS` | DAYS보다 오래된 모든 Locker 삭제를 미리 보여 줍니다. 삭제하려면 `--execute --confirm-all`을 추가하세요 |

명령과 옵션의 전체 목록은 `privacysafe-locker-admin help`를 실행하세요.
