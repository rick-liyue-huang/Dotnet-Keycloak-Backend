# Dotnet-Keycloak-Project — 学习与开发档案

> 这个文件由 Claude 持续维护，记录项目的学习进度、关键概念、技术决策和后续待办。每次有新进展时会被更新。
>
> **📚 完整章节笔记在 [docs/](docs/) 目录** —— 那里有按课时拆分的详细教学内容，本文件是项目状态总览，两者互补。

## 📖 章节笔记速查

| 文件 | 主题 |
|---|---|
| [docs/README.md](docs/README.md) | 章节总入口，阅读顺序 |
| [docs/Introduction.md](docs/Introduction.md) | 项目代码起点 + 第 0 课（认证 vs 授权、为什么要 Keycloak） |
| [docs/Lesson1-OAuth2-OIDC-JWT.md](docs/Lesson1-OAuth2-OIDC-JWT.md) | 第 1 课：OAuth 2.0 / OIDC / JWT，含详解版 12 步登录流程 |
| [docs/Lesson2-KeycloakCoreModel.md](docs/Lesson2-KeycloakCoreModel.md) | 第 2 课：Keycloak 核心模型（Realm / Client / User / Role / Group） |
| [docs/Lesson3-DockerDeployment.md](docs/Lesson3-DockerDeployment.md) | 第 3 课：用 Docker Compose 部署 Keycloak + Postgres |
| [docs/Lesson4-AdminConsole.md](docs/Lesson4-AdminConsole.md) | 第 4 课：管理后台手工建 Realm / Clients / Users（Phase A/B/C） |
| [docs/Strategy-PathChange.md](docs/Strategy-PathChange.md) | 🆕 学习路径变更（2026-04-28）：从原线性课程改为"前端先 → 后端后 → 联通 → 加授权" |
| [docs/Lesson5-Web.md](docs/Lesson5-Web.md) | 🆕 第 5 课（Web）：前端 OIDC + Keycloak 集成 — Phase A 替换占位符跑通登录 / B 解读 Token / C 路由保护 / D 登出 / E 自动刷新 / F 常见问题 |
| [docs/FrontendSetup.md](docs/FrontendSetup.md) | React + TS + Vite + OIDC 前端骨架搭建 |
| [docs/Asides.md](docs/Asides.md) | 重要旁支问答（纯后端项目澄清 / JWKS 与 Token / Compose 项目名） |
| [docs/Glossary.md](docs/Glossary.md) | 全部术语合集（按课时组织） |

---

## 1. 项目目的

