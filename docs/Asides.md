# 旁支问答 — 重要的"为什么"和澄清

这里收集对话中超出主线课程的几个重要 Q&A。它们都不是主流程的一部分，但理解它们能避免后续大量困惑。

---

## Aside 1：这是一个纯后端项目对么？后端在 OAuth 体系里到底扮演什么角色？

**用户问题：** "其实这是一个后端项目对么？"

**答：** ✅ 是的（[README.md](../README.md) 写的是 "Dotnet-Keycloak-Backend"），但这个观察非常关键 —— **后端在 OAuth 体系里扮演的角色和前端完全不同**。

### 后端在 OAuth 体系里只扮演一个角色：**Resource Server（资源服务器）**

回顾第 1 课讲的 4 个角色：

| 角色 | 谁来扮演 | 我们项目里 |
|---|---|---|
| Authorization Server | Keycloak | ✅ 不是我们写 |
| Resource Owner | 终端用户 | ✅ 不是我们写 |
| **Resource Server** | **被保护的 API** | **✅ 这就是我们的 .NET 项目** |
| Client | 调 API 的应用 | ❌ 我们不写 Client |

**后端 API 的工作只有两件事：**
1. **接收**带 Token 的请求
2. **验证** Token 是否有效，然后决定让不让进

> ⚠️ 后端**不发起登录流程**，**不重定向用户**，**不弹登录框**。
> 第 1 课讲的"用户点登录 → 跳转 Keycloak → 输密码 → 回调"那一整套，**全部由 Client（前端/移动端/Postman）负责**，跟我们的 API 没关系。

### 那为什么第 1 课要讲那 12 步？

**因为你必须知道 Token 是怎么来的，才能理解收到的 Token 长什么样、为什么里面有那些信息。** 但作为后端开发者，你的关注点应该是：

```
   ┌────────────┐                    ┌────────────────┐
   │  某个客户端 │                    │   你的 .NET    │
   │ (前端/Postman│ ──带 Token 调 API─►│   API（你写）  │
   │  /另一服务) │                    │                │
   └────────────┘                    └────────────────┘
        ▲                                    │
        │                                    │
        │ Token 怎么来的：那是它的事         │ 验证 Token：这才是你的事
        ▼                                    ▼
   ┌─────────────────────────────────────────────────┐
   │                 Keycloak                         │
   │  - 给客户端发 Token                              │
   │  - 公开 JWKS 公钥让 API 验证                     │
   └─────────────────────────────────────────────────┘
```

### 纯后端项目真正需要掌握的流程

| 流程 | 场景 | 必学度 |
|---|---|---|
| **Authorization Code Flow** | 浏览器/前端用户登录 | 🟡 **理解即可**，因为客户端会用，你的 API 收到的 Token 就来自这流程 |
| **Client Credentials Flow** | **后端到后端**（M2M，机器到机器） | ✅ **重点**，比如另一个微服务调你的 API |
| **Resource Owner Password** | 仅测试用 | 🟡 **第 5、7 课用它配合 Postman 测试** |

**Client Credentials Flow（M2M 流程）**长这样：

```
[微服务 A]  ─POST /token (client_id + client_secret)─►  [Keycloak]
                                                              │
[微服务 A]  ◄────────── access_token ──────────────────────── ┘
    │
    └─带 token 调────►  [你的 .NET API]  ──验证签名──► OK
```

没有用户、没有浏览器、没有重定向。两个后端凭一对"服务账号凭证"就能互相调用。

### 决策：用户决定加上前端

学习者后来主动要求加一个 React 前端骨架，方便端到端联调。详见 [FrontendSetup.md](FrontendSetup.md)。最终课程方向：
- 主线还是后端
- 前端作为完整流程演示用
- 也保留 Postman / curl 测试方法

---

## Aside 2：Keycloak 发 3 个 Token，是不是会发 3 把公钥？

**用户问题：** "keycloak 会发送三个 token 给前端，那么是不是说它会给后端也是三个公钥呢"

**答：** ❌ **这是个常见误解，必须澄清。**

### 真相：3 个 Token 通常用同一把私钥签的

| Token | 谁来验签 | 用什么验 |
|---|---|---|
| **Access Token** | **你的 .NET API** | Keycloak 的公钥（从 JWKS 拉） |
| **ID Token** | **前端**（如果它要解码） | 同一把公钥；前端通常**不验签**，因为它是在 back-channel 直接拿到的，已可信 |
| **Refresh Token** | **只有 Keycloak 自己验** | Keycloak 自己的事，**不关你的 API 什么事** |

🔥 **重点：你的 .NET API 实际上只关心 Access Token 一个**。

### 那为什么 JWKS 端点经常返回**多把**公钥？

访问 `http://localhost:8080/realms/myrealm/protocol/openid-connect/certs`，会得到：

```json
{
  "keys": [
    { "kid": "abc123", "use": "sig", "alg": "RS256", "n": "...", ... },
    { "kid": "def456", "use": "sig", "alg": "RS256", "n": "...", ... },
    { "kid": "ghi789", "use": "enc", "alg": "RSA-OAEP", "n": "...", ... }
  ]
}
```

**多把公钥不是因为有 3 种 Token，而是因为：**

