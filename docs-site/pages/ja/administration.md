<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: 管理
description: SSH 経由の管理ツールで、招待、アクセス、プラン、上限、クリーンアップを管理します。

ウェブの管理画面はありません。SSH で接続し、サービスアカウントで管理ツールを実行します：

```bash
privacysafe-locker-admin COMMAND [options]
```

アクセス関連のコマンドは、稼働中のサーバーと通信します。アクセスコードはコマンドラインで受け取らず、入力を求めます。`revoke` コマンドは確認を求めます。削除コマンドは、`--execute` を付けるまでプレビューだけを表示します。`--offline` はサーバー停止中にだけ使ってください。コマンドは現在の状態を変えるだけで、ログも履歴も残しません。

## 招待とアクセス

| コマンド | 内容 |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | 1 回限りの招待を作成します。表示は一度だけで、保持するのはハッシュだけです。作成されたアクセスに有効期限はありません。 |
| `invite-cancel` | 未使用の招待を取り消します |
| `access-status` | 存在するかどうかとプラン |
| `tier-set --tier T` | 利用量をリセットせずにプランを変更します |
| `revoke` | アクセスを完全に終了し、その記録を削除します。購入を確認したうえで REVOKE と入力して確定します。 |
| `maintenance` | 期限切れの招待と中断した操作を片付けます |

## 上限

| コマンド | 内容 |
|---|---|
| `limits-policy` | 4 つのプランとサーバーの上限を表示します |
| `limits-show` | 適用中の上限と残り |
| `limits-set --uploads N --bytes N --max-file N` | 1 つのアクセスに個別の上限を設定します |
| `limits-clear` | プランの上限に戻します |
| `allowance-reset` | 枠をすぐに全回復します |

## Locker と報告

Locker は期限切れのものを自動で削除します。ツールを使えば、指定した日数より古い Locker を削除できます。報告された Locker を停止することもできます（そのコードで `disable`）。作成者の情報は保存していないため、ツールでも誰が作成したかはわかりません。

## WordPress プラグイン

`provision-token` で [WordPress プラグイン](wordpress-plugin.html)用のトークンを作成します。Locker はそれを一度だけ表示します。リクエストは数分間だけ受け付け、保存はしません。

## 暗号資産と支払いの市場価格

連絡先カードの通貨換算には公開価格を使います。インストーラーは独立した価格サービスを設定しますが、既定ではオフです。有効にするには：

1. CoinGecko の API キーを `/etc/privacysafe-locker/coingecko.key` に保存し、root だけが読めるようにします。`sudo install -m 0400 /dev/null` でファイルを作成し、`sudoedit` で編集します。こうすればキーがシェルの履歴に残りません。
2. 次のコマンドを 1 回実行します: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`。プラン、クレジット、CIA と AUDD の公開トークン情報を確認します。
3. `/etc/privacysafe-locker/market-data.env` に `MD_TRANSPORT=subscription` を設定します。CoinGecko からこのフィードを公開してよいと書面で確認を得た場合にだけ `MD_PUBLISH_CONFIRMED=yes` を追加します。その後 `sudo systemctl enable --now privacysafe-locker-market-data` を実行します。

このサービスは決まったスケジュールで決まった資産リストを取得し、リクエスト数は月に約 108,000 件です。厳格な月間予算で利用量を制限します。メンバーの情報を CoinGecko に送ることはありません。このサービスがなくても、Locker のほかの機能はすべて使えます。詳しくは `tools/market-data/README.md` をご覧ください。

## 保守と確認

| コマンド | 内容 |
|---|---|
| `doctor` | フォルダーの権限、インデックス、履歴ファイルを読み取り専用で確認します。顧客データは扱いません |
| `privacy-audit` | プライバシー設定を読み取り専用で確認します。ホスト、プロキシ、バックアップは確認しません。 |
| `defense-audit` | レート制限とアップロード用の空き容量を表示します |
| `temp-cleanup` | 24 時間を過ぎた未完了のアップロードを削除します |
| `purge-older DAYS` | DAYS 日より古い Locker のうち削除対象をプレビューします。削除するには `--execute --confirm-all` を付けます |

コマンドとオプションの一覧は `privacysafe-locker-admin help` で確認できます。
