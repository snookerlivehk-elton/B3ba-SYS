# B3ba-SYS

内部团队用的 GPU / AI 服务器设备 **货源 + 客源 + 联络人（Party）** 登录协作平台骨架（Phase 0，已对齐 **2026-12-05 产品修订**）。

- **栈：** Next.js App Router · Prisma · PostgreSQL · Server Actions
- **Auth：** 完全独立会话；**不**与 deco_sys SSO 耦合；`SYS_ADMIN` + `USER` + per-user **`canEdit`**
- **可见性：** 默认**全员可看可编**（废止旧 R5「他人非 PII／公司名全遮罩」预设）
- **IA：** 货源／客源／**联络人**／待办／设定（匹配不在一级导航；Party = contacts only，废止供货商／中介人角色）
- **数据：** 独立 Postgres；附件 blob → **阿里云 OSS**，元数据在 Postgres
- **部署目标：** 阿里云（Alibaba Cloud）

产品权威：仓库外 Project docs `product-revision-2026-12-05.md` · `dev-plan.md` · `preferences.md`。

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
npx prisma migrate dev   # 或 npm run db:migrate
npm run db:seed
```

种子账号（密码均为 `demo-pass-change-me`）：

| Email | 角色 | canEdit |
|-------|------|---------|
| `admin@demo` | `SYS_ADMIN` | true |
| `user-a@demo` | `USER` | true |
| `user-b@demo` | `USER` | true |
| `user-c@demo` | `USER` | **false**（唯读演示） |

另种子：联络人「诚渊供应链」「星河贸易」（无角色）；币种 `CNY`／`HKD`／`USD`／`USDT`；贸易条款 LC／SBLC／TT／COD／预付／共管／本票／USDT；交易地点仅 国内／香港／海外。

### 4. 开发服务器

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) → `/login`。

### 5. 测试

```bash
npm test
```

覆盖 `permissions`（公开可看 + `canEdit`）与 `visibility`（无公司名遮罩；模版备注 log 为 before→after，非时间轴 NOTE）。

## 环境变量

见 `.env.example`。要点：

| 变量 | 用途 |
|------|------|
| `DATABASE_URL` | 独立 Postgres |
| `AUTH_SECRET` / `SESSION_COOKIE_NAME` | 独立会话签名 |
| `OSS_*` | 阿里云 OSS；未配置时本地 `uploads/` stub + `/api/files` |
| `OPENROUTER_*` / `AI_*` | OpenRouter；默认 DeepSeek `deepseek/deepseek-v4.1-flash`。SYS_ADMIN 可在设定页改 **文字／Vision** 两槽（`SystemConfig` DB 优先，env 后备）。文字：校对／SPEC／填表；Vision：图 OCR。Key 仅伺服器 env，不进 UI |

## 路由壳（Phase 0 · IA）

| 路由 | 说明 |
|------|------|
| `/` | 工作台 |
| `/supplies` · `/supplies/[id]` | 货源（状态：在售／热门／已售／封存） |
| `/customers` · `/customers/[id]` | 客源（状态：实客／一般／封存） |
| `/parties` · `/parties/[id]` | 联络人名单（contacts only；备注栏 + 更新日志） |
| `/todos` | 待办 |
| `/settings` | 系统设定（仅 `SYS_ADMIN`） |

**不起用一级导航：** `/matches`（MatchHit 表可留 schema 供后期）。`/admin` 重定向到 `/settings`。

Schema **不建** `SalesTeam`／`ContactRequest`／`DealIntent`。建货／客 **必须** `partyId`。`templateNote`（模版备注）≠ 时间轴 `NOTE`；Party／货／客共用 `TradingTimelineEntry` update log（含 `TEMPLATE_NOTE_CHANGE`）。

## 锁定产品规则（2026-12-05 摘要）

- 角色：`SYS_ADMIN` + `USER`；编辑看 **`canEdit`**
- 默认公开协作；无全遮罩预设
- Party 必选（供货商｜中介人）
- 不完整货源：徽章 + 提醒 **creator**；不降分、不硬过滤
- 币种默认 **CNY**；Admin 可新增
- Save Gate §5.2b（G1–G3）仍适用

## 阿里云部署说明

1. 独立 RDS PostgreSQL → `DATABASE_URL`。
2. OSS Bucket + `OSS_*`；生产替换 `src/lib/oss/stub.ts`。
3. ECS／SAE／容器：`npm run build && npm start`；注入密钥。
4. HTTPS + `NODE_ENV=production`（Cookie `secure`）。

货／客**建立**页 AI 辅助支持图片／PDF（页图）Vision OCR → 粘贴框 → 解析填入；上传仅临时识别、**不**存附件。详情页附件（ORIGINAL／SIGNED／SPEC／OTHER；可改显示名）与合约文字 OCR→AI 校对→用户确认、原文 vs 签回 diff，以及 SPEC／BOM OCR→AI 提取→确认（全文＋module／description／qty 表列；不回填模版）不变。无 OCR／OpenRouter key 时贴上／词表路径仍可用，不挡保存。批量同步阿里云不在本阶段。

## 许可

私有项目。
