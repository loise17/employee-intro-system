**简体中文** | [日本語](./README.md)

# 员工介绍

一个基于原生 HTML、CSS、JavaScript、Node.js 和 SQLite 的员工介绍页面。员工资料和每位员工的技术专长保存在本地 SQLite 数据库中。

## 环境要求

- Node.js 22.13 或更高版本（使用 Node.js 内置的 `node:sqlite`）
- 无需安装 npm 第三方依赖

## 启动

在终端进入项目根目录（包含 `package.json` 的目录）后运行：

```bash
npm start
```

`npm start` 实际执行的是 `node backend/server.js`。在 `backend/`、`frontend/` 等子目录中运行也可以，因为 npm 会向上查找 `package.json`；但不能在 `package.json` 所在目录的上级目录运行。

也可以不经过 npm 直接启动。所有路径都以 `server.js` 所在位置为基准解析，与当前目录无关：

```bash
node backend/server.js
```

默认服务地址为 <http://127.0.0.1:3000>。页面文件是 `frontend/index.html`，可通过 `/` 或 <http://127.0.0.1:3000/index.html> 访问。

修改端口：

```bash
# macOS / Linux / Git Bash
PORT=3001 npm start
```

```powershell
# Windows PowerShell
$env:PORT = 3001; npm start
```

```bat
:: Windows 命令提示符
set PORT=3001 && npm start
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

后端在同一个进程中同时提供 API 和前端页面，因此只需 `npm start` 即可启动。

## 功能

- 从 SQLite 数据库读取员工列表，并按开发组和部门展示。
- 新增员工，编辑员工姓名、职位、部门、简介和个人详细资料。
- 在每位员工的详细资料中管理该员工自己的技术专长。
- 页面修改通过本地后端 API 保存，刷新页面后仍会保留。

## 数据库

数据库文件位于 `backend/data/employees.sqlite`。首次启动时服务会自动创建数据表；如果数据库中没有员工记录，会插入三条示例员工资料。已有数据库不会重复初始化。

建议在停止服务后备份数据库文件。不要删除 `employees.sqlite`，除非确实希望重置员工数据；删除后再次启动会重新建立数据库并写入示例员工。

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
  "department": "开发1组",
  "group": "dev1",
  "englishRole": "ENGINEERING",
  "bio": "负责产品开发与维护。"
}
```

专长请求示例：

```json
{
  "skills": ["TypeScript", "Node.js", "SQLite"]
}
```

员工分组 `group` 可使用 `dev1`、`dev2`、`hr` 或 `sd3`。详细资料 `details` 是包含 8 个字符串的数组；省略时会保留现有内容，新增员工则初始化为空数组。

日语版内容使用可选字段 `nameJa`、`titleJa`、`bioJa` 和 `detailsJa`（对应数据库列 `name_ja`、`title_ja`、`bio_ja`、`details_ja`）。页面切换为日语时显示这些字段（为空则回退到中文姓名），并且日语模式下的编辑会保存到这些字段。
