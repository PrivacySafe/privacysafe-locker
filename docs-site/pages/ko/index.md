<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: 개요
description: 기기에서 직접 이루어지는 암호화로 파일, 메모, 연락처 카드를 공유하세요.

PrivacySafe Locker로 파일, 메모, 연락처 카드를 공유하세요. 모든 것은 기기를 떠나기 전에 **기기에서 암호화**됩니다. 전체 링크를 공유하거나, 별도 키나 패스프레이즈, 또는 둘 다를 추가로 요구하세요. 서버는 암호화된 데이터를 읽을 수 없으며, Locker가 만료되면 삭제합니다.

Locker는 **보관용이 아니라 임시 공유용**입니다. 보관하고 싶은 것은 직접 사본을 가지고 계세요.

## 여기서 시작하세요

| 하고 싶은 일 | 읽을 문서 |
|---|---|
| Locker의 작동 방식과 약속 이해하기 | [Locker 작동 방식](how-it-works.html), [우리의 약속](promises.html) |
| 개인정보 보호 및 보안 개요와 FAQ 보기 | [개인정보 보호 및 보안](privacy-and-security.html) |
| 암호화 방식을 정확히 확인하기 | [암호화 작동 방식](encryption.html)과 [위협 모델](threat-model.html) |
| 파일, 메모, 사진 보내기 | [시작하기](get-started.html) |
| 암호 문구 추가, 한 번만 열리게 하기, 키 따로 보내기 | [Locker 공유하기](sharing.html) |
| 옆에 있는 휴대폰이나 노트북으로 보내기 | [근거리 전송](local-transfer.html) |
| 내 접근 설정, 복구, 종료 | [접근](access.html) |
| 서비스가 볼 수 있는 것과 없는 것 알기 | [개인정보](privacy.html)와 [보안](security.html) |
| 내 Locker 운영하기 | [직접 호스팅](self-hosting.html) |

## Locker가 다른 점

- **기기에서 암호화.** Locker는 브라우저에서 AES-256-GCM을 사용합니다. 표준 링크에서는 키가 `#` 뒤에 있고, 브라우저는 이 부분을 서버로 보내지 않습니다. 다른 공유 방식은 비밀을 따로 보관합니다.
- **가입 불필요.** Locker를 열 때 계정은 전혀 필요 없습니다. Locker를 만들 때 접근이 필요한 곳에서는 일회용 초대와 접근 단어 또는 이모지 네 개를 사용하세요. 이메일도 비밀번호도 없습니다.
- **임시.** 모든 Locker는 만료됩니다. 만료 시점을 고르거나 한 번만 열리도록 하세요.
- **휴대폰에 맞춤.** Locker는 터치스크린, 키보드, 스크린 리더에 맞게 설계되었습니다. 17개 언어 중에서 고르세요.
- **자유 소프트웨어.** Locker는 GNU AGPL 버전 3 이상으로 배포되는 100% 자유 오픈 소스 소프트웨어(FLOSS)입니다. 누구나 코드를 살펴보고, 실행하고, 검증할 수 있습니다.

## 접근은 파일 접근이 아닙니다

접근으로는 Locker를 **만들** 수 있습니다. 파일을 여는 데는 절대 쓰이지 않습니다. 각 Locker는 자신의 링크와, 필요한 경우 별도 키나 패스프레이즈로 열립니다. [보안](security.html#access-is-not-file-access)을 참고하세요.
