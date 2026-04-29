# 引言 — 项目概览与第 0 课

## 1. 项目代码起点（学习开始前的状态）

学习开始时，仓库里只有一个最小的 .NET Web SDK 模板：

```
Dotnet-Keycloak-Project/
├── API/
│   ├── API.csproj                  ← .NET 10 Web SDK，启用 Nullable + ImplicitUsings
│   ├── Program.cs                  ← 仅一个 GET / 返回 "Hello World!"
│   ├── appsettings.json            ← 默认日志配置
│   └── appsettings.Development.json
├── Dotnet-Keycloak-Project.slnx    ← 解决方案，含一个 API 项目
└── README.md                       ← 仅一个标题
```

[API/Program.cs](../API/Program.cs) 的全部内容：

```csharp
var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

app.MapGet("/", () => "Hello World!");

app.Run();
```

**结论：** 这是 `dotnet new web` 出来的初始模板，**没有任何 Keycloak 集成、Controller、认证中间件、DI 配置**。一切都要从零开始构建。

---

## 2. 学习目标与教学约定

**学习者画像：** .NET 开发者，但对 Keycloak / OAuth 2.0 / OIDC / JWT **完全零基础**。

**目标：** 由资深 .NET 开发者风格的 mentor 带领，**从头细致地**集成 Keycloak 到这个 .NET 后端 API。

**教学风格（贯穿全课）：**
1. **先讲概念和原理**（为什么这样做）
2. **再写代码或操作**（怎么做）
3. **最后让用户亲手验证**（确认理解）
4. 每个新术语第一次出现必须解释，**不假设任何前置知识**
5. 鼓励提问"为什么"
6. 全程使用中文

---

## 3. 课程路线图

| 阶段 | 主题 |
|---|---|
| **第 0 课** | 认证 vs 授权、为什么需要 Keycloak |
| **第 1 课** | OAuth 2.0 与 OpenID Connect 核心概念、JWT 结构 |
| **第 2 课** | Keycloak 核心模型：Realm / Client / User / Role / Group |
| **第 3 课** | 用 Docker 在本机部署 Keycloak（含数据持久化） |
| **第 4 课** | 在 Keycloak 管理后台创建 Realm 和 Client |
| **第 5 课** | .NET 集成：JWT Bearer 验证 Keycloak Token，保护第一个 endpoint |
| **第 6 课** | 基于角色的授权（`[Authorize(Roles=...)]`） |
| **第 7 课** | 端到端测试（Postman / curl 拿 Token 调 API） |
| **第 8 课** | 进阶：Policy、Resource-based 授权、Refresh Token、生产注意事项 |

---

# 第 0 课：在碰 Keycloak 之前，先搞清楚一件事

## 一个最朴素的问题：你的 API 怎么知道"谁在调用它"？

假设你写了一个 .NET API：

```
GET /api/orders/my-orders
```

这个接口要返回"当前用户的订单"。问题来了 —— **服务器怎么知道"当前用户"是谁？**

最原始的做法：让用户每次请求都带上用户名密码。这有三个致命问题：

1. **不安全** —— 密码到处传，泄露风险极大
2. **耦合严重** —— 每个微服务都要会"验证密码"，都要连用户数据库
3. **没法扩展** —— 第三方应用想接入怎么办？手机 App、小程序、另一个后端服务想调你的 API 怎么办？

## 解决思路：把"身份验证"这件事抽出来，让一个专门的服务去做

```
   ┌─────────┐  1. 我是 rick，密码是 xxx     ┌──────────────┐
   │ 浏览器  │  ────────────────────────►  │   Keycloak   │
   │   /     │                              │ (身份提供商)  │
   │ 客户端  │  ◄────────────────────────── │              │
   └─────────┘   2. 给你一张"令牌" (Token)  └──────────────┘
        │
        │ 3. 拿着 Token 调 API
        │    Authorization: Bearer eyJhbGc...
        ▼
   ┌─────────────┐
   │  你的 .NET  │  4. 验证 Token 合不合法（不需要连 Keycloak！）
   │     API     │  5. 从 Token 里读出"这是 rick，他是 admin"
   └─────────────┘  6. 返回数据
```

**这就是 Keycloak 的核心定位 —— 它是一个独立的"身份提供商" (Identity Provider, IdP)**。

## 这个架构带来什么好处？

- ✅ 你的 .NET API **永远不需要知道用户密码**，甚至不需要有用户表
- ✅ Token 是**自包含**的（里面装着用户信息），API 验证时**不需要每次都问 Keycloak**
- ✅ 一个 Keycloak 可以服务**多个应用**（你的 API、前端、移动端、其他微服务）
- ✅ 单点登录 (SSO)、社交登录（Google/GitHub）、双因素认证、密码策略 …… 这些复杂功能 **Keycloak 都帮你做了**，你不用自己写

## 一个关键概念先种下：认证 vs 授权

| | 认证 (Authentication) | 授权 (Authorization) |
|---|---|---|
| 回答的问题 | 你是谁？ | 你能做什么？ |
| 例子 | "我是 rick" | "rick 能删订单吗？" |
| 谁负责 | **Keycloak**（颁发 Token） | **你的 API**（看 Token 里的角色/权限再决定） |

⚠️ 这两个词中文经常混着说"权限"，但在我们后面的课里**必须分清**，因为代码里它们是两件事。

---

## 本课产生的术语

- **Identity Provider (IdP)** — 身份提供商，专门负责用户认证的独立服务（Keycloak 在系统里的角色）
- **认证 (Authentication)** — "你是谁？"
- **授权 (Authorization)** — "你能做什么？"

---

## 下一课

➡️ [Lesson1-OAuth2-OIDC-JWT.md](Lesson1-OAuth2-OIDC-JWT.md)：OAuth 2.0 与 OpenID Connect 核心概念，JWT 三段结构，Access / ID / Refresh Token，详解版 12 步登录流程。
