# 第 4 课：在 Keycloak 创建业务 Realm + Clients + Users

> **状态：** Phase A、B、C 已完成（手工配置在管理后台）；Phase D（用 curl 拿 Token 验证）待做。

## 0. 这一课要做什么

第 4 课**全程在浏览器里点鼠标**，不写代码（除了最后一步改前端配置文件）。我们要在 Keycloak 里搭出和我们项目对应的认证体系：

```
Realm: dotnet-keycloak-demo            ← Phase A 第一步
├── Realm Roles                         ← Phase A 第二步
│   ├── admin
│   └── user
├── Clients                             ← Phase B
│   ├── web-spa     (Public, 给前端用)
│   └── dotnet-api  (仅作为 Token 的 audience)
└── Users                               ← Phase C
    ├── rick   (角色: admin)
    └── alice  (角色: user)
```

最后用 curl 拿一个真实 Token，**亲眼看到 JWT 长什么样**（Phase D，待做）。

---

## 阶段 A：创建 Realm 和 Realm Roles

### 步骤 A1：登入管理后台

打开浏览器：[http://localhost:8080](http://localhost:8080)

应该看到 Keycloak 的欢迎页面，点 **"Administration Console"**，用：
- 用户名 `admin`
- 密码 `admin`

登入后默认进的是 **`master` Realm**（左上角能看到）。

> 🔍 **找一下：** 左上角有一个 Realm 下拉菜单。**这就是创建/切换 Realm 的入口**。

### 步骤 A2：创建业务 Realm

1. **点左上角 Realm 下拉菜单** → 选 **"Create realm"**
2. **Realm name** 填：`dotnet-keycloak-demo`
3. **Enabled** 保持开（默认就是开的）
4. 点右下角 **Create**

✅ **预期效果：** 自动切到新 Realm，左上角显示 `dotnet-keycloak-demo`。

> ⚠️ **务必确认左上角是 `dotnet-keycloak-demo` 而不是 `master`**。如果在 `master` 里建了 Client/User，就违反了"业务别放 master"的铁律，要重来。

### 步骤 A3：创建 Realm Roles `admin` 和 `user`

1. 左侧导航 → **Realm roles**
2. 右上角 **Create role**
3. **Role name** 填 `admin`，**Description** 可填 `System administrator`（可选）
4. 点 **Save**
5. **回到 Realm roles 列表**
6. 重复 2-4，建第二个 role：`user`，描述 `Regular user`

✅ **预期效果：** Realm roles 列表里能看到 `admin` 和 `user` 两个角色（外加 Keycloak 自带的 `default-roles-dotnet-keycloak-demo`、`offline_access`、`uma_authorization` —— 这些是内置的，**别动**）。

---

## 阶段 B：创建两个 Clients

### 这一阶段要做的事

```
Clients
├── web-spa    ← 给我们的 React 前端用，Public Client
└── dotnet-api ← 给 .NET API 用，仅作为 audience 标识
```

### 步骤 B1：创建 `web-spa`（Public Client，前端用）

左侧导航 → **Clients** → 右上角 **Create client**。

会进入一个**三步向导**：

#### 第 1 步「General Settings」

| 字段 | 填什么 | 为什么 |
|---|---|---|
| **Client type** | `OpenID Connect` | 我们用 OIDC（不是 SAML） |
| **Client ID** | `web-spa` | 前端 [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) 里要填这个 |
| **Name** | `Web SPA Frontend`（可选） | 显示在管理后台用 |
| **Description** | 可空 | |
| **Always display in UI** | 关闭（默认） | 与本课无关 |

点 **Next**。

#### 第 2 步「Capability Config」

这一步**决定了 Client 性质和它能用哪些 OAuth 流程**。

| 字段 | 设置 | 为什么 |
|---|---|---|
| **Client authentication** | ⬜ **OFF** | 关掉 = **Public Client**（浏览器 SPA 藏不住 secret） |
| **Authorization** | ⬜ OFF | Authorization Services 是 Keycloak 的高阶授权功能，我们用不到 |

下面 "**Authentication flow**" 是一组复选框：

| 复选框 | 设置 | 含义 |
|---|---|---|
| **Standard flow** | ✅ **ON** | Authorization Code Flow —— 第 1 课讲的标准 12 步流程 |
| **Direct access grants** | ✅ **ON** | Resource Owner Password Grant —— 仅为了**第 5、7 课用 curl/Postman 测试**用 ⚠️ 生产关掉 |
| **Implicit flow** | ⬜ OFF | 老旧不安全的流程 |
| **Service accounts roles** | ⬜ OFF | M2M 用，Public Client 用不上 |
| **OAuth 2.0 Device Authorization Grant** | ⬜ OFF | TV/IoT 设备登录用 |
| **OIDC CIBA Grant** | ⬜ OFF | 银行业用的回调认证 |

点 **Next**。

#### 第 3 步「Login Settings」

这里配置**前端 URL 白名单** —— 防钓鱼的关键。

| 字段 | 填什么 | 为什么 |
|---|---|---|
| **Root URL** | `http://localhost:5173` | 前端默认 Vite 端口 |
| **Home URL** | `http://localhost:5173` | 同上 |
| **Valid redirect URIs** | `http://localhost:5173/*` | **登录成功后允许跳回的 URL**（带 `*` 通配 callback 路径） |
| **Valid post logout redirect URIs** | `http://localhost:5173` | 登出后跳哪 |
| **Web origins** | `http://localhost:5173` | **CORS 白名单**，让浏览器 `fetch()` Keycloak 时不被拦 |

> 💡 **小技巧：** 想偷懒可以把 Web origins 填一个 `+`，意思是"自动用 Valid redirect URIs 的 origins"。但显式填更清楚。

点 **Save**。

✅ **预期效果：** 创建成功，自动跳到 `web-spa` 详情页。看到顶部多了一组 Tab：Settings / Keys / Credentials / Roles / Client scopes / Authorization / Sessions / Advanced。

### 步骤 B2：创建 `dotnet-api`（仅作为 audience 标识）

回到左侧 **Clients**，再点 **Create client**。

#### 第 1 步「General Settings」

| 字段 | 填什么 |
|---|---|
| **Client type** | `OpenID Connect` |
| **Client ID** | `dotnet-api` |
| **Name** | `.NET API`（可选） |

点 **Next**。

#### 第 2 步「Capability Config」

**这个 Client 不参与任何登录流程**，所以**全关**：

| 字段 | 设置 |
|---|---|
| **Client authentication** | ⬜ OFF |
| **Authorization** | ⬜ OFF |
| **Standard flow** | ⬜ **OFF** |
| **Direct access grants** | ⬜ **OFF** |
| **Implicit flow** | ⬜ OFF |
| **Service accounts roles** | ⬜ OFF |
| 其余 | 全 OFF |

点 **Next**。

#### 第 3 步「Login Settings」

**全部留空**（这个 Client 不需要重定向 URL，因为它不发起登录）。

点 **Save**。

> 🤔 **为什么这样设计？这个 Client 到底有什么用？**
>
> 这是一个**"占位/识别"用的 Client**：
> - 它不发起登录，所以所有流程开关都关
> - 它的存在是为了**给我们的 .NET API 一个唯一标识**（`dotnet-api`）
> - 第 5 课配置 .NET 时，会决定 Token 的 `aud` 是用 `web-spa` 还是 `dotnet-api`
> - 以后给 API 加 Client Roles（如 `api.read`、`api.write`）也挂在这个 Client 下
>
> 现在它什么都不做，**就是个名字**。这是 Keycloak 里"Resource Server 注册"的常见做法。

### 步骤 B3：验证两个 Client 都建好了

回到左侧 **Clients** 列表，应该看到（外加 Keycloak 内置的 `account`、`account-console`、`admin-cli`、`broker`、`realm-management` 等系统 Client，**别动它们**）：

| Client ID | Type | Enabled |
|---|---|---|
| **web-spa** | OpenID Connect | ✅ |
| **dotnet-api** | OpenID Connect | ✅ |

---

## 阶段 C：创建用户 + 设密码 + 分配角色

```
Users
├── rick   ← 角色: admin   ← 测试"管理员能做什么"
└── alice  ← 角色: user    ← 测试"普通用户能做什么"
```

每个用户 **3 个动作**：建用户 → 设密码 → 分角色。

### 步骤 C1：创建用户 `rick`

左侧导航 → **Users** → 右上角 **Add user**。

| 字段 | 填什么 | 为什么 |
|---|---|---|
| **Username** | `rick` | 必填，用户的唯一标识 |
| **Email** | `rick@example.com`（任何假邮箱都行） | 可选，但 Token 里会带，建议填 |
| **Email verified** | ✅ **ON** | **重要**：关掉的话 Keycloak 会要求发邮件验证，本地没邮件服务器会卡住 |
| **First name** | `Rick`（可选） | |
| **Last name** | `Huang`（可选） | |
| **User enabled** | ✅ ON（默认） | 关掉等于"账号被禁用" |
| **Required user actions** | **留空** | **重要**：选了 "Update Password" 之类的话，下次登录会强制改密 |

点 **Create**。

✅ 创建后页面会自动跳到 rick 的详情页，顶部出现一组 Tab：**Details / Credentials / Role mapping / Groups / Consents / Identity provider links / Sessions**。

### 步骤 C2：给 `rick` 设密码

在 rick 的详情页，**点 Credentials Tab**（页面顶部）→ **Set password**（按钮）。

弹窗里：

| 字段 | 填什么 |
|---|---|
| **Password** | `Test1234!`（**仅本地开发用**） |
| **Password confirmation** | `Test1234!` |
| **Temporary** | ⬜ **OFF**（**重要**：开着的话下次登录强制改密） |

点 **Save** → 弹一个二次确认 → **Save password**。

✅ 看到 Credentials 列表里多一行 `Type: password`。

### 步骤 C3：给 `rick` 分配 `admin` 角色

还在 rick 的详情页，**点 Role mapping Tab** → **Assign role**（按钮）。

弹出"Assign role"对话框：

1. 顶部有个**筛选下拉**（`Filter by realm roles` / `Filter by clients`），**确保选的是 `Filter by realm roles`**
2. 列表里能看到我们建的 `admin` 和 `user`，外加几个内置的（`default-roles-...`、`offline_access`、`uma_authorization`）
3. **勾选 `admin`** 这一行
4. 右下角点 **Assign**

✅ 关掉对话框后，rick 的 Role mapping 页面应该多一行：
```
Name: admin    Inherited: false    Description: System administrator
```

### 步骤 C4：用同样流程建 `alice`

回到左侧 **Users** → **Add user**：

| 字段 | 填什么 |
|---|---|
| Username | `alice` |
| Email | `alice@example.com` |
| Email verified | ✅ ON |
| First name | `Alice`（可选） |
| Last name | `Wang`（可选） |
| Required user actions | 留空 |

**Create** → **Credentials Tab → Set password** → `Test1234!` / Temporary OFF → Save。

**Role mapping Tab → Assign role** → 选 `Filter by realm roles` → 勾 **`user`**（注意是 user 不是 admin） → Assign。

### 步骤 C5：验证

回到左侧 **Users**，应该能看到：

| Username | Email | Enabled |
|---|---|---|
| rick | rick@example.com | ✅ |
| alice | alice@example.com | ✅ |

**双击 rick** → Role mapping 应该有 `admin`。
**双击 alice** → Role mapping 应该有 `user`。

---

## 阶段 D：~~用 curl 拿真实 Token~~ → **改为：前端跑通登录**

> 🔀 **2026-04-28 路径变更：** 原 Phase D 是"用 curl + ROPC 拿 Token 验证 Realm 配置"，因当时还没有真前端。但前端骨架（[FrontendSetup.md](FrontendSetup.md)）已经搭好后，**用真前端跑一次完整登录是更好的"配置体检"**：
>
> - 同样能验证 Realm 配置正确（Redirect URI / Web Origins / Scope 等）
> - 还能亲眼看到 ID Token Claims 渲染在页面上 —— 把第 1 课的抽象瞬间具象化
> - 是后续课程的自然起点
>
> **决策详情见 [Strategy-PathChange.md](Strategy-PathChange.md)。**
>
> **新 Phase D 任务清单：**
> 1. 替换 [../Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) 里的 `REPLACE_WITH_REALM_NAME` → `dotnet-keycloak-demo`
> 2. 替换同文件里的 `REPLACE_WITH_CLIENT_ID` → `web-spa`
> 3. `cd Web && npm run dev`
> 4. 浏览器开 `http://localhost:5173`，点 "Sign in with Keycloak"
> 5. Keycloak 登录页输 `rick / Test1234!`
> 6. 跳回前端，预期：`profile.preferred_username === "rick"`，`access_token` 非空，`realm_access.roles` 包含 `admin`
>
> 完整执行过程会归档到 `Lesson4-FrontendLogin.md`（执行后创建）。
>
> ---
>
> **如果以后仍想用 curl 验证 Token：** 留作参考的命令（但学习路径已不需要）：
>
> ```bash
> curl -X POST http://localhost:8080/realms/dotnet-keycloak-demo/protocol/openid-connect/token \
>   -H "Content-Type: application/x-www-form-urlencoded" \
>   -d "grant_type=password" \
>   -d "client_id=web-spa" \
>   -d "username=rick" \
>   -d "password=Test1234!"
> ```

---

## 本课产生的术语

- **Create Client 向导（KC 26 三步）** — General Settings / Capability Config / Login Settings
- **Capability Config** — Client 向导第 2 步；决定 Client 性质和允许的 OAuth 流程
- **Standard Flow（开关）** — Authorization Code Flow 的 UI 名字
- **Direct Access Grants（开关）** — Resource Owner Password Grant 的 UI 名字；**生产关，仅测试期开**
- **Implicit Flow（开关）** — 老旧不安全流程，永远关
- **Service Accounts Roles（开关）** — Client Credentials Flow 的开关；M2M 才开
- **Login Settings（向导第 3 步）** — Root URL / Home URL / Valid Redirect URIs / Valid Post Logout Redirect URIs / Web Origins
- **Valid Redirect URIs 通配符** — 末尾 `*` 可通配子路径；**只通配路径，不通配 origin**
- **Web Origins** — 浏览器调 Keycloak 的 CORS 白名单；填 `+` 等同于"自动等于 Valid Redirect URIs 的 origins"
- **Passive Client（"占位"用 Client）** — 所有 flows 关闭、不参与登录的 Client；KC 26 用它替代旧版 Bearer-only
- **Email verified（用户字段）** — 关闭则 Keycloak 视为"未验证邮箱"，会触发验证流程；**本地开发必须为 ON**
- **Temporary password（设密码时）** — 开启则首次登录强制改密；测试期**关闭**
- **Required User Actions** — 用户登录时强制完成的动作（更新密码、配置 OTP、验证邮箱等）；测试期**留空**
- **Role Mapping（vs Realm Role）** — Realm Role 是"角色定义"，Role Mapping 是"用户/Group 与角色的绑定关系"
- **`Filter by realm roles` / `Filter by clients`（Assign role 对话框）** — 切换显示 Realm 级角色还是某个 Client 级角色
- **内置 Realm Roles** — 新 Realm 自带 `default-roles-<realm>`、`offline_access`、`uma_authorization`（不要动）
- **内置 Clients** — 每个 Realm 自带 `account`、`account-console`、`admin-cli`、`broker`、`realm-management`、`security-admin-console`（不要动）

---

## 下一步

完成 Phase D（curl 拿 Token）后进入第 5 课：.NET 集成 `Microsoft.AspNetCore.Authentication.JwtBearer`，保护第一个 API endpoint。
