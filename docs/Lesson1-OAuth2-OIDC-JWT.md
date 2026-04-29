# 第 1 课：OAuth 2.0 与 OpenID Connect — Keycloak 的"语言"

在我们碰 Keycloak 之前，必须先听懂它说的"语言"。Keycloak 不是凭空发明的东西，它实现的是两个**业界标准协议**：

- **OAuth 2.0** —— 解决"授权"的标准
- **OpenID Connect (OIDC)** —— 在 OAuth 2.0 之上扩展出"认证"的标准

把这两个搞懂了，你以后看任何 Keycloak 的配置项、任何 .NET 的认证代码，都能立刻明白它在做什么。

---

## 1.1 先讲一个生活类比，让你秒懂 OAuth 2.0

**场景：你去酒店住宿。**

你 check-in 时，前台不会让你**记住**整个酒店的密码，而是给你一张**房卡**。这张房卡：

- 🔑 只能开**你自己那间房**（限定范围）
- ⏰ 只在**你入住期间有效**（限定时间）
- 🔄 可以**随时作废**（弄丢了前台一键禁用）
- 🚫 即使被偷了，小偷也**不知道你叫什么、住址在哪**（房卡本身不暴露你的身份信息）

**OAuth 2.0 就是"房卡系统"的数字版本。**

| 现实世界 | OAuth 2.0 世界 |
|---|---|
| 酒店前台 | **Authorization Server**（授权服务器，就是 Keycloak） |
| 你（住客） | **Resource Owner**（资源所有者，就是终端用户） |
| 你的房间 | **Resource Server**（资源服务器，就是你的 .NET API） |
| 房卡 | **Access Token**（访问令牌） |
| 来住宿的人 | **Client**（客户端，比如前端 App、Postman、其他服务） |

记住这 4 个角色，后面所有的流程图都是它们在互动。

---

## 1.2 那 OpenID Connect (OIDC) 又是什么？

OAuth 2.0 原本只解决"授权"（你能不能开这扇门），但**没解决"认证"**（你到底是谁）。

举个反例：OAuth 2.0 给你发了房卡，但房卡上**没写你的名字**。酒店保安过来查房，房卡能证明"你有权进这间房"，但**证明不了你是张三还是李四**。

**OIDC 就是在 OAuth 2.0 上加了一张"身份证"** —— 除了房卡（Access Token），它还多发一张 **ID Token**，上面写着：

- 你叫什么（用户名、邮箱）
- 你是哪个组织的
- 你什么时候登录的
- 等等

📌 **一句话总结：**
> **OAuth 2.0 = 给你权限**
> **OIDC = OAuth 2.0 + 告诉我你是谁**

Keycloak 同时支持这两个协议。我们后面用到的就是 OIDC（因为我们既要认证又要授权）。

---

## 1.3 Token 到底是什么？— 拆开 JWT 给你看

**Token（令牌）是一段字符串，长这样：**

```
eyJhbGciOiJSUzI1NiIsInR5cCIgOiAiSldUIiwia2lkIiA6ICJ4N3pBcDB...
```

看起来像乱码？其实它是 **3 段** Base64 编码的内容用 `.` 拼起来的。这种格式叫 **JWT (JSON Web Token)**，读作 "jot"。

```
   Header（头部）         Payload（载荷）        Signature（签名）
   ┌──────────┐          ┌──────────┐         ┌──────────┐
   eyJhbGci... .          eyJzdWIi... .         SflKxwRJS...
   └──────────┘          └──────────┘         └──────────┘
   "我用什么算            "我是谁、我             "Keycloak 用
    法签的名"              能干啥、              私钥签的名，
                          什么时候过期"          防伪造"
```

### 把 3 段都解码出来给你看真容：

**第 1 段 Header（解码后是 JSON）：**
```json
{
  "alg": "RS256",        // 签名算法：RSA + SHA256
  "typ": "JWT",          // 类型
  "kid": "x7zAp0..."     // Key ID，告诉验证方"我用哪把钥匙签的"
}
```

