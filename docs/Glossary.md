# 术语表 — 按课时组织

> 这是从对话中沉淀下来的全部术语合集。每条术语标注了首次出现的课时，方便回到对应章节深入了解。

---

## 第 0 课：基本概念

- **Identity Provider (IdP)** — 身份提供商，专门负责用户认证的独立服务（Keycloak 在系统里的角色）
- **认证 (Authentication)** — "你是谁？"
- **授权 (Authorization)** — "你能做什么？"

📖 详见：[Introduction.md](Introduction.md)

---

## 第 1 课：OAuth 2.0 / OIDC / JWT 基础

### OAuth / OIDC 协议
- **OAuth 2.0** — 授权协议（"房卡系统"的数字版）
- **OpenID Connect (OIDC)** — 在 OAuth 2.0 之上加了认证（"身份证"）
- **Resource Owner** — 资源所有者 = 终端用户
- **Resource Server** — 资源服务器 = 你的 .NET API
- **Authorization Server** — 授权服务器 = Keycloak
- **Client（OAuth 角色）** — 来访问资源的应用（前端、Postman、其他服务）

### Token 和 JWT
- **JWT (JSON Web Token)** — Token 的标准格式，三段结构 `Header.Payload.Signature`
- **Claims** — JWT Payload 里的字段（用户名、角色、过期时间等）
- **Access Token** — 调 API 用的"房卡"，短命
- **ID Token** — 告诉客户端"用户是谁"的"身份证"
- **Refresh Token** — Access Token 过期后用来换新的，长命；只在客户端 ↔ Keycloak 之间流转，**API 永远碰不到**
- **Issuer (`iss`)** — Token 由谁签发
- **Audience (`aud`)** — Token 给谁用
- **Signature** — Keycloak 私钥签名，API 用公钥验证，保证 Token 不被伪造/篡改

### Authorization Code Flow 详解
- **Authorization Code Flow** — OIDC 最标准、最安全的登录流程；前端先拿 `code`，再用 `code` 换 Token
- **Authorization Code** — 一次性、短命（几十秒）的"取货单"，前端用它换 Token；解决"Token 不能走 URL"的问题
- **Front-channel** — 通过浏览器跳转传数据（URL 参数）；只用来传 Code，**绝不传 Token**
- **Back-channel** — 程序之间直接 HTTP 调用（请求体里）；Token 只走这条通道
- **PKCE (Proof Key for Code Exchange)** — Public Client 必备的安全机制：前端生成 `code_verifier` 随机串，发哈希值 `code_challenge` 给 Keycloak，换 Token 时再交出原值，证明"是同一个前端"
- **`code_verifier` / `code_challenge`** — PKCE 的两端：原值 / 它的 SHA-256 哈希
- **`state` 参数** — 前端生成的随机串，回调时核对，防 CSRF 攻击

### 公钥与签名
- **JWKS (JSON Web Key Set)** — Keycloak 公开的"公钥列表"，端点是 `/realms/{r}/protocol/openid-connect/certs`
- **`kid` (Key ID)** — JWT Header 字段，告诉验证方"我用哪把密钥签的"，验证方据此在 JWKS 里查公钥
- **Key Rotation（密钥轮换）** — Keycloak 定期换签名密钥；轮换期间新旧密钥并存，所以 JWKS 常返回多把公钥
- **OIDC Discovery** — `/realms/{r}/.well-known/openid-configuration` 自描述端点
- **Resource Owner Password Credentials Grant** — 用户名密码直接换 Token 的"作弊"流程，**仅开发期测试用**，已被现代 OAuth 规范弃用

📖 详见：[Lesson1-OAuth2-OIDC-JWT.md](Lesson1-OAuth2-OIDC-JWT.md)

---

## 第 2 课：Keycloak 核心模型

### Realm
- **Realm** — Keycloak 里完全隔离的"租户"/"王国"，所有对象（用户、Client、角色、签名密钥）都属于某个 Realm
- **`master` Realm** — 管理 Keycloak 自身的 Realm，**不要放业务用户**

### Client
- **Client（Keycloak 对象）** — 在 Realm 里注册的"想跟 Keycloak 打交道的应用"
- **Client ID** — Client 的唯一标识，比如 `web-spa`、`dotnet-api`
- **Public Client** — 没有 secret 的 Client（浏览器 SPA、移动 App），靠 PKCE 和严格 redirect_uri 保证安全
- **Confidential Client** — 有 `client_secret` 的 Client（后端服务），靠 secret 证明身份
- **Bearer-only Client** — 只接收并验证 Token、自己不参与登录流程的 Client（典型的 Resource Server，如纯 API）
- **Valid Redirect URIs** — Client 配置项，登录后允许跳转回的 URL 白名单（防钓鱼）
- **Web Origins** — Client 配置项，浏览器 CORS 白名单
- **Allowed Grant Types** — Client 允许的 OAuth 流程

