# 学习路径变更 — 从"原线性课程"到"前端先 → 后端后"

> **决策日期：** 2026-04-28
> **触发：** 学习者在第 4 课 Phase A/B/C 完成后，主动提出"我已经加入了 React 前端，那么从哪入手代码方便我学习完整的 Keycloak 和 OIDC 前后端联动？"

---

## 1. 为什么要重新规划

### 现状盘点

```
┌─────────────────────────────────────────────────────────┐
│ Keycloak (Docker)                                        │
│   Realm: dotnet-keycloak-demo                            │
│   Clients: web-spa(Public+Std flow+DAG) / dotnet-api    │
│   Users: rick(admin), alice(user)                        │
└─────────────────────────────────────────────────────────┘
        ▲                                  ▲
        │                                  │
┌───────┴────────┐                ┌────────┴──────────┐
│  React 前端 ✅  │                │  .NET 10 API ❌   │
│  Web/          │                │  API/             │
│  - oidc 库装好 │                │  - 仅 Hello World │
│  - 占位符没替换 │                │  - 没认证          │
└────────────────┘                └───────────────────┘
```

**两端都是"半成品"**：前端配好了 OIDC 框架但不知道连哪个 Realm；后端就是个 Hello World，啥认证都没有。

### 原计划的问题

原 Lesson 4 Phase D 是"用 curl 拿 Token 验证"，因为当时**没有真前端**，curl 是模拟客户端的唯一方法。

但现在前端已经搭好（[FrontendSetup.md](FrontendSetup.md)），用 curl 验证 Realm 配置就**有些迂回**了 —— 我们有真前端，让它跑就行。

---

## 2. 三条可选入手路径

| 路径 | 怎么走 | 优 | 劣 |
|---|---|---|---|
| **A. 前端先打通** | 先填 authConfig 占位符 → 浏览器里跑通登录 → 再做后端 | 视觉反馈快；登录跑通就证明 Realm 配置全对；一次只调一边 | 没法验证后端 token 校验逻辑 |
| **B. 后端先打通** | 先给 .NET 装 JwtBearer → 用 Postman ROPC 拿 token 测 → 再做前端 | 后端是验签核心，先吃硬骨头；Postman 测试可重复 | 没 UI 反馈，抽象；前端再做时很可能 CORS 出问题再回头 |
| **C. 平行推进** | 同时改两边，每边做一点点 | 两边一起进步 | 学习者注意力分散，调试变量多，初学最不推荐 |

---

## 3. 选定路径：**A. 前端先 → 后端后 → 联通 → 加授权**

### 主要理由

1. **配置体检最快** —— Keycloak 的 Realm/Client 配置是"一个字符不对就崩"的高危区（Redirect URI / Web Origins / Scope / Audience）。用浏览器跑一次完整登录，是**最快的配置体检**，跑通了就证明 Keycloak 这一坨基础设施全对。

2. **抽象→具象的最佳时机** —— 第 1 课讲了那么多抽象概念（JWT、Authorization Code、PKCE、Front/Back-channel）。**亲眼看到 Token 流过来、claims 渲染在页面上**，能让所有抽象瞬间具象化。

3. **变量隔离原则** —— 一次只动一边的代码，调试时减少未知变量。
   - 前端能登录但没法调 API ✅ 那就是 Realm 配置对了，问题在后端
   - 前端能登录、后端能验 token，但前端拿不到数据 ❌ 那就是 CORS 或 token 传输问题
   - 用变量隔离能精准定位

### 为什么不是 B（后端先）

后端首先用 Postman ROPC 测 token 验证，再去做前端时容易遇到：
- CORS 报错（后端没配跨域）
- Token 来源不一致（Postman 模拟的请求 vs 真前端发的请求 header 可能差异）
- 仍然要回头验证 Realm 配置（前端刷登录页才知道 redirect URI 配错没）

绕远路。

---

## 4. 新课程路线图（替代原 Lesson 4 Phase D 起的所有课）

| 新课 | 主题 | 主要动作 | 验证方式 |
|---|---|---|---|
| **第 4 课收尾**（替代 Phase D） | **前端跑通登录** | 替换 [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) 占位符 → `npm run dev` | 浏览器跳转 Keycloak 登录 → 看到 ID Token Claims 渲染在页面上 |
| **第 5 课** | **后端 JWT Bearer 验证** | API 加 `Microsoft.AspNetCore.Authentication.JwtBearer`，配 Authority + Audience；保护一个新 endpoint `/api/whoami` | Postman + Direct Access Grants 拿 token，调 endpoint，看 200/401 |
| **第 6 课** | **前后端联通** | 后端加 CORS；前端用 `auth.user.access_token` 调 `/api/whoami` | 浏览器登录后，页面显示后端返回的"who am I" |
| **第 7 课** | **基于角色的授权** | 后端加新 endpoint `/api/admin-only`，加 `[Authorize(Roles="admin")]` | 前端用 rick(admin) 调成功；alice(user) 收 403 |
| **第 8 课** | **刷新与登出** | Refresh Token 过期处理；前端登出回到匿名状态；Token 中各 Claim 完整解析 | 改短 Access Token TTL 后等过期，看自动刷新；点登出回首页 |
| **第 9 课** | **生产化** | 关 Direct Access Grants；HTTPS；密钥轮换；Audience Mapper；生产 Keycloak 部署模式（`start` 替代 `start-dev`） | 切到 production profile 跑通 |

---

## 5. 这条路径的"心智模型"

每课都会经历这三步：

1. **概念**（这一步要解决什么问题？为什么之前没解决？）
2. **代码 / 配置**（最少行数，单一变量改动）
3. **亲眼验证**（点一下 / curl 一下，看到差异）

**你永远只在动一边的代码**（前端、后端、或 Keycloak），从不**同时改两边** —— 这是减少调试痛苦的关键。

---

## 6. 影响范围

### 仍然有效的部分
- ✅ Lesson 0~3 全部内容不变
- ✅ Lesson 4 Phase A/B/C 内容不变（[Lesson4-AdminConsole.md](Lesson4-AdminConsole.md)）
- ✅ Realm `dotnet-keycloak-demo`、Clients、Users、Roles 都不动

### 替代的部分
- ❌ Lesson 4 原 Phase D（curl 拿 Token）— **不做了**，被"前端跑通登录"替代
- ❌ 原 Lesson 8（"进阶：Policy / Resource-based 授权 / Refresh Token / 生产注意事项"打包课）— **拆成**新 Lesson 7、8、9

### 新增的部分
- 🆕 第 6 课"前后端联通"（CORS + 真实跨进程调用）
- 🆕 第 9 课"生产化"独立成章

---

## 7. 下一步

按本路径执行第 4 课收尾：
1. 替换 [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) 里的两个占位符
2. `cd Web && npm run dev`
3. 浏览器访问 `http://localhost:5173`
4. 点 "Sign in with Keycloak" → Keycloak 页登入 rick/Test1234! → 回到前端看到 Claims

执行完会有一个独立文档 `Lesson4-FrontendLogin.md` 记录详细过程。
