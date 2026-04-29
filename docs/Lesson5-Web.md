# 第 5 课（Web）：前端 OIDC + Keycloak 集成

> **学习目标：** 把已经搭好骨架的 React 前端真正"通电" —— 配置 OIDC，跑通登录，解读 Token，理解 `react-oidc-context` / `oidc-client-ts` 在背后做了什么，学会处理登录 / 登出 / Token 过期 / 路由保护。

---

## 0. 这一课要解决什么

第 4 课结束时我们的状态：
- ✅ Keycloak 业务 Realm 配置好了（`dotnet-keycloak-demo` + 两个 Client + 两个用户）
- ✅ 前端骨架搭好了（[Web/](../Web/)，含 OIDC 库 + AuthProvider 包装）
- ❌ 前端没真正连上 Keycloak —— [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) 里全是占位符

这一课要补完最后一公里，让前端能：
1. 引导用户去 Keycloak 登录页
2. 接收 Keycloak 的回调
3. 拿到 3 种 Token 并显示
4. 让用户登出
5. 处理 Token 过期自动续

---

## 1. 大背景：前端在 OIDC 流程里的位置

回顾第 1 课的 4 个 OAuth 角色：

| 角色 | 谁来扮演 |
|---|---|
| Authorization Server | Keycloak |
| Resource Owner | 用户（浏览器使用者） |
| Resource Server | .NET API（第 6 课接入） |
| **Client** | **我们的 React 前端 = `web-spa`** |

**前端是 OAuth 体系里的 Client**，它的职责：

```
┌──────────────────────────────────────────────────────┐
│                 React 前端的工作                      │
├──────────────────────────────────────────────────────┤
│ 1. 引导用户去 Keycloak 登录                          │
│ 2. 接收 Keycloak 回调的 Authorization Code           │
│ 3. 用 Code + PKCE code_verifier 换 Token             │
│ 4. 存储 Token（localStorage / sessionStorage）       │
│ 5. 调 API 时带上 Access Token                        │
│ 6. Token 过期时用 Refresh Token 自动续               │
│ 7. 用户点登出时通知 Keycloak                         │
└──────────────────────────────────────────────────────┘
```

`react-oidc-context` + `oidc-client-ts` 就是替我们做这些机械工作的库：

| 库 | 角色 | 做什么 |
|---|---|---|
| `oidc-client-ts` | 底层 | 真正实现 OAuth/OIDC 协议（生成 PKCE、构造 URL、换 Token、存储、自动刷新） |
| `react-oidc-context` | 上层 | React Hook 封装；提供 `<AuthProvider>` 和 `useAuth()` |

---

## 2. Web/ 目录现状回顾

[Web/](../Web/) 里和 OIDC 相关的 3 个文件：

### A. [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) — OIDC 配置
```typescript
const KEYCLOAK_BASE_URL = 'http://localhost:8080'
const KEYCLOAK_REALM = 'REPLACE_WITH_REALM_NAME'      ← Phase A 要改
const KEYCLOAK_CLIENT_ID = 'REPLACE_WITH_CLIENT_ID'   ← Phase A 要改

export const oidcConfig: AuthProviderProps = {
  authority: `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_REALM}`,
  client_id: KEYCLOAK_CLIENT_ID,
  redirect_uri: `${window.location.origin}/callback`,
  post_logout_redirect_uri: window.location.origin,
  response_type: 'code',
  scope: 'openid profile email',
  userStore: new WebStorageStateStore({ store: window.localStorage }),
  onSigninCallback: () => {
    window.history.replaceState({}, document.title, window.location.pathname)
  },
}
```

### B. [Web/src/main.tsx](../Web/src/main.tsx) — 入口包裹
```typescript
<AuthProvider {...oidcConfig}>
  <App />
</AuthProvider>
```

`<AuthProvider>` 是 React Context Provider，App 内任何组件都能用 `useAuth()` Hook。

### C. [Web/src/App.tsx](../Web/src/App.tsx) — 演示 UI
处理 `useAuth()` 的 4 种状态：`isLoading` / `error` / `isAuthenticated` / 未登录。

---

## 3. Phase A：替换占位符 + 跑通登录

### 概念：`authority` 和 `client_id` 是什么

回顾第 1 课的"OAuth 端点速查表"：

| 字段 | 值 | 含义 |
|---|---|---|
| `authority` | `http://localhost:8080/realms/dotnet-keycloak-demo` | Realm 的根 URL；`oidc-client-ts` 会自动追加 `/.well-known/openid-configuration` 做 OIDC Discovery，自动找到 auth/token/jwks 端点 |
| `client_id` | `web-spa` | 这个前端在 Keycloak 里注册的 Client ID（第 4 课 Phase B 创建的那个） |
| `redirect_uri` | `http://localhost:5173/callback` | 登录成功后 Keycloak 跳回的 URL（必须和 Keycloak Client 配置里的 Valid Redirect URIs 匹配） |
| `response_type: 'code'` | 固定 | 走 Authorization Code Flow（第 1 课 12 步那套） |
| `scope: 'openid profile email'` | 固定 | 要哪些信息 — `openid` 是 OIDC 必需，`profile` 让 ID Token 带 username 等，`email` 带邮箱 |

### 替换内容