#### 原因 A：密钥轮换（Key Rotation）
Keycloak 会**定期换签名密钥**（默认几个月一次）。轮换期间：
- 用**新密钥**签发新 Token
- **保留旧密钥**让还没过期的旧 Token 仍能验证

#### 原因 B：不同用途（`use` 字段）
- `use: "sig"` —— 用于**签名**（你 API 验签会用的）
- `use: "enc"` —— 用于**加密**（如果启用了加密 Token，少见）

#### 原因 C：不同算法
有些 Realm 同时支持 RS256（RSA）和 ES256（椭圆曲线），就会有两套密钥。

### Token 怎么知道用哪把公钥验？

答：**看 Token Header 里的 `kid`**。

```json
{
  "alg": "RS256",
  "typ": "JWT",
  "kid": "abc123"     ← Key ID
}
```

**.NET 验证流程：**
```
1. 解码 Token Header，读出 kid = "abc123"
2. 在缓存的 JWKS 里查找 kid="abc123" 的那把公钥
3. 找到了 → 用它验签
   找不到 → 重新拉一次 JWKS（也许 Keycloak 刚换了密钥）
```

这一切 **`Microsoft.AspNetCore.Authentication.JwtBearer` 库会自动帮你做**。

### 一图总结

```
                  Keycloak 内部
               ┌──────────────────┐
               │  签名私钥 (kid=abc123) │  ← 签发 Token 用
               │  签名私钥 (kid=def456) │  ← 上一代，待退役
               │  加密私钥 (kid=ghi789) │  ← 加密 Token 用（少见）
               └──────────────────┘
                       │
                       │ 派生
                       ▼
               ┌──────────────────┐
               │  JWKS 公钥列表   │ ← /certs 端点返回
               │  (3 把公钥)      │
               └──────────────────┘
                       │
        ┌──────────────┼──────────────┐
        ▼              ▼              ▼
   ┌─────────┐   ┌─────────┐   ┌─────────┐
   │ Access  │   │   ID    │   │ Refresh │
   │ Token   │   │ Token   │   │ Token   │
   │kid=abc  │   │kid=abc  │   │ (内部)  │
   └─────────┘   └─────────┘   └─────────┘
   都用同一把私钥 abc123 签        ↑
   .NET 只验这俩里的 Access     这个不发给 API
                                Keycloak 自己保管和验证
```

### 修正后的核心规则

| 问题 | 答案 |
|---|---|
| Keycloak 发 3 个 Token 是不是用 3 把不同密钥签的？ | ❌ **不是**，通常都是用同一把 RSA 签名密钥 |
| 那 JWKS 为什么有多把公钥？ | 密钥轮换 + 不同用途（签名 vs 加密）+ 不同算法 |
| .NET API 要不要管 Refresh Token？ | ❌ **完全不用**，Refresh Token 永远不会到 API 这里 |
| .NET API 怎么挑对的公钥？ | 看 Token Header 的 `kid`，去 JWKS 里查 |
| .NET API 要不要每次请求都联网？ | ❌ **不用**，启动时拉一次 JWKS 缓存，定期刷新 |

---

## Aside 3：Docker Desktop 里出现了一个 "dotnet-keycloak-project" 条目，我没定义这个名字啊

**用户问题：** "为什么 docker desktop 中有个名字叫做 dotnet-keycloak-project 的 docker 名字，我没有定义这个名字啊"

**答：** 这是 **Docker Compose 的"项目名"机制**，不是 bug。

### 它从哪来？

Docker Compose 启动时如果你没显式指定项目名，**默认就用 compose 文件所在目录的名字**（转成小写、把不允许的字符替换掉）。

目录叫 `Dotnet-Keycloak-Project` → Compose 自动把它当项目名 `dotnet-keycloak-project`。

启动时的输出可以看到所有资源都用这个名字做**前缀**：
```
Network  dotnet-keycloak-project_keycloak-net
Volume   dotnet-keycloak-project_postgres_data
```

### 项目名的作用

它是 Docker Compose 把"一组互相关联的资源"**绑在一起**的手段。一组资源包括：

| 资源类型 | 实际名字 | 你在 compose 里写的 |
|---|---|---|
| 容器 | `keycloak` / `kc-postgres` | 显式指定了 `container_name`，所以没加前缀 |
| 网络 | `dotnet-keycloak-project_keycloak-net` | `keycloak-net` |
| 卷 | `dotnet-keycloak-project_postgres_data` | `postgres_data` |

Docker Desktop UI 里那个 "**dotnet-keycloak-project**" 条目，点开就是这一整套资源 —— 它本质上是一个"**Compose 项目（stack）**"的视图。

### 自己验证一下

```bash
docker compose ls          # 列出当前所有 Compose 项目
docker network ls          # 找带 dotnet-keycloak-project_ 前缀的网络
docker volume ls           # 找带 dotnet-keycloak-project_ 前缀的卷
```

### 想换个名字？三种办法

```yaml
# 方法 1：在 compose 文件顶部加一行
name: keycloak-stack
services:
  ...
```

```bash
# 方法 2：启动时用 -p 标志
docker compose -p keycloak-stack up -d

# 方法 3：环境变量
COMPOSE_PROJECT_NAME=keycloak-stack docker compose up -d
```

**结论：保持默认**（`dotnet-keycloak-project`）。学习项目里目录名跟项目名一致，反而更直观。
