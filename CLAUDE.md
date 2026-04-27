# Dotnet-Keycloak-Project — 学习与开发档案

> 这个文件由 Claude 持续维护，记录项目的学习进度、关键概念、技术决策和后续待办。每次有新进展时会被更新。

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

### 集成状态
- **Keycloak 集成**：❌ 尚未开始（前后端都只有占位符 / `Hello World`）
- **Docker 文件**：❌ 尚未创建（第 3 课会做 `docker-compose.yml`）
- **前后端联通**：❌ 尚未开始（用户说"以后再告诉我如何与后端联系"）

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
| **第 2 课** | Keycloak 核心模型：Realm / Client / User / Role / Group | ⏭️ 下一课 |
| **第 3 课** | 用 Docker 在本机部署 Keycloak（含数据持久化） | 🔜 待进行 |
| **第 4 课** | 在 Keycloak 管理后台创建 Realm 和 Client | 🔜 待进行 |
| **第 5 课** | .NET 集成：JWT Bearer 验证 Keycloak Token，保护第一个 endpoint | 🔜 待进行 |
| **第 6 课** | 基于角色的授权（`[Authorize(Roles=...)]`） | 🔜 待进行 |
| **第 7 课** | 端到端测试（Postman / curl 拿 Token 调 API） | 🔜 待进行 |
| **第 8 课** | 进阶：Policy、Resource-based 授权、Refresh Token、生产注意事项 | 🔜 待进行 |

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
- **Client** — 来访问资源的应用（前端、Postman、其他服务）
- **JWT (JSON Web Token)** — Token 的标准格式，三段结构 `Header.Payload.Signature`
- **Claims** — JWT Payload 里的字段（用户名、角色、过期时间等）
- **Access Token** — 调 API 用的"房卡"，短命
- **ID Token** — 告诉客户端"用户是谁"的"身份证"
- **Refresh Token** — Access Token 过期后用来换新的，长命
- **Issuer (`iss`)** — Token 由谁签发
- **Audience (`aud`)** — Token 给谁用
- **Signature** — Keycloak 私钥签名，API 用公钥验证，保证 Token 不被伪造/篡改

---

## 7. 待办与未决问题（TODO）

- [ ] 第 2 课：讲 Keycloak 的核心对象模型
- [ ] 第 3 课：编写 `docker-compose.yml`，跑起 Keycloak（含 PostgreSQL 持久化方案待定）
- [ ] 决定开发期 Keycloak 端口（默认 `8080`，要不要避开冲突？）
- [ ] 决定 Realm 名字（不要用 `master`，那是管理 realm）
- [ ] 决定 .NET API 的端口和 HTTPS 策略
- [ ] 第 4 课完成后，把 [Web/src/auth/authConfig.ts](Web/src/auth/authConfig.ts) 里的 `REPLACE_WITH_REALM_NAME` / `REPLACE_WITH_CLIENT_ID` 替换为真实值
- [ ] 在 Keycloak 的 Client 配置里把 `http://localhost:5173/callback` 加到 Valid Redirect URIs（前端默认端口）
- [ ] 后端 CORS 策略需要允许 `http://localhost:5173`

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
