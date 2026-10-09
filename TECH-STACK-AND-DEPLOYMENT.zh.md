# 技术栈与 AWS 部署展望

[日本語版](./TECH-STACK-AND-DEPLOYMENT.md) | 中文

## 1. 当前技术栈

| 层 | 技术 | 说明 |
|---|---|---|
| 前端 | 原生 HTML / CSS / JavaScript | 位于 `frontend/`，无构建步骤，纯静态文件；中日文切换由 `js/locale.js` 和 `js/employees.js` 的 `uiText` 实现 |
| 后端 | Node.js（>= 22.13）原生 `http` 模块 | 位于 `backend/server.js`，无框架、无第三方依赖；同时提供静态文件和 REST API |
| 数据库 | SQLite（`node:sqlite`） | 文件 `backend/data/employees.sqlite`；`node:sqlite` 为实验性 API，启动时会出现 ExperimentalWarning |
| API | `/api/v1/employees`（GET / POST）、`/api/v1/employees/:id`（PUT）、`/api/v1/employees/:id/skills`（GET / PUT） | 日文字段 `nameJa` / `titleJa` / `bioJa` / `detailsJa` |
| 启动 | `npm start` | 监听 `127.0.0.1`，端口取自环境变量 `PORT`（默认 3000） |

## 2. 使用场景

- 仅限公司 IP 访问。
- 访问量极低，偶尔查看、偶尔编辑。
- 数据量很小（员工数十人以内）。

因此重点是低成本、免运维，而非高性能或高可用。

## 3. 部署方案比较

| 方案 | SQLite 可用性 | 评价 |
|---|---|---|
| EC2 单机 + EBS | 可用 | 改动最小；需自行维护服务器并定期备份到 S3 |
| ECS Fargate / App Runner / Beanstalk 多实例 | 不适合 | 本地磁盘是临时的，重启或重新部署会丢数据；多实例数据不一致 |
| EFS 挂载 SQLite | 不推荐 | NFS 文件锁不可靠，有写入损坏风险 |
| RDS / Aurora Serverless | 需改为对应驱动 | 可行，但固定成本高，规模过大 |
| **Lambda + DynamoDB（推荐）** | 不使用 SQLite | 按量计费，空闲几乎零成本，与低访问量场景最匹配 |

## 4. 推荐架构：无服务器

```mermaid
flowchart LR
  U[公司网络] --> CF[CloudFront + IP 限制]
  CF --> S3[S3 静态前端]
  CF --> API[API Gateway / Lambda Function URL]
  API --> L[Lambda Node.js]
  L --> D[(DynamoDB)]
```

- **前端**：把 `frontend/` 放到 S3，通过 CloudFront 分发。
- **IP 限制**：用 WAF 的 IP 集合；若想进一步省钱，可用 API Gateway 资源策略。
- **后端**：把 `backend/server.js` 的路由拆成 Lambda handler。
- **数据库**：DynamoDB。员工以 `pk = EMP005` 存储，技能存为列表；数据量小，读取全部员工用 Scan 即可，不需要二级索引。
- **写入接口保护**：除 IP 限制外，可再加共享令牌。

## 5. 需要修改的地方

1. **抽出数据访问层**：新建 `repository` 模块，接口为 `list / get / create / update / getSkills / saveSkills`。本地继续用 SQLite，部署时换成 DynamoDB 实现。
2. **Lambda 入口**：新增 handler，复用现有的校验和路由逻辑（或使用 `serverless-http`）。
3. **监听地址**：本地保持 `127.0.0.1`，容器或服务器部署时通过环境变量改为 `0.0.0.0`。
4. **替换实验性 API**：若继续使用 SQLite，建议换成 `better-sqlite3`。
5. **数据库文件不入库**：把 `backend/data/*.sqlite*` 加入 `.gitignore`，用种子脚本初始化数据。
6. **初始数据迁移**：编写脚本，把现有 SQLite 中的员工数据导入 DynamoDB。
7. **基础设施即代码**：用 AWS SAM 或 CDK 统一管理 S3、CloudFront、WAF、Lambda、DynamoDB。
8. **前端 API 地址**：通过 CloudFront 同域转发 `/api/*`，前端代码无需改动，也不需要处理 CORS。

## 6. 成本估算（每月几十次访问）

| 项目 | 费用 |
|---|---|
| Lambda / DynamoDB / S3 / CloudFront | 基本在免费额度内 |
| WAF | 固定费用约 5–10 美元 |
| 使用 API Gateway 资源策略代替 WAF | 接近 0 |

## 7. 推荐路线

1. 抽出数据访问层，SQLite 继续用于本地开发。
2. 添加 DynamoDB 实现和 Lambda handler。
3. 用 SAM 部署，并配置 IP 限制。
4. 若将来需要关系型查询或大量数据，再迁移到 RDS。

## 8. 补充方案：先上线再优化

如果想尽快上线且不改代码：使用 EC2（t4g.nano 等）+ EBS，用安全组限制公司 IP，并通过定时任务把 SQLite 文件备份到 S3。缺点是需要自行维护服务器。