### Roles 和 Groups
- **Realm Role** — Realm 范围内通用的角色（如 `admin`、`user`），所有 Client 都能引用
- **Client Role** — 仅属于某个 Client 的细粒度角色（如 `dotnet-api:api.write`）
- **Composite Role（组合角色）** — 包含其他 Role 的 Role，便于"自动继承"（如 `manager` 自动包含 `user`）
- **Group** — 用户的集合，可分配角色让所有成员批量获得；可嵌套形成层级（子组继承父组角色）
- **Service Account** — Confidential Client 启用后自动生成的"虚拟用户"，专用于 client_credentials（M2M）流程
- **User Federation** — 从外部 LDAP / Active Directory 同步/认证用户的机制
- **Identity Provider Federation** — 接入外部身份源（Google / GitHub / 企业 SSO 等）的机制

### Token 内的 Claim 路径
- **`realm_access.roles`** — Token Payload 里装 Realm Role 的 Claim 路径
- **`resource_access.<client>.roles`** — Token Payload 里装 Client Role 的 Claim 路径

📖 详见：[Lesson2-KeycloakCoreModel.md](Lesson2-KeycloakCoreModel.md)

---

## 第 3 课：Docker 部署

### Docker Compose 概念
- **Docker Compose** — 用一个 YAML 文件描述多容器应用的工具；`docker compose up/down` 一键启停整套环境
- **Service（Compose 概念）** — Compose 文件里每个 service = 一个容器；同 Compose 内的 services 默认在同网络，可用服务名互访
- **Named volume** — Docker 自己管路径的持久化卷（如 `postgres_data`）；与 bind mount（指定本机路径）相对
- **Bridge network（自定义）** — Compose 的自定义桥接网络，让容器间用服务名当主机名互通
- **Healthcheck** — Compose service 健康探针；配合 `depends_on: condition: service_healthy` 可让依赖方等到上游 ready 才启动
- **Compose 项目名（Project / Stack）** — Compose 把一组互相关联的资源（容器、网络、卷）绑在一起的标识；默认取**所在目录名**（小写 + 替换非法字符）；网络/卷会以此为前缀
- **指定项目名的三种方式** — ① compose 文件顶部 `name:` 字段；② `docker compose -p <name>` 启动；③ 环境变量 `COMPOSE_PROJECT_NAME`

### Keycloak 部署相关
- **`start-dev` vs `start`** — Keycloak 两种启动模式；前者开发用（关 HTTPS 强制、放宽 hostname），后者生产用（强制 HTTPS + 完整 hostname 配置）
- **Bootstrap Admin** — Keycloak 26 用 `KC_BOOTSTRAP_ADMIN_USERNAME` / `KC_BOOTSTRAP_ADMIN_PASSWORD` 环境变量首次创建超管；DB 已有 admin 时这两变量被忽略
- **`KC_*` 环境变量** — Keycloak 26 配置统一前缀；常用：`KC_DB`、`KC_DB_URL`、`KC_DB_USERNAME`、`KC_DB_PASSWORD`、`KC_HOSTNAME`、`KC_HEALTH_ENABLED`
- **Keycloak 管理接口（端口 9000）** — Keycloak 26 把健康检查和 metrics 拆到独立端口；本项目仅容器内可访问

📖 详见：[Lesson3-DockerDeployment.md](Lesson3-DockerDeployment.md)

---

## 第 4 课：管理后台手工配置

### Client 创建向导（KC 26 三步）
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

### 用户字段和角色映射
- **Email verified（用户字段）** — 关闭则 Keycloak 视为"未验证邮箱"，会触发验证流程；**本地开发必须为 ON**（无 SMTP）
- **Temporary password（设密码时）** — 开启则首次登录强制改密；测试期**关闭**
- **Required User Actions** — 用户登录时强制完成的动作（更新密码、配置 OTP、验证邮箱等）；测试期**留空**
- **Role Mapping（vs Realm Role）** — Realm Role 是"角色定义"，Role Mapping 是"用户/Group 与角色的绑定关系"
- **`Filter by realm roles` / `Filter by clients`（Assign role 对话框）** — 切换显示 Realm 级角色还是某个 Client 级角色

### Keycloak 内置对象（不要动）
- **内置 Realm Roles** — 新 Realm 自带 `default-roles-<realm>`、`offline_access`、`uma_authorization`
- **内置 Clients** — 每个 Realm 自带 `account`、`account-console`、`admin-cli`、`broker`、`realm-management`、`security-admin-console`，分别用于账户管理 / 后台 / 联邦等

📖 详见：[Lesson4-AdminConsole.md](Lesson4-AdminConsole.md)
