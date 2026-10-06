# 技術スタックと AWS デプロイの展望

日本語 | [中文](./TECH-STACK-AND-DEPLOYMENT.zh.md)

## 1. 現在の技術スタック

| レイヤー | 技術 | 説明 |
|---|---|---|
| フロントエンド | 素の HTML / CSS / JavaScript | `frontend/` 配下。ビルド不要の静的ファイル。中国語・日本語の切り替えは `js/locale.js` と `js/employees.js` の `uiText` で実装 |
| バックエンド | Node.js（22.13 以上）標準 `http` モジュール | `backend/server.js`。フレームワーク・外部依存なし。静的ファイルと REST API を同時に提供 |
| データベース | SQLite（`node:sqlite`） | ファイルは `backend/data/employees.sqlite`。`node:sqlite` は実験的 API のため、起動時に ExperimentalWarning が出る |
| API | `/api/v1/employees`（GET / POST）、`/api/v1/employees/:id`（PUT）、`/api/v1/employees/:id/skills`（GET / PUT） | 日本語フィールド `nameJa` / `titleJa` / `bioJa` / `detailsJa` |
| 起動 | `npm start` | `127.0.0.1` で待ち受け。ポートは環境変数 `PORT`（既定 3000） |

## 2. 利用シーン

- 社内 IP からのみアクセス可能。
- アクセスは非常に少なく、たまに閲覧・編集する程度。
- データ量は小規模（社員数十名以内）。

高性能・高可用性よりも、低コストで運用負荷が小さいことを重視します。

## 3. デプロイ方式の比較

| 方式 | SQLite の可否 | 評価 |
|---|---|---|
| EC2 単体 + EBS | 可 | 変更が最小。サーバー保守と S3 への定期バックアップが必要 |
| ECS Fargate / App Runner / Beanstalk（複数インスタンス） | 不向き | ローカルディスクは一時的で、再起動・再デプロイでデータが消える。複数台ではデータが不整合になる |
| EFS 上の SQLite | 非推奨 | NFS のファイルロックが不安定で、書き込み破損のリスクがある |
| RDS / Aurora Serverless | ドライバー変更が必要 | 可能だが固定費が高く、この規模には過剰 |
| **Lambda + DynamoDB（推奨）** | SQLite は使わない | 従量課金で、待機中はほぼ 0 円。少ないアクセスに最適 |

## 4. 推奨アーキテクチャ：サーバーレス

```mermaid
flowchart LR
  U[社内ネットワーク] --> CF[CloudFront + IP 制限]
  CF --> S3[S3 静的フロントエンド]
  CF --> API[API Gateway / Lambda Function URL]
  API --> L[Lambda Node.js]
  L --> D[(DynamoDB)]
```

- **フロントエンド**：`frontend/` を S3 に置き、CloudFront 経由で配信。
- **IP 制限**：WAF の IP セットを使用。コストを抑えたい場合は API Gateway のリソースポリシーも可。
- **バックエンド**：`backend/server.js` のルーティングを Lambda ハンドラーに分割。
- **データベース**：DynamoDB。社員は `pk = EMP005` のように保存し、スキルはリストとして保持。データ量が小さいため、全社員の取得は Scan で十分で、セカンダリインデックスは不要。
- **書き込み API の保護**：IP 制限に加え、共有トークンの追加も検討。

## 5. 必要な変更点

1. **データアクセス層の分離**：`repository` モジュールを作成し、`list / get / create / update / getSkills / saveSkills` を定義。ローカルは SQLite のまま、デプロイ時は DynamoDB 実装に切り替える。
2. **Lambda のエントリーポイント**：既存の検証・ルーティングロジックを再利用するハンドラーを追加（または `serverless-http` を利用）。
3. **待ち受けアドレス**：ローカルは `127.0.0.1` のまま、コンテナやサーバーでは環境変数で `0.0.0.0` に変更できるようにする。
4. **実験的 API の置き換え**：SQLite を使い続ける場合は `better-sqlite3` への変更を推奨。
5. **DB ファイルを Git 管理から外す**：`backend/data/*.sqlite*` を `.gitignore` に追加し、シードスクリプトで初期化する。
6. **初期データの移行**：現在の SQLite の社員データを DynamoDB に投入するスクリプトを作成。
7. **IaC の導入**：AWS SAM または CDK で S3・CloudFront・WAF・Lambda・DynamoDB をまとめて管理。
8. **フロントエンドの API 先**：CloudFront で `/api/*` を同一ドメインに転送すれば、フロントのコード変更も CORS 対応も不要。

## 6. コスト見積もり（月数十回のアクセス）

| 項目 | 費用 |
|---|---|
| Lambda / DynamoDB / S3 / CloudFront | ほぼ無料枠内 |
| WAF | 固定費が月 5〜10 ドル程度 |
| WAF の代わりに API Gateway リソースポリシーを使用 | ほぼ 0 |

## 7. 推奨ロードマップ

1. データアクセス層を分離し、ローカル開発では引き続き SQLite を使用。
2. DynamoDB 実装と Lambda ハンドラーを追加。
3. SAM でデプロイし、IP 制限を設定。
4. 将来、リレーショナルな検索や大量データが必要になったら RDS へ移行。

## 8. 補足：まず公開してから最適化する案

コードを変えずに早く公開したい場合は、EC2（t4g.nano など）+ EBS を使い、セキュリティグループで社内 IP に限定し、SQLite ファイルを cron で S3 にバックアップします。欠点はサーバーを自分で保守する必要がある点です。