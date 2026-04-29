# 前端骨架搭建 — React + TypeScript + Vite + OIDC

## 背景：在纯后端项目里加前端的取舍

最初定位是 **Dotnet-Keycloak-Backend**（纯后端项目），但学习者主动要求加一个 React + TS 的前端骨架，方便日后端到端联调。**当时只是创建骨架，不接通后端**。

> "你只是需要创建出来就可以，以后我再告诉你如何的和后端联系。"

---

## 决策

### 位置选择

项目根已有 [API/](../API/) 文件夹（PascalCase），前端放在并列的 `Web/` 目录下，保持命名一致：

```
Dotnet-Keycloak-Project/
├── API/          ← 后端
├── Web/          ← 新建：React 前端
├── CLAUDE.md
└── ...
```

### 技术栈

- **Vite 8** —— 现代 React 项目标准脚手架（CRA 已废弃）
- **React 19** + **TypeScript 6**
- **`react-oidc-context`** + **`oidc-client-ts`** —— OIDC 集成的标准组合
  - `oidc-client-ts` —— 底层协议实现
  - `react-oidc-context` —— React Hook 封装层

---

## 创建步骤

### 1. Scaffold Vite + React + TS

```bash
npm create vite@latest Web -- --template react-ts --yes
cd Web
npm install
```

### 2. 安装 OIDC 依赖

```bash
npm install oidc-client-ts react-oidc-context
```

最终 [Web/package.json](../Web/package.json) 关键依赖：

```json
{
  "dependencies": {
    "oidc-client-ts": "^3.5.0",
    "react": "^19.2.5",
    "react-dom": "^19.2.5",
    "react-oidc-context": "^3.3.1"
  }
}
```

---

## 三个核心文件

### A. [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) — OIDC 配置

```typescript
import type { AuthProviderProps } from 'react-oidc-context'
import { WebStorageStateStore } from 'oidc-client-ts'

// TODO: 等第 4 课在 Keycloak 里创建好 Realm 和 Client 后，把这里的占位符替换成真实值。
const KEYCLOAK_BASE_URL = 'http://localhost:8080'
const KEYCLOAK_REALM = 'REPLACE_WITH_REALM_NAME'
const KEYCLOAK_CLIENT_ID = 'REPLACE_WITH_CLIENT_ID'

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

**关键配置：**
- `authority` = Keycloak Realm 的 URL，`oidc-client-ts` 会自动追加 `.well-known/openid-configuration` 做 OIDC Discovery
- `redirect_uri` 用 `window.location.origin + '/callback'` 自适应当前 origin
- `response_type: 'code'` 显式选 Authorization Code Flow
- `userStore` 用 localStorage 暂存（学习用，生产建议更安全的方案）
- `onSigninCallback` 在登录回调处理完后清掉 URL 上的 `?code=...&state=...` 参数

### B. [Web/src/main.tsx](../Web/src/main.tsx) — AuthProvider 包裹

```typescript
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from 'react-oidc-context'
import './index.css'
import App from './App.tsx'
import { oidcConfig } from './auth/authConfig.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider {...oidcConfig}>
      <App />
    </AuthProvider>
  </StrictMode>,
)
```

`<AuthProvider>` 是 `react-oidc-context` 提供的 Context Provider，在它内部任何组件都能用 `useAuth()` Hook 拿到登录状态。

### C. [Web/src/App.tsx](../Web/src/App.tsx) — 演示 4 种状态

```typescript
import { useAuth } from 'react-oidc-context'
import './App.css'

function App() {
  const auth = useAuth()

  if (auth.isLoading) {
    return <div style={{ padding: 24 }}>Loading...</div>
  }

  if (auth.error) {
    return (
      <div style={{ padding: 24, color: 'crimson' }}>
        <h2>Authentication error</h2>
        <pre>{auth.error.message}</pre>
      </div>
    )
  }

  if (auth.isAuthenticated) {
    const profile = auth.user?.profile
    return (
      <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
        <h1>Hello, {profile?.preferred_username ?? profile?.name ?? 'user'} 👋</h1>
        <p>You are signed in via Keycloak.</p>

        <h3>ID Token claims</h3>
        <pre style={{ background: '#f4f4f4', padding: 12, borderRadius: 6 }}>
          {JSON.stringify(profile, null, 2)}
        </pre>

        <h3>Access token (truncated)</h3>
        <pre style={{ background: '#f4f4f4', padding: 12, borderRadius: 6 }}>
          {auth.user?.access_token?.slice(0, 60)}...
        </pre>

        <button onClick={() => void auth.signoutRedirect()}>Sign out</button>
      </div>
    )
  }

  return (
    <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Dotnet-Keycloak-Project — Web</h1>
      <p>You are not signed in.</p>
      <button onClick={() => void auth.signinRedirect()}>Sign in with Keycloak</button>
    </div>
  )
}

export default App
```

`useAuth()` Hook 返回的对象覆盖 4 种状态：
1. `isLoading` —— 还在加载（比如刚回调正在换 Token）
2. `error` —— 出错
3. `isAuthenticated` —— 已登录（显示用户信息和 Token 片段）
4. 都不是 —— 未登录（显示登录按钮）

---

## 验证

```bash
cd Web
npx tsc -b      # TypeScript 编译检查 → exit=0 通过
npm run dev     # 启动开发服务器 (http://localhost:5173)
```

**未配置真实 Keycloak Realm 之前**，点 "Sign in with Keycloak" 会跳到 `http://localhost:8080/realms/REPLACE_WITH_REALM_NAME/...` 然后报 404 —— 这是预期的。

---

## 后续 TODO（第 4 课完成后做）

把 [Web/src/auth/authConfig.ts](../Web/src/auth/authConfig.ts) 里的占位符改成真实值：
- `REPLACE_WITH_REALM_NAME` → `dotnet-keycloak-demo`
- `REPLACE_WITH_CLIENT_ID` → `web-spa`

并在 Keycloak 的 `web-spa` Client 配置里把 `http://localhost:5173/*` 加到 Valid Redirect URIs（这一步在 [Lesson4-AdminConsole.md](Lesson4-AdminConsole.md) 已完成）。

---

## 相关决策记录

| 决策 | 选择 | 原因 |
|---|---|---|
| 前端框架 | React 19 + TypeScript（Vite） | 用户指定；Vite 是当前 React 项目主流脚手架 |
| 前端 OIDC 库 | `react-oidc-context` + `oidc-client-ts` | 用户指定；上层 Hook 封装 + 底层协议实现 |
| 前端目录 | `Web/` | 与 `API/` 保持 PascalCase 一致 |
| 占位符策略 | 用 `REPLACE_WITH_*` 字符串 | 第 4 课完成后批量替换 |