这是一个**学习项目**，目标是从零开始，把 [Keycloak](https://www.keycloak.org/) 集成到一个 .NET 后端 API，实现：

- 用户认证（Authentication）—— 谁在调用 API
- 用户授权（Authorization）—— 这个用户能不能做这件事
- 基于角色 / 权限的访问控制
- Token 的颁发、验证、刷新

最终产物：一个使用 Keycloak 作为身份提供商（IdP）保护的 .NET Web API。

---

## 2. 当前项目状态

### 后端 — [API/](API/)
- **框架**：.NET 10 Web SDK（minimal API 风格）
- **解决方案**：[Dotnet-Keycloak-Project.slnx](Dotnet-Keycloak-Project.slnx) → 含一个 [API/API.csproj](API/API.csproj)
- **入口**：[API/Program.cs](API/Program.cs) —— 只有一个 `GET /` 返回 `"Hello World!"`
- **配置**：[API/appsettings.json](API/appsettings.json) / [API/appsettings.Development.json](API/appsettings.Development.json) —— 默认日志配置，尚未涉及任何认证配置

### 前端 — [Web/](Web/)
- **框架**：React 19 + TypeScript（由 Vite 8 脚手架生成）
- **OIDC 库**：[`oidc-client-ts`](https://github.com/authts/oidc-client-ts) + [`react-oidc-context`](https://github.com/authts/react-oidc-context)（业界标准组合）
- **OIDC 配置文件**：[Web/src/auth/authConfig.ts](Web/src/auth/authConfig.ts) —— 含 `REPLACE_WITH_REALM_NAME` / `REPLACE_WITH_CLIENT_ID` 占位符，**第 4 课需替换**
- **入口**：[Web/src/main.tsx](Web/src/main.tsx) —— 用 `<AuthProvider>` 包裹了 `<App />`
- **示例页面**：[Web/src/App.tsx](Web/src/App.tsx) —— 演示 `useAuth()`：未登录显示登录按钮，登录后显示用户名/Claims/Access Token 片段/登出按钮
- **启动**：`cd Web && npm run dev`（默认 `http://localhost:5173`）

### 基础设施 — [docker-compose.yml](docker-compose.yml)

**两个容器：**
- **Keycloak 容器**：`quay.io/keycloak/keycloak:26.0`，命令 `start-dev`，端口 `8080`（管理后台 + OIDC 端点都在这）；管理接口（健康检查/metrics）端口 `9000`（仅容器内）
- **Postgres 容器**：`postgres:16-alpine`，作为 Keycloak 的存储后端；服务名 `postgres`，端口 `5432`（仅容器内网，不对外暴露）

**关键 Compose 概念：**
- **services** — 每个 service 就是一个容器；同一 compose 文件里的 services **可以用服务名互访**（这就是为什么 Keycloak 配置里写的是 `jdbc:postgresql://postgres:5432/...`，那个 `postgres` 是服务名当主机名用）
- **volumes** — `postgres_data` 是 named volume，挂到容器内 `/var/lib/postgresql/data`；**容器删了 volume 还在，数据不丢**
- **networks** — 自定义 bridge 网络 `keycloak-net`，让两容器隔离地互访
- **ports** — `"8080:8080"` 左外右内（容器内 8080 映射到本机 8080）；想换本机端口只改左边
- **healthcheck + depends_on(condition)** — Keycloak 等 Postgres `healthy` 才启动，避免连接 race

**关键设置：**
- **启动模式**：`start-dev` —— **仅开发用**，关闭 HTTPS 强制、放宽 hostname 检查；生产必须用 `start` + 完整 hostname/HTTPS 配置
- **Bootstrap admin**：`admin` / `admin`（master realm 的超管账户，**只在数据库为空时**生效）；改密、加管理员要登入后台操作
- **Postgres 凭据**：DB `keycloak` / 用户 `keycloak` / 密码 `keycloak_dev_pwd`（仅本地开发，硬编码 OK）

**OIDC 端点（已经验证可访问）：**
- 管理后台：`http://localhost:8080`
- master Realm OIDC discovery：`http://localhost:8080/realms/master/.well-known/openid-configuration`
- 第 4 课创建业务 Realm 后，把 `master` 换成新 Realm 名即可

### 常用命令速查

```bash
# 启动 / 停止（数据保留）
docker compose up -d                       # 启动并放后台
docker compose down                        # 停掉并删容器（volume 不删 → 数据保留）

# 查看状态
docker compose ps                          # 看两个容器状态
docker compose logs -f keycloak            # 跟踪 Keycloak 日志（Ctrl+C 退出）
docker compose logs -f postgres            # 跟踪 Postgres 日志

# 重启（应用配置改动）
docker compose restart keycloak            # 改了 compose 文件后 restart 单个服务
docker compose up -d --force-recreate keycloak   # 强制重建容器

# 进容器排查
docker exec -it keycloak bash              # 进 Keycloak 容器
docker exec -it kc-postgres psql -U keycloak -d keycloak   # 进 Postgres 数据库

# 完全清空（⚠️ 删 volume，所有 Realm/Client/User 全没）
docker compose down -v

# 验证 Keycloak 起来了
curl -s http://localhost:8080/realms/master/.well-known/openid-configuration | head -c 200
```

### Keycloak 业务 Realm 配置（已通过管理后台创建，第 4 课阶段 A/B/C 完成）

**Realm**: `dotnet-keycloak-demo`（**所有业务对象都在这里，不要在 `master` Realm 操作**）

**Realm Roles**:
- `admin` — System administrator
- `user` — Regular user
- （另有 Keycloak 内置：`default-roles-dotnet-keycloak-demo`、`offline_access`、`uma_authorization`，**不要动**）

**Clients（仅业务相关，Keycloak 内置的 `account`/`admin-cli`/`broker`/`realm-management` 等不动）**:

| Client ID | Client authentication | Auth flows 启用 | 用途 |
|---|---|---|---|
| `web-spa` | OFF（Public） | Standard flow ✅、Direct access grants ✅、其他 OFF | React 前端登录用 |
| `dotnet-api` | OFF | 全 OFF | 仅作为"被保护资源"的标识 / 未来挂 Client Roles 用，不发起任何 OAuth 流程 |

**`web-spa` 的 Login Settings**:
- Root URL：`http://localhost:5173`
- Home URL：`http://localhost:5173`
- Valid Redirect URIs：`http://localhost:5173/*`
- Valid Post Logout Redirect URIs：`http://localhost:5173`
- Web Origins：`http://localhost:5173`（CORS 白名单）

⚠️ **`web-spa` 的 Direct Access Grants 是临时为测试开启**（第 5、7 课用 curl/Postman 拿 Token），生产部署前必须关掉。

**Users（仅本地开发，密码全是 `Test1234!`，dev-only）**:

| Username | Email | Password | Realm Role | 备注 |
|---|---|---|---|---|
| `rick` | `rick@example.com` | `Test1234!` | `admin` | 测试"管理员能做什么" |
| `alice` | `alice@example.com` | `Test1234!` | `user` | 测试"普通用户能做什么" |

**用户创建时的关键开关**（避免后续测试卡住）:
- `Email verified` = **ON**（否则 Keycloak 会触发邮件验证流程，本地无邮件服务器）
- 设密码时 `Temporary` = **OFF**（否则首次登录强制改密）
- `Required user actions` = **留空**

### 集成状态
- **Keycloak 集成**：✅ Realm/Clients/Users 均已建好；剩 Phase D 用 curl 验证拿 Token；剩前端 [Web/src/auth/authConfig.ts](Web/src/auth/authConfig.ts) 占位符替换
- **前后端联通**：❌ 尚未开始（第 5 课开始）

---

## 3. 关键技术决策

| 决策 | 选择 | 原因 |
|---|---|---|
| Keycloak 部署方式 | **Docker（本地）** | 用户希望通过 docker 部署，便于隔离、易于销毁重建 |
| 认证协议 | **OpenID Connect (OIDC)** | 同时覆盖认证 + 授权，是 Keycloak 推荐的现代协议 |
| Token 格式 | **JWT** | Keycloak 默认，无状态、可被 .NET 本地验证 |
| .NET 验证库 | 计划用 `Microsoft.AspNetCore.Authentication.JwtBearer` | 官方库，支持 OIDC discovery，主流选择 |
| 前端框架 | **React 19 + TypeScript（Vite）** | 用户指定；Vite 是当前 React 项目主流脚手架 |
| 前端 OIDC 库 | **`react-oidc-context` + `oidc-client-ts`** | 用户指定；`react-oidc-context` 是上层 React Hook 封装，`oidc-client-ts` 是底层协议实现 |
| 前端目录 | **`Web/`** | 与 `API/` 保持 PascalCase 一致 |
| Keycloak 镜像版本 | **固定到 `quay.io/keycloak/keycloak:26.0`** | 学习项目要可重现；不用 `latest` 避免版本漂移 |
| Keycloak 数据库 | **PostgreSQL 16-alpine（独立容器）** | 比 H2 更接近生产；学一次 docker-compose 多容器协作；持久化更可靠 |
| Keycloak 启动模式 | **`start-dev`** | 开发期免 HTTPS、放宽 hostname；⚠️ 生产必换 `start` |
| Keycloak 端口 | **`8080`** | 标准默认；如本机被占可改 compose `ports` 左侧 |
| Bootstrap admin 凭据 | **`admin` / `admin`** | 仅本地开发；属 `master` Realm；只在 DB 为空时生效 |
| Postgres 持久化 | **named volume `postgres_data`** | 由 Docker 管理路径，不污染本机文件系统，重建容器数据保留 |
| 容器编排文件位置 | 项目根 [docker-compose.yml](docker-compose.yml) | 协调全项目基础设施，不属于 API 或 Web |
| Realm 名 | `dotnet-keycloak-demo` | 业务 Realm，与 `master` 隔离 |
| `web-spa` 类型 | **Public Client** | React 跑在浏览器，藏不住 client_secret |
| `web-spa` 启用 Direct Access Grants | **临时 ON**（开发期） | 让第 5/7 课用 curl/Postman 直接以 username+password 拿 Token；**生产前关闭** |
| `dotnet-api` 类型 | OIDC，全部 flows 关闭（"passive" Client） | KC 26 已无 bearer-only 类型；用空 flows 代替；它只作为标识 / 未来 Client Roles 容器 |
| 测试用户密码 | 全部 `Test1234!` | 仅本地开发；不要写入代码仓 |
| 用户创建：Email verified | 默认 ON | 跳过邮件验证流程（本地无 SMTP） |
| 用户创建：Temporary password | OFF | 跳过首次登录强制改密 |
| 学习路径策略 | **前端先 → 后端后 → 联通 → 加授权** | 现有前端可视化反馈快；Realm 配置体检最有效；变量隔离便于调试。详 [docs/Strategy-PathChange.md](docs/Strategy-PathChange.md) |

---

## 4. 教学约定（给 Claude 自己看的）

- 用户是 **.NET 开发者**，但对 **Keycloak / OAuth 2.0 / OIDC / JWT 完全零基础**
- 交流语言：**中文**
- 教学风格：
  1. **先讲概念和原理**（为什么这样做）
  2. **再写代码或操作**（怎么做）
  3. **最后让用户亲手验证**（确认理解）
- 每个新术语第一次出现必须解释，**不假设任何前置知识**
- 鼓励用户提问"为什么"

---

## 5. 课程路线图与进度

| 阶段 | 主题 | 状态 |
|---|---|---|
| **第 0 课** | 认证 vs 授权、为什么需要 Keycloak | ✅ 已完成 |
| **第 1 课** | OAuth 2.0 与 OpenID Connect 核心概念、JWT 结构 | ✅ 已完成 |
| **第 2 课** | Keycloak 核心模型：Realm / Client / User / Role / Group | ✅ 已完成 |
| **第 3 课** | 用 Docker 在本机部署 Keycloak（含数据持久化） | ✅ 已完成 |
| **第 4 课** | 在 Keycloak 管理后台创建 Realm / Roles / Clients / Users（Phase A/B/C） | ✅ 已完成 |
| **第 5 课（Web）** | **前端 OIDC + Keycloak 集成** —— 替换占位符跑通登录、解读 Token、路由保护、登出、自动刷新 | ⏭️ 进行中 |
| **第 6 课（Backend）** | **后端 JWT Bearer 验证** —— `Microsoft.AspNetCore.Authentication.JwtBearer` 接入，保护第一个 endpoint，Postman 测 | 🔜 待进行 |
| **第 7 课** | **前后端联通** —— 后端加 CORS，前端用 access_token 调后端，端到端跑通 | 🔜 待进行 |
| **第 8 课** | **基于角色的授权** —— `[Authorize(Roles="admin")]`，rick/alice 走不同分支 | 🔜 待进行 |
| **第 9 课** | **刷新与登出** —— Refresh Token 自动续；登出干净回到匿名（其实大部分会在第 5 课提前涉及） | 🔜 待进行 |
| **第 10 课** | **生产化** —— 关 Direct Access Grants、HTTPS、Audience Mapper、`start` 替代 `start-dev`、密钥轮换 | 🔜 待进行 |

> 📌 **2026-04-28 路线变更（再次细化）：** 因学习者要求专注前端深入，把原"Lesson 4 收尾（前端跑通）"扩展为完整的 **第 5 课（Web）** 独立课程，覆盖前端 OIDC 集成全部主题（登录/Token/路由/登出/刷新）。原 Lesson 5（后端 JWT）顺延为第 6 课，其余依次后推一位。决策详情见 [docs/Strategy-PathChange.md](docs/Strategy-PathChange.md)，前端课详细计划见 [docs/Lesson5-Web.md](docs/Lesson5-Web.md)。

---

## 6. 已学术语表（Glossary）

> 按学习顺序累加。每次新课结束我会补充新术语。

### 第 0 课
- **Identity Provider (IdP)** — 身份提供商，专门负责用户认证的独立服务（Keycloak 在系统里的角色）
- **认证 (Authentication)** — "你是谁？"
- **授权 (Authorization)** — "你能做什么？"

### 第 1 课
- **OAuth 2.0** — 授权协议（"房卡系统"的数字版）
- **OpenID Connect (OIDC)** — 在 OAuth 2.0 之上加了认证（"身份证"）
- **Resource Owner** — 资源所有者 = 终端用户
- **Resource Server** — 资源服务器 = 你的 .NET API
- **Authorization Server** — 授权服务器 = Keycloak
- **Client（OAuth 角色）** — 来访问资源的应用（前端、Postman、其他服务）；**注意**：在 Keycloak 里 Client 还是一个具体对象，见第 2 课
- **JWT (JSON Web Token)** — Token 的标准格式，三段结构 `Header.Payload.Signature`
- **Claims** — JWT Payload 里的字段（用户名、角色、过期时间等）
- **Access Token** — 调 API 用的"房卡"，短命
- **ID Token** — 告诉客户端"用户是谁"的"身份证"
- **Refresh Token** — Access Token 过期后用来换新的，长命；只在客户端 ↔ Keycloak 之间流转，**API 永远碰不到**
- **Issuer (`iss`)** — Token 由谁签发
- **Audience (`aud`)** — Token 给谁用
- **Signature** — Keycloak 私钥签名，API 用公钥验证，保证 Token 不被伪造/篡改

### 第 1 课（详解版补充）
- **Authorization Code Flow** — OIDC 最标准、最安全的登录流程；前端先拿 `code`，再用 `code` 换 Token
- **Authorization Code** — 一次性、短命（几十秒）的"取货单"，前端用它换 Token；解决"Token 不能走 URL"的问题
- **Front-channel** — 通过浏览器跳转传数据（URL 参数）；只用来传 Code，**绝不传 Token**
- **Back-channel** — 程序之间直接 HTTP 调用（请求体里）；Token 只走这条通道
- **PKCE (Proof Key for Code Exchange)** — Public Client 必备的安全机制：前端生成 `code_verifier` 随机串，发哈希值 `code_challenge` 给 Keycloak，换 Token 时再交出原值，证明"是同一个前端"
- **`code_verifier` / `code_challenge`** — PKCE 的两端：原值 / 它的 SHA-256 哈希
- **`state` 参数** — 前端生成的随机串，回调时核对，防 CSRF 攻击
- **JWKS (JSON Web Key Set)** — Keycloak 公开的"公钥列表"，端点是 `/realms/{r}/protocol/openid-connect/certs`
- **`kid` (Key ID)** — JWT Header 字段，告诉验证方"我用哪把密钥签的"，验证方据此在 JWKS 里查公钥
- **Key Rotation（密钥轮换）** — Keycloak 定期换签名密钥；轮换期间新旧密钥并存，所以 JWKS 常返回多把公钥
- **OIDC Discovery** — `/realms/{r}/.well-known/openid-configuration` 自描述端点，列出所有 OIDC 端点；`Microsoft.AspNetCore.Authentication.JwtBearer` 用它自动发现 JWKS 等
- **Resource Owner Password Credentials Grant** — 用户名密码直接换 Token 的"作弊"流程，**仅开发期测试用**，已被现代 OAuth 规范弃用

### 第 2 课
- **Realm** — Keycloak 里完全隔离的"租户"/"王国"，所有对象（用户、Client、角色、签名密钥）都属于某个 Realm；不同 Realm 之间数据完全隔离
- **`master` Realm** — 管理 Keycloak 自身的 Realm，**不要放业务用户**
- **Client（Keycloak 对象）** — 在 Realm 里注册的"想跟 Keycloak 打交道的应用"，每个前端/后端/移动端都要有自己的 Client 记录
- **Client ID** — Client 的唯一标识，比如 `web-spa`、`dotnet-api`
- **Public Client** — 没有 secret 的 Client（浏览器 SPA、移动 App），靠 PKCE 和严格 redirect_uri 保证安全
- **Confidential Client** — 有 `client_secret` 的 Client（后端服务），靠 secret 证明身份
- **Bearer-only Client** — 只接收并验证 Token、自己不参与登录流程的 Client（典型的 Resource Server，如纯 API）
- **Valid Redirect URIs** — Client 配置项，登录后允许跳转回的 URL 白名单（防钓鱼）
- **Web Origins** — Client 配置项，浏览器 CORS 白名单
- **Allowed Grant Types** — Client 允许的 OAuth 流程（authorization_code / client_credentials / refresh_token 等）
- **Realm Role** — Realm 范围内通用的角色（如 `admin`、`user`），所有 Client 都能引用
- **Client Role** — 仅属于某个 Client 的细粒度角色（如 `dotnet-api:api.write`）
- **Composite Role（组合角色）** — 包含其他 Role 的 Role，便于"自动继承"（如 `manager` 自动包含 `user`）
- **Group** — 用户的集合，可分配角色让所有成员批量获得；可嵌套形成层级（子组继承父组角色）
- **Service Account** — Confidential Client 启用后自动生成的"虚拟用户"，专用于 client_credentials（M2M）流程
- **User Federation** — 从外部 LDAP / Active Directory 同步/认证用户的机制
- **Identity Provider Federation** — 接入外部身份源（Google / GitHub / 企业 SSO 等）的机制
- **`realm_access.roles`** — Token Payload 里装 Realm Role 的 Claim 路径
- **`resource_access.<client>.roles`** — Token Payload 里装 Client Role 的 Claim 路径

### 第 3 课
- **Docker Compose** — 用一个 YAML 文件描述多容器应用的工具；`docker compose up/down` 一键启停整套环境
- **Service（Compose 概念）** — Compose 文件里每个 service = 一个容器；同 Compose 内的 services 默认在同网络，**可用服务名互访**
- **Named volume** — Docker 自己管路径的持久化卷（如 `postgres_data`）；与 bind mount（指定本机路径）相对；推荐用 named，迁移更方便
- **Bridge network（自定义）** — Compose 的自定义桥接网络，让容器间用服务名当主机名互通，比默认网络更可控
- **Healthcheck** — Compose service 健康探针；配合 `depends_on: condition: service_healthy` 可让依赖方等到上游 ready 才启动
- **`start-dev` vs `start`** — Keycloak 两种启动模式；前者开发用（关 HTTPS 强制、放宽 hostname），后者生产用（强制 HTTPS + 完整 hostname 配置）
- **Bootstrap Admin** — Keycloak 26 用 `KC_BOOTSTRAP_ADMIN_USERNAME` / `KC_BOOTSTRAP_ADMIN_PASSWORD` 环境变量首次创建超管；DB 已有 admin 时这两变量被忽略
- **`KC_*` 环境变量** — Keycloak 26 配置统一前缀；常用：`KC_DB`、`KC_DB_URL`、`KC_DB_USERNAME`、`KC_DB_PASSWORD`、`KC_HOSTNAME`、`KC_HEALTH_ENABLED`
- **OIDC Discovery 端点** — `/realms/{realm}/.well-known/openid-configuration` 自描述 JSON；`Microsoft.AspNetCore.Authentication.JwtBearer` 通过它自动发现 JWKS、issuer、token endpoint 等
- **Keycloak 管理接口（端口 9000）** — Keycloak 26 把健康检查和 metrics 拆到独立端口；本项目仅容器内可访问
- **Compose 项目名（Project / Stack）** — Compose 把一组互相关联的资源（容器、网络、卷）绑在一起的标识；默认取**所在目录名**（小写 + 替换非法字符），所以本项目自动叫 `dotnet-keycloak-project`；网络/卷会以此为前缀（如 `dotnet-keycloak-project_postgres_data`），Docker Desktop UI 也按它分组显示
- **指定项目名的三种方式** — ① compose 文件顶部 `name:` 字段；② `docker compose -p <name>` 启动；③ 环境变量 `COMPOSE_PROJECT_NAME`

### 第 4 课
- **Create Client 向导（KC 26 三步）** — ① General Settings（type / Client ID / Name）② Capability Config（authentication 开关 + 6 个 flow 开关）③ Login Settings（Root URL / Redirect URIs / Web Origins）
- **Capability Config** — Client 向导第 2 步；决定 Client 性质（Public / Confidential）以及允许的 OAuth 流程
- **Standard Flow（开关）** — Authorization Code Flow 的 UI 名字；浏览器 SPA 必开
- **Direct Access Grants（开关）** — Resource Owner Password Grant 的 UI 名字；**生产关，仅测试期开**
- **Implicit Flow（开关）** — 老旧不安全流程，永远关
- **Service Accounts Roles（开关）** — Client Credentials Flow 的开关；M2M 才开（必须是 Confidential Client）
- **Login Settings（向导第 3 步）** — Root URL / Home URL / Valid Redirect URIs / Valid Post Logout Redirect URIs / Web Origins
- **Valid Redirect URIs 通配符** — 末尾 `*` 可通配子路径（如 `http://localhost:5173/*`）；为防开放重定向，**只通配路径，不通配 origin**
- **Web Origins** — 浏览器调 Keycloak 的 CORS 白名单；填 `+` 等同于"自动等于 Valid Redirect URIs 的 origins"
- **Passive Client（"占位"用 Client）** — 所有 flows 关闭、不参与登录的 Client；KC 26 用它替代旧版 Bearer-only；常用作 Resource Server 的标识 / 挂 Client Roles 的容器
- **Email verified（用户字段）** — 关闭则 Keycloak 视为"未验证邮箱"，会触发验证流程；**本地开发必须为 ON**（无 SMTP）
- **Temporary password（设密码时）** — 开启则首次登录强制改密；测试期**关闭**
- **Required User Actions** — 用户登录时强制完成的动作（更新密码、配置 OTP、验证邮箱等）；测试期**留空**
- **Role Mapping（vs Realm Role）** — Realm Role 是"角色定义"，Role Mapping 是"用户/Group 与角色的绑定关系"；分配 ≠ 创建
- **`Filter by realm roles` / `Filter by clients`（Assign role 对话框）** — 切换显示 Realm 级角色还是某个 Client 级角色；分配 Realm Role 时记得切到 `Filter by realm roles`
- **内置 Realm Roles**（不要动）— 新 Realm 自带 `default-roles-<realm>`、`offline_access`、`uma_authorization`
- **内置 Clients**（不要动）— 每个 Realm 自带 `account`、`account-console`、`admin-cli`、`broker`、`realm-management`、`security-admin-console`，分别用于账户管理 / 后台 / 联邦等

---

## 7. 待办与未决问题（TODO）

**第 5 课（Web）—— 前端 OIDC + Keycloak 集成（进行中）：**
- [ ] **Phase A**：替换 [Web/src/auth/authConfig.ts](Web/src/auth/authConfig.ts) 占位符 → 跑通登录 → 看到 Claims
- [ ] **Phase B**：解读 access_token / id_token，对照第 1 课 12 步流程，DevTools Network 看实际请求
- [ ] **Phase C**：加 react-router-dom，实现路由保护（`<RequireAuth>` / `<RequireRole>`）
- [ ] **Phase D**：登出流程（`signoutRedirect()`、`post_logout_redirect_uri`）
- [ ] **Phase E**：Token 自动刷新（缩短 TTL 测试 silent renew）
- [ ] **Phase F**：常见问题排查 cheat-sheet

**第 6 课（后端 JWT Bearer 验证）：**
- [ ] .NET API 加 `Microsoft.AspNetCore.Authentication.JwtBearer` 包
- [ ] 配置 `Authority` 指向 `http://localhost:8080/realms/dotnet-keycloak-demo`
- [ ] 决定 audience 校验策略：用 `web-spa` 直接校验，还是给 `web-spa` 加 audience mapper 把 `dotnet-api` 加进 `aud`
- [ ] 加保护 endpoint `/api/whoami` 返回当前用户的 claims
- [ ] 用 Postman + Direct Access Grants 拿 token 测；预期：带 token 200，不带 token 401
- [ ] 决定 .NET API 端口和 HTTPS 策略

**第 7 课（前后端联通）：**
- [ ] 后端加 CORS 策略允许 `http://localhost:5173`
- [ ] 前端用 `auth.user.access_token` 调 `/api/whoami`
- [ ] 在前端页面显示后端返回的 whoami 数据

**第 8 课（角色授权）：**
- [ ] 后端加 `/api/admin-only`，加 `[Authorize(Roles="admin")]`
- [ ] 前端 rick 调成功，alice 收 403
- [ ] 解决 .NET 默认从哪个 claim 读 roles 的问题（Keycloak 的 `realm_access.roles` 不是 .NET 默认）

**第 9 课（刷新 / 登出整合，如果第 5 课 D/E 没全覆盖）：**
- [ ] 端到端 Refresh Token 续签
- [ ] 单点登出 (SSO Logout) 的考虑

**第 10 课（生产化，上线前清单）：**
- [ ] 关闭 `web-spa` 的 Direct Access Grants 开关
- [ ] Keycloak 切换 `start` 替代 `start-dev`，配 HTTPS、hostname
- [ ] 必要时给 `web-spa` 加 Audience Mapper 让 token `aud` 包含 `dotnet-api`

---

## 8. 重要约束 / 注意事项

- ⚠️ **不要把敏感信息塞进 JWT Payload** —— JWT 是"可见但不可改"的，Base64 解码就能看到内容
- ⚠️ **生产环境的 Keycloak 必须走 HTTPS** —— 我们本地开发可以用 HTTP，但要清楚这是开发期妥协
- ⚠️ **Keycloak `master` realm 是管理用的，不要把业务用户放进去**

---

## 9. 进度日志

- **2026-04-27** — 项目启动，完成第 0 课（概念引入）和第 1 课（OAuth2/OIDC/JWT 基础）。创建本文件作为学习档案。
- **2026-04-27** — 第 1 课加做了详解版（Authorization Code Flow 12 步、Front/Back-channel、PKCE、JWKS）。
- **2026-04-27** — 创建前端项目 [Web/](Web/)：Vite + React 19 + TS，安装 `react-oidc-context` 与 `oidc-client-ts`，搭好 `AuthProvider` 骨架（占位符待第 4 课替换）。`tsc -b` 通过。
- **2026-04-28** — 补讲了 JWKS 与 Token 关系（澄清"3 个 Token ≠ 3 把公钥"，引入 `kid`、Key Rotation）。完成第 2 课：Keycloak 核心模型 Realm / Client / Public vs Confidential / User / Role / Group / Service Account。术语表大幅扩充。下一课：用 Docker 跑起 Keycloak。
- **2026-04-28** — 完成第 3 课：编写 [docker-compose.yml](docker-compose.yml)（Keycloak 26.0 + Postgres 16-alpine + named volume + 自定义 bridge network），`docker compose up -d` 起容器，Keycloak 7.6s 启动成功，`http://localhost:8080/realms/master/.well-known/openid-configuration` 返回正常 OIDC 配置。Bootstrap admin: `admin`/`admin`（master realm）。下一课：登入管理后台，创建业务 Realm + Clients + Roles + Users。
- **2026-04-28** — 第 4 课 Phase A/B/C 完成（在管理后台手工配置）：建 Realm `dotnet-keycloak-demo`；建 Realm Roles `admin`/`user`；建 Clients `web-spa`（Public + Standard flow + Direct Access Grants）和 `dotnet-api`（passive，全 flows OFF）；建 Users `rick`（admin）/`alice`（user），密码统一 `Test1234!`。Phase D（curl 拿 Token 验证）和前端配置替换待做。
- **2026-04-28** — **学习路径变更**：原 Lesson 4 Phase D（curl 测 Token）废弃，因前端骨架已搭好，改用"前端先打通登录 → 后端做验证 → 前后端联通 → 加授权"的渐进路径。原 Lesson 5-8 重新规划为 5-9（5 后端 JWTBearer / 6 联通 / 7 授权 / 8 刷新登出 / 9 生产化）。决策详情归档为 [docs/Strategy-PathChange.md](docs/Strategy-PathChange.md)。下一课：第 4 课收尾 —— 前端跑通登录。
- **2026-04-28** — **课程编号再细化**：用户要求专注前端深入，把"Lesson 4 收尾（前端跑通）"独立扩展为完整的 **第 5 课（Web）**，覆盖前端 OIDC 集成全部主题（替换占位符 / Token 解读 / 路由保护 / 登出 / 自动刷新 / 故障排查）。原 Lesson 5-9 全部顺延为 6-10。新建 [docs/Lesson5-Web.md](docs/Lesson5-Web.md)。开始执行 Phase A。