**第 2 段 Payload（这里装着真正有用的信息，叫 "Claims"）：**
```json
{
  "sub": "rick-uuid-1234",           // Subject，用户的唯一 ID
  "preferred_username": "rick",       // 用户名
  "email": "rick@example.com",
  "iss": "http://localhost:8080/realms/myrealm",  // Issuer，谁签发的（Keycloak）
  "aud": "my-dotnet-api",             // Audience，给谁用的
  "exp": 1735689600,                  // Expiration，过期时间
  "iat": 1735686000,                  // Issued At，签发时间
  "realm_access": {
    "roles": ["admin", "user"]        // 用户的角色 —— 授权要用的
  }
}
```

**第 3 段 Signature（签名）：**
这是 Keycloak 用**自己的私钥**对前两段做的密码学签名。你的 .NET API 拿到 Token 后，用 Keycloak 公布的**公钥**去验证这个签名 —— 只要签名对得上，就证明：

- ✅ 这个 Token 确实是 Keycloak 签发的（不是伪造的）
- ✅ 内容没被篡改过（改一个字签名就对不上）

### 🔥 这里有个关键洞察，请你记住：

> **JWT 的内容是"可见但不可改"的。**

任何人拿到 Token 都能用 Base64 解码看到里面的 Claims（去 [jwt.io](https://jwt.io) 粘进去就能看），**所以不要把密码、银行卡号这种敏感信息塞到 Token 里**。但是 —— **谁都改不了它**，因为一改签名就废了。

### 为什么这个设计这么牛？

你的 .NET API 收到一个请求，带着 Token。它要验证这个用户合法吗？

**传统方式（无 Token）：** 查数据库 → 找用户 → 验密码 → 每次都要做
**JWT 方式：** 用公钥验签名 → ✅ 完事

**API 完全不需要连 Keycloak、不需要查数据库！** 一次本地的密码学计算就搞定。这就是为什么 JWT + OAuth 体系在微服务时代成为标准 —— 它是**无状态的**。

---

## 1.4 Token 的两种 + 一种

| Token 类型 | 用途 | 谁看 | 寿命 |
|---|---|---|---|
| **Access Token** | 调 API 时带上，证明"我有权访问" | 你的 .NET API | 短（5 分钟～1 小时） |
| **ID Token** | 告诉客户端"用户是谁" | 前端/客户端 | 短 |
| **Refresh Token** | Access Token 过期了，用它换新的，不用让用户重新登录 | 客户端保存，发回 Keycloak | 长（几小时～几天） |

为什么 Access Token 要短命？因为它一旦泄露，攻击者就能调你 API。短命 = 即使泄露窗口也短。Refresh Token 长命，但只跟 Keycloak 打交道，不暴露给 API。

---

## 1.5 一次完整的登录调 API（基础版 7 步）

```
角色：[用户] [前端App] [Keycloak] [.NET API]

1. 用户在前端点"登录"
   [前端App] ───跳转──► [Keycloak 登录页]

2. 用户在 Keycloak 页面输入 用户名/密码
   [用户] ───输入───► [Keycloak]
   （注意：密码只给 Keycloak 看，前端和 API 永远看不到密码）

3. Keycloak 验证成功，发 Token
   [Keycloak] ───返回 Access Token + ID Token + Refresh Token───► [前端App]

4. 前端调你的 API，带上 Access Token
   [前端App] ──GET /api/orders
              Authorization: Bearer eyJhbGc...──► [.NET API]

5. .NET API 验证 Token 签名（用 Keycloak 的公钥，本地完成）

6. 验证通过 → 从 Token 读出用户信息和角色 → 返回数据

7. 一小时后 Access Token 过期了
   [前端App] ──带 Refresh Token──► [Keycloak]
   [Keycloak] ───返回新的 Access Token───► [前端App]
   （用户完全无感知，不需要重新登录）
```

---

## 1.5（详解版）：一次完整的登录调 API 12 步详解

### 0. 先把"舞台布景"摆好

| 角色 | 地址 | 比喻 |
|---|---|---|
| 浏览器（用户） | —— | 住客本人 |
| 前端 SPA（比如 React） | `http://localhost:3000` | 帮你办手续的礼宾 |
| Keycloak | `http://localhost:8080` | 酒店前台 |
| 你的 .NET API | `http://localhost:5000` | 酒店房间 |

**关键事实先记牢：**
- 浏览器、前端、Keycloak、API **是 4 个独立的程序**，互相通过 HTTP 通信
- **没有人**直接连数据库验证密码 —— 只有 Keycloak 自己验
- 整个流程涉及 **大约 5~6 次 HTTP 请求**

---

### 1. 一个核心矛盾：为什么不能直接把 Token 给前端？

你可能会想：用户在前端输密码，前端发给 Keycloak，Keycloak 直接返回 Token 给前端 —— 不就完了吗？为什么要搞那么复杂？

**因为这有两个安全问题：**

❌ **问题 1：密码会经过前端代码** —— 前端代码是公开的（浏览器能看到所有 JS），万一前端被 XSS 攻击，密码直接泄露。

❌ **问题 2：浏览器 URL 历史会泄露 Token** —— 如果通过 URL 参数传 Token，会被浏览器历史、Referer 头、服务器日志记录下来。

所以业界发明了一个叫 **Authorization Code Flow（授权码流程）** 的协议 —— 这是 OIDC **最标准、最安全**的登录方式。

---

### 第 1 步：用户在前端点击「登录」

用户在浏览器打开 `http://localhost:3000`，看到一个"登录"按钮，点了一下。

**前端此刻做的事：** 不是发 AJAX 请求，而是**直接让浏览器跳转**到 Keycloak。

---

### 第 2 步：浏览器跳转到 Keycloak 的"授权端点"

前端构造一个长长的 URL，让浏览器跳过去：

```
http://localhost:8080/realms/myrealm/protocol/openid-connect/auth
  ?client_id=my-frontend-app
  &response_type=code
  &redirect_uri=http://localhost:3000/callback
  &scope=openid profile email
  &state=xyz123
  &code_challenge=abc...
  &code_challenge_method=S256
```

每个参数的含义：

| 参数 | 含义 |
|---|---|
| `client_id` | 我是哪个客户端（前端 App 在 Keycloak 里注册的 ID） |
| `response_type=code` | "我要走授权码流程"（区别于其他流程） |
| `redirect_uri` | 登录成功后让 Keycloak 把用户**送回到哪个 URL** |
| `scope=openid ...` | 我想要哪些信息（`openid` 是必须的，表示走 OIDC） |
| `state` | 防伪随机字符串，前端生成、保存，等下回来要核对（防 CSRF 攻击） |
| `code_challenge` | PKCE 安全机制的一部分 |

📌 **关键点：** 这一步是**浏览器跳转**，不是 AJAX。前端把用户"交给"Keycloak 处理。

---

### 第 3 步：Keycloak 显示登录页

浏览器现在显示的是 **Keycloak 的页面**（不是你的前端页面了）。Keycloak 自己有内置的登录 UI：

```
┌─────────────────────────────┐
│      Sign in to myrealm     │
│                             │
│   Username: [___________]   │
│   Password: [___________]   │
│                             │
│        [   Sign In   ]      │
└─────────────────────────────┘
```

📌 **这是关键**：用户的密码**只输入到 Keycloak 的页面**，你的前端、你的 API 永远看不到密码。

---

### 第 4 步：用户输入用户名密码，提交给 Keycloak

```
浏览器 ──POST /login──► Keycloak
            (username=rick, password=xxx)
```

Keycloak 内部去查它自己的用户数据库（不是你的数据库），验证密码。

**如果验证失败：** 显示错误信息，让用户重输。
**如果成功：** 进入第 5 步。

---

### 第 5 步：Keycloak 把用户"送回"前端，但只给一张"取货单"

Keycloak 验证成功后，**不直接给 Token**，而是让浏览器跳转回前端的 `redirect_uri`，URL 上挂一个"授权码"：

```
浏览器被重定向到：
http://localhost:3000/callback
  ?code=SplxlOBeZQQYbYS6WxSbIA
  &state=xyz123
```

这个 `code` 就是**授权码（Authorization Code）** —— 一张**临时的、一次性的、寿命只有几十秒的"取货单"**。

🤔 **为什么要这一步？为什么不直接给 Token？**

> 因为 URL 会被浏览器历史、Referer 头记录。如果直接把 Token 塞 URL，Token 就会泄露。
> 但 `code` 是**一次性、短命**的 —— 即使被记录了也没用，因为下一秒它就失效了。

---

### 第 6 步：前端校验 `state`，然后用 `code` 去换 Token

前端的 `/callback` 路由收到回调后，做两件事：

**(a) 校验 `state` 参数** —— 跟第 2 步生成的对比，不一样就拒绝（防止 CSRF 攻击）。

**(b) 拿 `code` 去 Keycloak 换 Token** —— 这次是**前端代码主动发 HTTP 请求**：

```http
POST http://localhost:8080/realms/myrealm/protocol/openid-connect/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code=SplxlOBeZQQYbYS6WxSbIA
&redirect_uri=http://localhost:3000/callback
&client_id=my-frontend-app
&code_verifier=原始的随机串...
```

📌 **重要概念：前后通道（Front-channel vs Back-channel）**
- 第 2~5 步通过**浏览器跳转**完成 → 叫 **Front-channel**（前通道，所有数据走 URL）
- 第 6 步是**程序直接发 HTTP** → 叫 **Back-channel**（后通道，数据在请求体里，不暴露）
- **Token 只走 Back-channel** —— 这是设计精髓

🔐 **PKCE 简介（`code_verifier` 和 `code_challenge`）：**
- 第 2 步前端生成一个随机串 → 叫 `code_verifier`
- 把它做 SHA-256 哈希 → 叫 `code_challenge`，发给 Keycloak
- 第 6 步前端把**原始** `code_verifier` 发给 Keycloak
- Keycloak 重算哈希，跟之前存的对比 → 验证"是同一个前端在换 Token"

> **为什么要 PKCE？** 防止有人偷到 `code` 也能换 Token。因为偷 `code` 容易（在 URL 里），但偷 `code_verifier`（藏在前端内存里）难得多。

---

### 第 7 步：Keycloak 返回三个 Token

Keycloak 验证 `code` 和 `code_verifier` 都对，返回 JSON：

```json
{
  "access_token": "eyJhbGciOiJSUzI1NiIs...",
  "expires_in": 300,
  "refresh_token": "eyJhbGciOiJIUzI1NiIs...",
  "refresh_expires_in": 1800,
  "id_token": "eyJhbGciOiJSUzI1NiIs...",
  "token_type": "Bearer",
  "scope": "openid profile email"
}
```

🎉 **前端终于拿到 Token 了！**

3 种 Token 的角色：
- **`access_token`** —— 调你 .NET API 时要带上
- **`id_token`** —— 前端解码，知道用户名、邮箱、用来显示"欢迎，rick"
- **`refresh_token`** —— 前端存起来，等 access_token 过期时用

**前端把这些 Token 存在哪？** 一般存在内存或 `httpOnly` Cookie，**不要存在 `localStorage`**（容易被 XSS 偷走）。

---

### 第 8 步：前端调你的 .NET API，带上 Access Token

```http
GET http://localhost:5000/api/orders/my-orders
Authorization: Bearer eyJhbGciOiJSUzI1NiIs...
```

那串 Token 放在 HTTP 头 `Authorization` 里，前面加 `Bearer `（OAuth 标准格式）。

---

### 第 9 步：.NET API 验证 Token — 这一步最重要！

你的 .NET API 收到请求，要回答一个核心问题：**这个 Token 是真的吗？没被伪造？没过期？**

它要做 4 件事：

#### (a) 解码 Token，读出 Header 里的 `kid`（Key ID）
告诉自己："这个 Token 是用 ID 为 `xyz` 的那把私钥签的"

#### (b) 第一次启动时，去 Keycloak 拉公钥
.NET 第一次运行时，访问 Keycloak 一个**公开**端点：

```
GET http://localhost:8080/realms/myrealm/protocol/openid-connect/certs
```

Keycloak 返回所有公钥（叫 **JWKS**, JSON Web Key Set）：

```json
{
  "keys": [
    { "kid": "xyz", "kty": "RSA", "n": "...", "e": "AQAB" },
    { "kid": "abc", "kty": "RSA", "n": "...", "e": "AQAB" }
  ]
}
```

📌 **公钥可以公开**（这就是非对称加密的好处） —— 任何人都能验证签名，但只有 Keycloak 能创造签名。

.NET **把公钥缓存起来**，以后每个请求都用本地缓存，不用再问 Keycloak。

#### (c) 用公钥验证 Token 签名
本地密码学计算，验证：
- ✅ 签名是用对应私钥签的（→ Token 来自真正的 Keycloak）
- ✅ Header + Payload 没被改过

#### (d) 检查 Claims
- `exp`（过期时间）—— 现在是不是还没过期？
- `iss`（签发者）—— 是不是来自我信任的 Keycloak（`http://localhost:8080/realms/myrealm`）？
- `aud`（受众）—— 这个 Token 是不是给我（`my-dotnet-api`）用的？

**4 项全过 → Token 有效**，否则返回 `401 Unauthorized`。

🔥 **再次强调这个设计的妙处：**
> 第 (b) 步只在 .NET 启动时（或公钥过期时）发生**一次**。
> 之后每个请求的验证都是**本地计算，不联网**，毫秒级完成。

---

### 第 10 步：.NET API 从 Token 读用户信息和角色

Token 验证通过后，.NET 框架自动把 Payload 里的 Claims 解析成一个 `ClaimsPrincipal` 对象，挂在 `HttpContext.User` 上：

```csharp
var username = User.FindFirst("preferred_username")?.Value;  // "rick"
var roles = User.FindAll("realm_access.roles");              // ["admin", "user"]
var email = User.FindFirst("email")?.Value;
```

注意：**.NET 完全不需要查数据库**，这些信息**都在 Token 里**，Keycloak 已经在签发时帮你装好了。

---

### 第 11 步：.NET 检查授权 → 返回数据

```csharp
[Authorize(Roles = "admin")]   // 必须是 admin 角色才能调
app.MapGet("/api/orders/my-orders", (HttpContext ctx) => {
    var userId = ctx.User.FindFirst("sub")?.Value;
    var orders = orderService.GetOrdersByUser(userId);
    return Results.Ok(orders);
});
```

返回 `200 OK` + 数据 → 前端拿到结果 → 渲染给用户。

---

### 第 12 步：5 分钟后，Access Token 过期了

用户继续用着，前端发请求：

```
.NET API 返回 401 Unauthorized   ← Token 过期了
```

前端拦截到 401，**不让用户重新登录**，而是悄悄拿 Refresh Token 去 Keycloak 续：

```http
POST http://localhost:8080/realms/myrealm/protocol/openid-connect/token

grant_type=refresh_token
&refresh_token=eyJhbGciOiJIUzI1NiIs...
&client_id=my-frontend-app
```

Keycloak 验证 Refresh Token 还有效 → 返回新的 Access Token + Refresh Token。前端存好新的，**重发原来失败的请求** → 用户**完全无感知**。

---

### 一张图把 12 步全画出来

```
┌─────┐       ┌─────────┐         ┌──────────┐         ┌─────────┐
│用户 │       │前端SPA  │         │Keycloak  │         │.NET API │
└──┬──┘       └────┬────┘         └────┬─────┘         └────┬────┘
   │  点击登录     │                   │                    │
   ├──────────────►│                   │                    │
   │               │ ① 跳转到 /auth?... │                    │
   │               ├──────────────────►│                    │
   │  显示登录页 ◄─┤                   │                    │
   │  输入密码     │                   │                    │
   ├───────────────┼──────────────────►│ ② 验证密码        │
   │               │                   │                    │
   │               │ ③ 重定向回 /callback?code=xxx           │
   │               │◄──────────────────┤                    │
   │               │                   │                    │
   │               │ ④ POST /token (code + verifier)        │
   │               ├──────────────────►│                    │
   │               │ ⑤ 返回 access/id/refresh tokens        │
   │               │◄──────────────────┤                    │
   │               │                   │                    │
   │               │ ⑥ GET /api/orders (Bearer token)       │
   │               ├───────────────────┼───────────────────►│
   │               │                   │                    │ ⑦ 启动时拉一次公钥
   │               │                   │◄───────────────────┤
   │               │                   ├───────────────────►│
   │               │                   │                    │ ⑧ 本地验签
   │               │                   │                    │ ⑨ 读 Claims
   │               │ ⑩ 返回订单数据                          │
   │               │◄──────────────────┼────────────────────┤
   │   渲染页面 ◄──┤                   │                    │
   │               │                   │                    │
   │   ......5 分钟后......                                  │
   │               │                   │                    │
   │               │ ⑪ POST /token (grant_type=refresh)     │
   │               ├──────────────────►│                    │
   │               │ ⑫ 返回新 token                          │
   │               │◄──────────────────┤                    │
```

---

### 一个对照速查表（你以后会反复回来看）

| 端点 | 用途 | 谁调用 |
|---|---|---|
| `/realms/{r}/protocol/openid-connect/auth` | 用户登录页（前通道） | 浏览器跳转 |
| `/realms/{r}/protocol/openid-connect/token` | 换 Token / 刷新 Token | 前端后通道 |
| `/realms/{r}/protocol/openid-connect/certs` | 拿公钥（JWKS） | .NET API |
| `/realms/{r}/.well-known/openid-configuration` | OIDC 自描述端点 | .NET API（自动发现所有端点） |
| `/realms/{r}/protocol/openid-connect/logout` | 登出 | 前端 |

---

### 简化版流程：仅用于测试时

> "我们项目还没前端，第 5 课怎么测？"

答：**测试时我们用一个简化的"作弊"流程**，叫 **Resource Owner Password Credentials Grant**（用户名密码授权），用 Postman 直接调 Keycloak：

```http
POST http://localhost:8080/realms/myrealm/protocol/openid-connect/token

grant_type=password
&username=rick
&password=xxx
&client_id=my-test-client
```

Keycloak 直接返回 Token —— **跳过了浏览器跳转、跳过了 code 交换**。

⚠️ **这个流程只能用于开发测试**，**生产环境严禁使用**，因为：
- 密码经过你的客户端代码（破坏了 Keycloak"独占密码"的初衷）
- 现代 OAuth 规范已**正式弃用**这个 grant type

但开发期非常方便，所以**我们第 5、7 课会用它来测试**。

---

## 本课产生的术语

### 基础部分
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
- **Refresh Token** — Access Token 过期后用来换新的，长命；只在客户端 ↔ Keycloak 之间流转，**API 永远碰不到**
- **Issuer (`iss`)** — Token 由谁签发
- **Audience (`aud`)** — Token 给谁用
- **Signature** — Keycloak 私钥签名，API 用公钥验证，保证 Token 不被伪造/篡改

### 详解版补充
- **Authorization Code Flow** — OIDC 最标准、最安全的登录流程；前端先拿 `code`，再用 `code` 换 Token
- **Authorization Code** — 一次性、短命（几十秒）的"取货单"，前端用它换 Token
- **Front-channel** — 通过浏览器跳转传数据（URL 参数）；只用来传 Code，**绝不传 Token**
- **Back-channel** — 程序之间直接 HTTP 调用（请求体里）；Token 只走这条通道
- **PKCE (Proof Key for Code Exchange)** — Public Client 必备的安全机制
- **`code_verifier` / `code_challenge`** — PKCE 的两端：原值 / 它的 SHA-256 哈希
- **`state` 参数** — 前端生成的随机串，回调时核对，防 CSRF 攻击
- **JWKS (JSON Web Key Set)** — Keycloak 公开的"公钥列表"
- **`kid` (Key ID)** — JWT Header 字段，告诉验证方"我用哪把密钥签的"
- **Key Rotation（密钥轮换）** — Keycloak 定期换签名密钥
- **OIDC Discovery** — `/.well-known/openid-configuration` 自描述端点
- **Resource Owner Password Credentials Grant** — 用户名密码直接换 Token 的"作弊"流程，**仅开发期测试用**

---

## 下一课

➡️ [Lesson2-KeycloakCoreModel.md](Lesson2-KeycloakCoreModel.md)：Keycloak 是什么、它的核心模型 Realm / Client / User / Role / Group / Service Account。
