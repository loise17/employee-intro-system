**简体中文** | [日本語](./README.md)

# 员工介绍

一个基于原生 HTML、CSS、JavaScript、Node.js 和 PostgreSQL 的员工介绍页面。员工资料和每位员工的技术专长保存在 PostgreSQL 数据库中。

## 环境要求

- Node.js 22.13 或更高版本
- PostgreSQL 数据库
- npm 依赖：`pg`

## 启动

在终端进入项目根目录（包含 `package.json` 的目录）后运行：

```bash
npm install
```

设置 PostgreSQL 连接字符串 `DATABASE_URL`，再启动服务：

```bash
# macOS / Linux / Git Bash
export DATABASE_URL='postgresql://用户名:密码@localhost:5432/数据库名'
npm run dev
```

Windows PowerShell 可运行 `$env:DATABASE_URL = 'postgresql://用户名:密码@localhost:5432/数据库名'`，然后运行 `npm run dev`。该命令会先执行 `pkill -9 node` 结束当前机器上的所有 Node.js 进程，再启动服务；运行前请确认没有其他 Node.js 项目正在运行。服务启动时会在 PostgreSQL 中创建数据表；若表为空，会写入三条示例员工资料。

默认服务地址为 <http://127.0.0.1:3000>。页面文件是 `frontend/index.html`，可通过 `/` 或 <http://127.0.0.1:3000/index.html> 访问。

从原 SQLite 数据库迁移现有员工数据时，先停止服务并配置好 `DATABASE_URL`，再运行一次：

```bash
npm run migrate:sqlite
```

迁移会保留 PostgreSQL 中已有的同 ID 记录。成功确认数据后，再使用 `npm run dev` 启动应用。

修改端口：

```bash
# macOS / Linux / Git Bash
PORT=3001 npm run dev
```

```powershell
# Windows PowerShell
$env:PORT = 3001; npm run dev
```

```bat
:: Windows 命令提示符
set PORT=3001 && npm run dev
```

## 目录结构

```text
├─ backend/
│  ├─ server.js            # API、SQLite 以及前端静态文件服务
│  └─ data/employees.sqlite
├─ frontend/
│  ├─ index.html           # 仅保留页面结构
│  ├─ css/styles.css       # 样式
│  ├─ js/                  # 脚本（员工管理、语言切换、搜索等）
│  └─ images/              # 员工照片
└─ package.json
```

后端在同一个进程中同时提供 API 和前端页面，因此运行 `npm run dev` 即可启动。

## 功能

- 从 SQLite 数据库读取员工列表，并按开发组和部门展示。
- 新增员工，编辑员工姓名、职位、部门、简介和个人详细资料。
- 在每位员工的详细资料中管理该员工自己的技术专长。
- 页面修改通过本地后端 API 保存，刷新页面后仍会保留。

## 数据库

数据库连接通过环境变量 `DATABASE_URL` 配置。员工资料和专长保存在 PostgreSQL 的 `employees` 表中。请使用 PostgreSQL 自身的备份方式备份数据库。

## API

所有 API 返回 JSON，员工 ID 格式为 `EMP001`。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/v1/employees` | 获取所有员工 |
| `POST` | `/api/v1/employees` | 新增员工 |
| `PUT` | `/api/v1/employees/:id` | 更新员工资料 |
| `GET` | `/api/v1/employees/:id/skills` | 获取员工专长 |
| `POST` 或 `PUT` | `/api/v1/employees/:id/skills` | 替换员工的专长列表 |

新增员工请求示例：

```json
{
  "name": "李明",
  "title": "工程师",
  "department": "开发本部",
  "group": "dev1",
  "englishRole": "ENGINEERING",
  "bio": "负责产品开发与维护。"
}
```

专长请求示例：

```json
{
  "skills": ["TypeScript", "Node.js", "PostgreSQL"]
}
```

员工分组 `group` 可使用 `board`（取締役会）、`dev1`（开发本部）、`dev2`（プラットフォーム開発部）、`hr`（管理部）、`network`（ネットワーク開発部）、`kagoshima`（鹿児島開発センター）或 `sales`（営業部）。详细资料 `details` 是包含 8 个字符串的数组；省略时会保留现有内容，新增员工则初始化为空数组。

日语版内容使用可选字段 `nameJa`、`titleJa`、`bioJa` 和 `detailsJa`（对应数据库列 `name_ja`、`title_ja`、`bio_ja`、`details_ja`）。页面切换为日语时显示这些字段（为空则回退到中文姓名），并且日语模式下的编辑会保存到这些字段。