```typescript
// 改前
const KEYCLOAK_REALM = 'REPLACE_WITH_REALM_NAME'
const KEYCLOAK_CLIENT_ID = 'REPLACE_WITH_CLIENT_ID'

// 改后
const KEYCLOAK_REALM = 'dotnet-keycloak-demo'
const KEYCLOAK_CLIENT_ID = 'web-spa'
```

### 启动前端

```bash
cd Web
npm run dev
```

Vite 默认会启动在 `http://localhost:5173`。

### 验证：浏览器测端到端流程

1. 访问 `http://localhost:5173` —— 应该看到 "Dotnet-Keycloak-Project — Web" 标题，"Sign in with Keycloak" 按钮
2. 点登录按钮 —— 浏览器跳转到 Keycloak 登录页（URL 变成 `localhost:8080/realms/dotnet-keycloak-demo/protocol/openid-connect/auth?...`）
3. 输入 `rick / Test1234!`
4. Keycloak 验证后跳回 `localhost:5173` —— 浏览器 URL 上短暂出现 `?code=...&state=...`，然后被 `onSigninCallback` 清掉
5. 页面渲染："Hello, rick 👋" + ID Token Claims + Access Token 片段 + 登出按钮

### 验收清单

- [ ] `profile.preferred_username === "rick"`
- [ ] `profile.email === "rick@example.com"`
- [ ] `access_token` 非空且以 `eyJ` 开头（Base64 的 JWT 头）
- [ ] 把 access_token 复制到 [jwt.io](https://jwt.io) 解码：
  - [ ] `iss` = `http://localhost:8080/realms/dotnet-keycloak-demo`
  - [ ] `aud` 包含 `account` 或 `web-spa`
  - [ ] `realm_access.roles` 数组里有 `"admin"`
  - [ ] `preferred_username` = `"rick"`

---

## 4. Phase B：解读 Token，对照第 1 课的 12 步流程（待执行）

执行计划：
- 把 `access_token` 和 `id_token` 拷出来用 [jwt.io](https://jwt.io) 解码
- 一段一段对照 Header / Payload / Signature
- 找出第 1 课提过的所有 Claim：`iss` / `aud` / `exp` / `kid` / `realm_access.roles`
- 比较 access_token 和 id_token 的差异
- 用浏览器 DevTools Network 面板观察实际的 HTTP 请求 —— 看到 `/auth?...` 跳转、`/token` 后通道交换、`/certs` 拉公钥

---

## 5. Phase C：路由保护（受保护路由）（待执行）

执行计划：
- 引入 `react-router-dom`
- 加几个页面：`/` (公开), `/profile` (需登录), `/admin` (需 admin 角色)
- 实现 `<RequireAuth>` 组件，检查 `auth.isAuthenticated` 决定跳转或渲染
- 实现 `<RequireRole role="admin">` 组件，检查 token 里的 role
- 演示未登录访问 `/profile` 时自动重定向到登录页，登录后回来

---

## 6. Phase D：登出流程（待执行）

执行计划：
- 解读 `auth.signoutRedirect()` 在做什么
- 看 Keycloak 的 logout endpoint：`/realms/.../protocol/openid-connect/logout`
- 处理 `post_logout_redirect_uri`
- 测：点登出 → 跳到 Keycloak 登出页 → 回到首页（匿名状态）
- 边缘情况：单点登出（SSO logout）

---

## 7. Phase E：Token 自动刷新（待执行）

执行计划：
- 在 Keycloak 把 Access Token TTL 改成 1 分钟（让我们能快速看到过期）
- 观察 `oidc-client-ts` 自动用 Refresh Token 续签的过程
- 看 `accessTokenExpiringNotificationTimeInSeconds` 配置
- 看 user-loaded / silent-renew 事件

---

## 8. Phase F：常见问题排查

| 现象 | 可能原因 | 排查 |
|---|---|---|
| 登录后白屏 / 卡 loading | redirect_uri 不匹配 | 看浏览器 URL，是不是停在 `/callback?error=...`；Keycloak Client 配置里 Valid Redirect URIs 是不是 `http://localhost:5173/*` |
| 浏览器跳转 Keycloak 后报 "Invalid client" | client_id 拼错 | authConfig.ts 的 KEYCLOAK_CLIENT_ID 必须和 Keycloak 里的 Client ID 完全一致 |
| `onSigninCallback` 之后页面没刷新 | localStorage 状态没清 | 浏览器 DevTools → Application → Local Storage 看看 `oidc.user:...` 这个 key 在不在 |
| CORS 错误 | Web Origins 没配 | Keycloak `web-spa` Client 的 Web origins 必须包含 `http://localhost:5173` |
| 一直跳到 "Update password" 页面 | 用户的 Required Actions 没清 | Keycloak 后台找到该用户，Details Tab 把 Required user actions 清空 |

---

## 9. 最终交付物（这一课结束时）

完成所有 Phase 后你会拥有：
- 一个完全可用的前端 OIDC 客户端
- 路由级权限控制能力
- 完整的登录/登出/Token 过期处理
- 对 OIDC 的具象理解：能在浏览器里看到第 1 课讲的每一个抽象概念

下一课（第 6 课）我们就转向后端，给 .NET API 加上 JwtBearer 验证，让前端的 access_token 能调通后端。
