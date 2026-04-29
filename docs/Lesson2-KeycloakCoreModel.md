# 第 2 课：Keycloak 是什么、它的核心模型

## 0. 先一句话回答："Keycloak 到底是什么？"

> **Keycloak 是 Red Hat 开源的、用 Java 写的、跑在 JVM 上的"身份提供商（IdP）服务器"。**

它内置实现了三个业界标准协议：
- **OpenID Connect (OIDC)** —— 我们要用的
- **OAuth 2.0** —— OIDC 的基础
- **SAML 2.0** —— 老牌企业级协议（我们用不到）

它**自带**：
- 一套**网页管理后台**（你登进去点鼠标就能配置一切）
- 一套**REST API**（脚本/代码可以调）
- 一个**数据库**（H2 内存版用于开发，生产用 PostgreSQL/MySQL）—— 用户、客户端、角色全存在这里
- 一套**前端登录页**（用户登录看到的那个页面，可定制主题）

你不用写一行认证代码，**所有认证逻辑都由 Keycloak 替你做完**。你的 .NET API 只负责"验 Token"，前端只负责"拿 Token"。

---

## 1. 核心模型：5 个对象

进入 Keycloak 管理后台后，你左侧导航栏会看到这 5 个核心概念：

```
┌─────────────────────────────────────────────────┐
│                    Realm                        │  ← 最大的"容器"
│  ┌───────────┐  ┌───────────┐  ┌───────────┐    │
│  │  Clients  │  │   Users   │  │   Roles   │    │
│  └───────────┘  └───────────┘  └───────────┘    │
│  ┌───────────┐                                  │
│  │  Groups   │   （还有别的：Identity Providers、 │
│  └───────────┘    Authentication Flows 等等）    │
└─────────────────────────────────────────────────┘
```

---

### 1.1 Realm — 整个 Keycloak 里**最重要**的概念

**类比：Realm 就是一个"独立王国"。**

Keycloak 里所有东西（用户、客户端、角色、设置、签名密钥……）**都属于某一个 Realm**。不同 Realm 之间**完全隔离**：

- Realm A 的用户 `rick` 和 Realm B 的用户 `rick` 是**两个完全无关的人**
- Realm A 的 Token **不能**用来调 Realm B 的 API
- 每个 Realm **有自己的一套签名密钥**（JWKS）
- 每个 Realm **有自己的登录页 URL**：`/realms/{realm-name}/...`

#### 一个特殊的 Realm：`master`

Keycloak 启动后**默认有一个 `master` Realm**，它是**用来管理 Keycloak 本身**的（管理员账号在这里）。

⚠️ **铁律：永远不要把业务用户放进 `master`**。每个项目应该有自己的 Realm。

#### 我们项目的 Realm 怎么设计？

- 创建 1 个 Realm，名字 `dotnet-keycloak-demo`（第 4 课执行）
- 业务用户、Web 前端 Client、.NET API Client 都放这里
- `master` 只用来登录管理后台

---

### 1.2 Client — "想跟 Keycloak 打交道的应用"

**Realm 里每一个想参与认证流程的程序，都要在 Keycloak 里注册成一个 Client。**

我们项目至少需要**两个** Client：

| Client | 干啥用 | 类型 |
|---|---|---|
| `web-spa` | 我们的 React 前端 | **Public** |
| `dotnet-api` | 我们的 .NET API（接收并验证 Token） | **Confidential** 或 **Bearer-only** |

#### Client 有两种"机密性"类型

| 类型 | Public Client | Confidential Client |
|---|---|---|
| 谁是这种 | 浏览器 SPA、移动 App | 后端服务、有服务器的 Web 应用 |
| 有没有 client_secret | ❌ 没有 | ✅ 有（要保密） |
| 为什么 | 浏览器代码是公开的，藏不住 secret | 服务器端代码私有，可以藏 secret |
| 安全机制依赖 | **PKCE** + 严格的 redirect_uri 校验 | **client_secret** |

我们的 React 前端 = Public，因为浏览器里藏不住密码。
.NET API 如果要走"M2M 调别的服务"= Confidential。

#### Client 的关键配置项

- **Client ID** —— 唯一标识，比如 `web-spa`
- **Client Secret** —— 仅 Confidential 有
- **Valid Redirect URIs** —— 登录后允许跳转回的 URL（防钓鱼）
- **Web Origins** —— 浏览器 CORS 白名单
- **Allowed Grant Types** —— 允许哪些 OAuth 流程（授权码、Client Credentials 等）
- **Service Account Enabled** —— 是否启用"服务账号"

---

### 1.3 User — Realm 里的"人"

最直观的概念：用户名、邮箱、密码、姓名等。

**Keycloak 内建支持：**
- 密码策略（复杂度、过期、不能重复）
- 邮箱验证、找回密码
- 双因素认证（OTP）
- 社交登录（Google/GitHub/Facebook 等，叫 **Identity Provider Federation**）
- 把用户从外部 LDAP / Active Directory 同步过来（**User Federation**）

🔥 **关键：你的 .NET API 永远不会有"用户表"**。所有用户数据都在 Keycloak 的数据库里。

---

### 1.4 Role — "这个用户能干啥"

Keycloak 的 Role 分**两个层级**：

```
┌─────────────────────────────────────────┐
│ Realm Roles（Realm 级）                 │
│   - admin                               │
│   - user                                │
│   - manager                             │
│   （所有 Client 都能看到、能用）         │
├─────────────────────────────────────────┤
│ Client Roles（Client 级）               │
│   dotnet-api:                           │
│     - api.read                          │
│     - api.write                         │
│   web-spa:                              │
│     - feature.beta-access               │
│   （只属于该 Client）                    │
└─────────────────────────────────────────┘
```

