[简体中文](./README.zh.md) | **日本語**

# 社員紹介

素の HTML、CSS、JavaScript、Node.js、SQLite で作られた社員紹介ページです。社員情報と各社員の技術スキルは、ローカルの SQLite データベースに保存されます。

## 動作環境

- Node.js 22.13 以上（Node.js 組み込みの `node:sqlite` を使用）
- npm のサードパーティ依存パッケージのインストールは不要

## 起動

ターミナルでプロジェクトのルートディレクトリ（`package.json` のあるディレクトリ）に移動し、次のコマンドを実行します。

```bash
npm run dev
```

`npm run dev` は最初に `pkill -9 node` を実行し、このマシン上のすべての Node.js プロセスを強制終了してからサービスを起動します。他の Node.js プロジェクトを実行中でないことを確認してから使用してください。`backend/` や `frontend/` などサブディレクトリからでも、npm が上位の `package.json` を探すため実行できます。`package.json` より上位のディレクトリからは実行できません。

`npm` を使わず直接起動することもできます。パスはすべて `server.js` の位置を基準に解決されるため、カレントディレクトリは問いません。

```bash
node backend/server.js
```

既定のサーバーアドレスは <http://127.0.0.1:3000> です。ページファイルは `frontend/index.html` で、`/` または <http://127.0.0.1:3000/index.html> からアクセスできます。

ポートを変更する場合：

```bash
# macOS / Linux / Git Bash
PORT=3001 npm run dev
```

```powershell
# Windows PowerShell
$env:PORT = 3001; npm run dev
```

```bat
:: Windows コマンドプロンプト
set PORT=3001 && npm run dev
```

## ディレクトリ構成

```text
├─ backend/
│  ├─ server.js            # API、SQLite、フロントエンドの静的ファイル配信
│  └─ data/employees.sqlite
├─ frontend/
│  ├─ index.html           # ページ構造のみ
│  ├─ css/styles.css       # スタイル
│  ├─ js/                  # スクリプト（社員管理、言語切替、検索など）
│  └─ images/              # 社員写真
└─ package.json
```

バックエンドは単一プロセスで API とフロントエンドの両方を提供するため、`npm run dev` で起動できます。

## 機能

- SQLite データベースから社員一覧を読み込み、開発グループと部署ごとに表示します。
- 社員の追加、および社員名・役職・部署・自己紹介・詳細プロフィールの編集ができます。
- 各社員の詳細プロフィール内で、その社員自身の技術スキルを管理できます。
- ページでの変更はローカルのバックエンド API 経由で保存され、再読み込み後も保持されます。

## データベース

データベースファイルは `backend/data/employees.sqlite` にあります。初回起動時にサービスがテーブルを自動作成します。社員レコードが存在しない場合は、サンプル社員を 3 件登録します。既存のデータベースが再初期化されることはありません。

バックアップは、サービスを停止してからデータベースファイルを対象に行うことを推奨します。社員データをリセットする意図がない限り、`employees.sqlite` を削除しないでください。削除後に再起動すると、データベースが再作成され、サンプル社員が書き込まれます。

## API

すべての API は JSON を返します。社員 ID の形式は `EMP001` です。

| メソッド | パス | 説明 |
| --- | --- | --- |
| `GET` | `/api/v1/employees` | 全社員を取得 |
| `POST` | `/api/v1/employees` | 社員を追加 |
| `PUT` | `/api/v1/employees/:id` | 社員情報を更新 |
| `GET` | `/api/v1/employees/:id/skills` | 社員のスキルを取得 |
| `POST` または `PUT` | `/api/v1/employees/:id/skills` | 社員のスキル一覧を置き換え |

社員追加のリクエスト例：

```json
{
  "name": "李明",
  "title": "エンジニア",
  "department": "開発本部",
  "group": "dev1",
  "englishRole": "ENGINEERING",
  "bio": "製品の開発と保守を担当しています。"
}
```

スキルのリクエスト例：

```json
{
  "skills": ["TypeScript", "Node.js", "SQLite"]
}
```

社員グループ `group` には `board`（取締役会）、`dev1`（開発本部）、`dev2`（プラットフォーム開発部）、`hr`（管理部）、`network`（ネットワーク開発部）、`kagoshima`（鹿児島開発センター）、`sales`（営業部）を指定できます。詳細プロフィール `details` は 8 個の文字列を持つ配列です。省略した場合は既存の内容が保持され、新規社員では空の配列で初期化されます。

日本語表示用に、任意項目 `nameJa`、`titleJa`、`bioJa`、`detailsJa`（DB 列は `name_ja`、`title_ja`、`bio_ja`、`details_ja`）を使用できます。ページを日本語表示に切り替えるとこれらが表示され（空の場合は中国語の氏名に代替）、日本語表示での編集もこれらの項目に保存されます。
