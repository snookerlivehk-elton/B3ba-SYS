# B3ba-SYS

内部团队用的 GPU / AI 服务器设备 **货源 + 客源** 管理与撮合平台骨架（Phase 0）。

- **栈：** Next.js App Router · Prisma · PostgreSQL · Server Actions
- **Auth：** 完全独立会话；**不**与 deco_sys 或其它项目 SSO / 运行时耦合
- **数据：** 独立 Postgres；附件 blob → **阿里云 OSS**，元数据在 Postgres
- **部署目标：** 阿里云（Alibaba Cloud）

## 本地运行

### 1. 依赖

- Node.js 20+
- Docker + Docker Compose（本地 Postgres）

### 2. 启动数据库

```bash
cp .env.example .env
# 按需修改 AUTH_SECRET 等
npm install
npm run db:up
```

`docker-compose.yml` 默认：

| 项 | 值 |
|----|----|
| Host | `localhost:5432` |
| User / Password | `b3ba` / `b3ba` |
| Database | `b3ba_sys` |
| `DATABASE_URL` | `postgresql://b3ba:b3ba@localhost:5432/b3ba_sys?schema=public` |

### 3. 迁移与种子

```bash
npx prisma migrate dev --name init   # 首次开发
# 或已有迁移：npm run db:migrate
npm run db:seed
```

种子账号（密码均为 `demo-pass-change-me`）：

| Email | 角色 |
|-------|------|
| `admin@demo` | `SYS_ADMIN` |
| `user-a@demo` | `USER` |
| `user-b@demo` | `USER` |
| `user-c@demo` | `USER` |

币种字典：`CNY`（默认）、`HKD`、`USD`、`USDT`。交易条件：`LC` / `TT` / `CASH` / `PREPAID` / `OA` / `MIXED`。

### 4. 开发服务器

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) → `/login`。

### 5. 测试

```bash
npm test
```

覆盖 `permissions` + `visibility`（他人无 PII、公司名完全遮罩、仓位隔离）。

## 环境变量

见 `.env.example`。要点：

| 变量 | 用途 |
|------|------|
| `DATABASE_URL` | 独立 Postgres |
| `AUTH_SECRET` / `SESSION_COOKIE_NAME` | 独立会话签名 |
| `OSS_*` | 阿里云 OSS（Phase 0 有 stub；元数据表已就绪） |
| `OPENROUTER_*` / `AI_*` | OpenRouter 与各功能模型开关（无 key 时 AI 降级） |

密钥只留在服务端，永不进前端。

## 路由壳（Phase 0）

| 路由 | 说明 |
|------|------|
| `/` | 工作台 |
| `/supplies` · `/supplies/[id]` · `/supplies/[id]/slots/[slotId]` | 货源 / 仓位 |
| `/customers` · `/customers/[id]` | 客源 |
| `/matches` | 匹配 |
| `/admin` | 系统管理（仅 `SYS_ADMIN`） |

**不起用：** `/contacts`、`/team`。Schema **不建** `SalesTeam` / `ContactRequest` / `DealIntent`。

## 锁定产品规则（摘要）

- 角色仅 `SYS_ADMIN` + `USER`
- 他人主档仅非 PII；公司 / 供应商名 **完全遮罩**（Owner / Admin 可见全文）
- 不完整货源：徽章 + 提醒发起人补齐；**不**额外降分、**不**硬过滤
- 币种默认 **CNY**；可选 HKD / USD / USDT 等；Admin 可新增

## 阿里云部署说明

1. 准备独立 RDS PostgreSQL（或自建），写入 `DATABASE_URL`。
2. 创建 OSS Bucket，配置 `OSS_REGION` / `OSS_BUCKET` / AccessKey；生产替换 `src/lib/oss/stub.ts` 为真实 SDK 实现。
3. 在 ECS / SAE / 容器服务等运行 `npm run build && npm start`（或容器镜像）；注入全部密钥环境变量。
4. 配置 HTTPS 与会话 Cookie `secure`（`NODE_ENV=production` 时自动开启）。
5. OpenRouter 与 OSS 可按环境分阶段开启；无 key 时 CRUD / 匹配壳仍可运行。

Phase 0 **不做** 完整 CRUD 打磨、匹配引擎、合约 AI、真实 OSS 上传接线、生产发布流水线。

## 许可

私有项目。
