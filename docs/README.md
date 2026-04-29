# 学习档案 — Dotnet-Keycloak-Project

这个目录是从对话中提炼的章节笔记，按顺序阅读即可重现整个学习过程。每篇文件都是自包含的，不需要参考别的就能读懂。

## 阅读顺序

| 序 | 文件 | 内容 |
|---|---|---|
| 1 | [Introduction.md](Introduction.md) | 项目代码审视、学习目标确定、第 0 课（认证 vs 授权、为什么用 Keycloak） |
| 2 | [Lesson1-OAuth2-OIDC-JWT.md](Lesson1-OAuth2-OIDC-JWT.md) | 第 1 课：OAuth 2.0 / OIDC / JWT 基础，Token 类型，详解版 12 步登录流程，PKCE，JWKS |
| 3 | [Lesson2-KeycloakCoreModel.md](Lesson2-KeycloakCoreModel.md) | 第 2 课：Keycloak 是什么；核心模型 Realm / Client（Public vs Confidential）/ User / Role / Group / Service Account |
| 4 | [Lesson3-DockerDeployment.md](Lesson3-DockerDeployment.md) | 第 3 课：用 Docker Compose 部署 Keycloak + PostgreSQL，决策点、关键概念、常用命令 |
| 5 | [Lesson4-AdminConsole.md](Lesson4-AdminConsole.md) | 第 4 课（Phase A/B/C 已完成）：管理后台手工建 Realm / Roles / Clients / Users |
| 6 | [Strategy-PathChange.md](Strategy-PathChange.md) | 🆕 **学习路径变更**（2026-04-28）：因前端已加入，从原线性课程改为"前端先 → 后端后 → 联通 → 加授权"渐进路径 |
| 7 | [Lesson5-Web.md](Lesson5-Web.md) | 🆕 **第 5 课（Web）**：前端 OIDC + Keycloak 集成（进行中）— 6 个 Phase 覆盖登录、Token、路由、登出、刷新、排查 |
| — | [FrontendSetup.md](FrontendSetup.md) | 创建 React + TypeScript + Vite + OIDC 的前端骨架（Web/） |
| — | [Asides.md](Asides.md) | 几个重要的旁支问答：是否纯后端项目？JWKS 与 Token 的关系？Docker Desktop 里的 Compose 项目名是怎么来的？ |
| — | [Glossary.md](Glossary.md) | 全部术语按课时组织（合集，对照查阅） |

## 新课程路线图（2026-04-28 起执行）

| 新课 | 主题 | 状态 |
|---|---|---|
| **第 5 课（Web）** | 前端 OIDC + Keycloak 集成 — 6 Phase（替换占位符 / 解读 Token / 路由保护 / 登出 / 自动刷新 / 排查） | ⏭️ 进行中 |
| **第 6 课（Backend）** | 后端 JWT Bearer 验证 — `Microsoft.AspNetCore.Authentication.JwtBearer` 接入，保护第一个 endpoint，Postman 测 | 🔜 待进行 |
| **第 7 课** | 前后端联通 — 后端加 CORS，前端用 access_token 调后端，端到端跑通 | 🔜 待进行 |
| **第 8 课** | 基于角色的授权 — `[Authorize(Roles="admin")]`，rick/alice 走不同分支 | 🔜 待进行 |
| **第 9 课** | 刷新与登出（如第 5 课 D/E 没全覆盖时整合） | 🔜 待进行 |
| **第 10 课** | 生产化 — 关 Direct Access Grants、HTTPS、Audience Mapper、`start` 替代 `start-dev`、密钥轮换 | 🔜 待进行 |

> **决策详情和心智模型见 [Strategy-PathChange.md](Strategy-PathChange.md)；前端深入计划见 [Lesson5-Web.md](Lesson5-Web.md)。**

## 项目档案总入口

[../CLAUDE.md](../CLAUDE.md) 是项目的"档案室索引"，包含：
- 当前项目状态（代码 + Keycloak Realm 配置）
- 关键技术决策记录
- 完整术语表
- TODO 与未决问题
- 进度日志

本目录的笔记是**讲解过程**，CLAUDE.md 是**项目状态**。两者互补。