**该用哪种？**
- 跨多个应用通用的角色（如 `admin`/`user`）→ Realm Role
- 只属于某一个应用的细粒度权限（如 `api.write`）→ Client Role

**Composite Role（组合角色）：** 一个角色可以"包含"其他角色。比如 `manager` 自动包含 `user`。

#### 用户和角色怎么关联？

- 直接给某个 User 分配某些 Role
- 或者把 Role 分配给 Group，然后把 User 加进 Group（推荐）

📌 **角色信息会被 Keycloak 写进 Access Token 的 Claims 里**（`realm_access.roles`），你 .NET API 拿到 Token 解码就能看到。

---

### 1.5 Group — "把用户分组"

```
Group: 工程部
├── Subgroup: 后端组
│   ├── User: rick    ← 自动继承父组的所有 Role
│   └── User: alice
└── Subgroup: 前端组
    └── User: bob
```

**用途：**
- 给整组人批量分配角色（比"逐个用户分配"省事多了）
- 表达组织结构（部门、团队）
- 支持**子组继承**（子组继承父组的角色）

**典型用法：** 给 Group 分配 Role，把 User 加入 Group → User 自动获得 Role。

---

### 1.6 (进阶预告) Service Account — "Client 自己也是一个用户"

> **当一个 Confidential Client 启用了 Service Account，Keycloak 会自动给这个 Client 创建一个"虚拟用户"。这个 Client 可以用 client_credentials 流程拿 Token —— Token 里的"用户"就是这个 Service Account。**

**用途：** 后端 A 调后端 B（M2M 场景），没有真实用户参与时使用。

---

## 2. 把 5 个概念串起来：一个完整的关系图

```
                    ┌────────────────────────────┐
                    │  Realm: dotnet-keycloak-demo│
                    └────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
   ┌─────────┐            ┌──────────┐             ┌─────────┐
   │ Clients │            │  Users   │             │  Roles  │
   ├─────────┤            ├──────────┤             ├─────────┤
   │web-spa  │            │ rick     │  ───┐       │ admin   │
   │(public) │            │ alice    │     │ has   │ user    │
   ├─────────┤            │ bob      │     ├──────►│ manager │
   │dotnet-  │            └──────────┘     │       └─────────┘
   │api      │                  ▲          │
   │(conf.)  │                  │ in       │
   └─────────┘                  │          │
                          ┌──────────┐    │
                          │  Groups  │ has │
                          │ 工程部   ├─────┘
                          │  ├后端组│
                          │  └前端组│
                          └──────────┘

     登录时：用户在 web-spa 输密码
       ↓
     Keycloak 查 Users 表 → 验证密码 → 收集这个用户的 Role
       ↓
     签发 Token，把 Role 装在 Claims 里，Audience 设为 dotnet-api
       ↓
     前端拿到 Token → 调 dotnet-api
       ↓
     dotnet-api 验签 + 检查 Audience + 读 Role → 决定让不让进
```

---

## 3. 我们项目第 4 课的具体执行清单

```
✅ 在 Keycloak 创建：
   Realm:    dotnet-keycloak-demo
   ├── Clients:
   │     ├── web-spa         (Public,  Redirect: http://localhost:5173/*)
   │     └── dotnet-api      (Bearer-only 或 Confidential)
   ├── Roles (Realm-level):
   │     ├── admin
   │     └── user
   └── Users (测试用):
         ├── rick   (角色: admin)
         └── alice  (角色: user)
```

---

## 本课产生的术语

- **Realm** — Keycloak 里完全隔离的"租户"/"王国"
- **`master` Realm** — 管理 Keycloak 自身的 Realm，**不要放业务用户**
- **Client（Keycloak 对象）** — 在 Realm 里注册的"想跟 Keycloak 打交道的应用"
- **Client ID** — Client 的唯一标识
- **Public Client** — 没有 secret 的 Client（浏览器 SPA、移动 App），靠 PKCE 和严格 redirect_uri 保证安全
- **Confidential Client** — 有 `client_secret` 的 Client（后端服务）
- **Bearer-only Client** — 只接收并验证 Token、自己不参与登录流程的 Client（典型的 Resource Server）
- **Valid Redirect URIs** — Client 配置项，登录后允许跳转回的 URL 白名单
- **Web Origins** — Client 配置项，浏览器 CORS 白名单
- **Allowed Grant Types** — Client 允许的 OAuth 流程
- **Realm Role** — Realm 范围内通用的角色（如 `admin`、`user`）
- **Client Role** — 仅属于某个 Client 的细粒度角色（如 `dotnet-api:api.write`）
- **Composite Role（组合角色）** — 包含其他 Role 的 Role
- **Group** — 用户的集合，可分配角色让所有成员批量获得；可嵌套形成层级
- **Service Account** — Confidential Client 启用后自动生成的"虚拟用户"，专用于 client_credentials（M2M）流程
- **User Federation** — 从外部 LDAP / Active Directory 同步/认证用户的机制
- **Identity Provider Federation** — 接入外部身份源（Google / GitHub / 企业 SSO 等）的机制
- **`realm_access.roles`** — Token Payload 里装 Realm Role 的 Claim 路径
- **`resource_access.<client>.roles`** — Token Payload 里装 Client Role 的 Claim 路径

---

## 下一课

➡️ [Lesson3-DockerDeployment.md](Lesson3-DockerDeployment.md)：用 Docker Compose 把 Keycloak 跑起来（含 PostgreSQL 数据持久化）。
