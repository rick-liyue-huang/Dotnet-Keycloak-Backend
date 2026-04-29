# 第 3 课：用 Docker 部署 Keycloak

## 0. 我们要解决什么问题

让 Keycloak **跑在你的 Mac 上**，并且：

- ✅ **不污染本机** —— 不装 Java、不装 Keycloak 二进制，全在容器里
- ✅ **数据持久化** —— 容器重启、删除、重建，配置和用户数据**都不丢**
- ✅ **一键启停** —— `docker compose up` / `down`
- ✅ **接近生产架构** —— 用 PostgreSQL 数据库（不用 H2 内存版），让你以后部署时心中有数

最终架构：

```
┌─────────────────────────────────────────┐
│  你的 Mac                                │
│                                         │
│   ┌──────────────┐    ┌───────────────┐ │
│   │  Keycloak    │───►│  PostgreSQL   │ │
│   │  容器        │    │  容器          │ │
│   │ (端口 8080)   │    │ (端口 5432)   │ │
│   └──────────────┘    └───────────────┘ │
│         ↑                     ↓         │
│         │              [docker volume]   │
│  浏览器访问                持久化存储     │
└─────────────────────────────────────────┘
```

---

## 1. 5 个决策点（写文件之前先讲清）

### 决策 1：Keycloak 镜像版本

**镜像源：** `quay.io/keycloak/keycloak`（Red Hat 官方仓库）

| 选项 | 优点 | 缺点 |
|---|---|---|
| `latest` | 永远最新 | 不可重现，下次拉可能版本变了 |
| 固定版本如 `26.0` | 可重现，学习/调试稳定 | 要手动升级 |

**👉 选择：固定到 `26.0`**

### 决策 2：用什么数据库

| 选项 | 优点 | 缺点 |
|---|---|---|
| **H2 内存版**（默认） | 0 配置 | 容器一停**全丢**，**绝对不行** |
| **H2 文件版** | 配置简单，挂个 volume 就持久化 | 不是生产方案，不能多实例 |
| **PostgreSQL**（独立容器） | 接近生产、性能好、行业标准 | 多一个容器，多一点配置 |

**👉 选择：PostgreSQL**

### 决策 3：启动模式 — `start-dev` vs `start`

| 模式 | 用途 | 区别 |
|---|---|---|
| `start-dev` | **开发** | 自动启用 HTTP（不强制 HTTPS）、hostname 不严格、允许 `localhost`、跳过部分启动检查 |
| `start` | **生产** | 强制 HTTPS、必须配置 hostname、启动慢但严格 |

**👉 选择：`start-dev`**

⚠️ **铁律：`start-dev` 永远不要在生产用。**

### 决策 4：管理员账号密码（**首次启动专用**）

```yaml
KC_BOOTSTRAP_ADMIN_USERNAME: admin
KC_BOOTSTRAP_ADMIN_PASSWORD: admin
```

**👉 选择：开发期就用 `admin` / `admin`**

⚠️ **关键认知：**
- 这两个变量**只在数据库里没有任何 admin 时才生效**（首次启动）
- 之后改密码、加管理员都要在管理后台操作
- 这账号属于 **`master` Realm** —— 业务用户不要放 master

### 决策 5：端口

Keycloak 默认 HTTP 端口是 **8080**。

```bash
lsof -i :8080  # 检查 8080 有没有被占用
```

**👉 选择：用 8080**

---

## 2. 文件位置

```
Dotnet-Keycloak-Project/
├── API/
├── Web/
├── docker-compose.yml      ← 放在根目录
├── CLAUDE.md
└── ...
```

放根目录是因为它**协调整个项目的基础设施**，不属于 API 也不属于 Web。

---

## 3. 完整 docker-compose.yml

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: kc-postgres
    environment:
      POSTGRES_DB: keycloak
      POSTGRES_USER: keycloak
      POSTGRES_PASSWORD: keycloak_dev_pwd
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - keycloak-net
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U keycloak -d keycloak"]
      interval: 5s
      timeout: 3s
      retries: 10

  keycloak:
    image: quay.io/keycloak/keycloak:26.0
    container_name: keycloak
    command: start-dev
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://postgres:5432/keycloak
      KC_DB_USERNAME: keycloak
      KC_DB_PASSWORD: keycloak_dev_pwd
      KC_HEALTH_ENABLED: 'true'
      KC_HOSTNAME: localhost
    ports:
      - "8080:8080"
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - keycloak-net
    restart: unless-stopped

volumes:
  postgres_data:

networks:
  keycloak-net:
```

---

## 4. 关键概念逐项解释

### A. `services` — 每个 service 就是一个容器

`services` 下定义了 2 个：`postgres` 和 `keycloak`。**每个 service 在容器内网中可以直接用服务名互访**（这就是为什么 `KC_DB_URL` 里写的是 `postgresql://postgres:5432/...` —— 那个 `postgres` 是上面 service 的名字，不是 IP）。

### B. `volumes` — 数据持久化的关键

```yaml
volumes:
  - postgres_data:/var/lib/postgresql/data
```

**含义：** 把容器内的 `/var/lib/postgresql/data`（Postgres 实际存数据的地方）挂载到一个叫 `postgres_data` 的 **named volume** 上。

**好处：**
- 容器删了，volume 还在 → 数据还在
- 下次重建容器，重新挂这个 volume → 数据恢复
- volume 由 Docker 自己管理路径

### C. `networks` — 容器之间怎么通信

我们建了一个自定义网络 `keycloak-net`，两个容器都加入。**好处：**
- 服务名直接当主机名用（`keycloak` 能 ping 通 `postgres`）
- 隔离性更好

### D. `ports` 和"内/外"两个端口

```yaml
ports:
  - "8080:8080"    # 左边是本机端口，右边是容器端口
```

如果你的 8080 被占了，比如想用 8888，改成 `"8888:8080"`，Keycloak 就用 `http://localhost:8888` 访问（**容器里还是 8080，外面用 8888**）。

### E. `healthcheck` + `depends_on: condition: service_healthy`

让 Keycloak 等到 Postgres `healthy` 才启动，避免 race。

---

## 5. 启动并验证

```bash
docker compose up -d
```

**预期日志（关键行）：**
```
keycloak  | Keycloak 26.0.8 on JVM (powered by Quarkus 3.15.1)
          | started in 7.630s. Listening on: http://0.0.0.0:8080.
          | Management interface listening on http://0.0.0.0:9000.
```

**验证可达性：**

```bash
docker compose ps
```

应该看到 `kc-postgres`（Up healthy）和 `keycloak`（Up）。

```bash
curl -s http://localhost:8080/realms/master/.well-known/openid-configuration | head -c 200
```

返回 OIDC discovery JSON 即代表成功。

**浏览器访问：** [http://localhost:8080](http://localhost:8080) → Administration Console → 用 `admin/admin` 登录。

---

## 6. 常用命令速查

```bash
# 启动 / 停止（数据保留）
docker compose up -d                       # 启动并放后台
docker compose down                        # 停掉并删容器（volume 不删 → 数据保留）

# 查看状态
docker compose ps                          # 看两个容器状态
docker compose logs -f keycloak            # 跟踪 Keycloak 日志（Ctrl+C 退出）
docker compose logs -f postgres            # 跟踪 Postgres 日志

# 重启（应用配置改动）
docker compose restart keycloak            # 改了 compose 文件后 restart 单个服务
docker compose up -d --force-recreate keycloak   # 强制重建容器

# 进容器排查
docker exec -it keycloak bash              # 进 Keycloak 容器
docker exec -it kc-postgres psql -U keycloak -d keycloak   # 进 Postgres 数据库

# 完全清空（⚠️ 删 volume，所有 Realm/Client/User 全没）
docker compose down -v

# 验证 Keycloak 起来了
curl -s http://localhost:8080/realms/master/.well-known/openid-configuration | head -c 200
```

---

## 7. 几个会困惑的小问题

### Q：Docker Desktop 里出现了一个 "dotnet-keycloak-project" 条目，我没定义这个名字啊？
A：那是 **Compose 项目名**，默认取所在目录名（小写）。详细解释见 [Asides.md](Asides.md)。

### Q：Keycloak 容器里的 9000 端口是干嘛的？
A：Keycloak 26 把健康检查和 metrics 拆到独立端口 9000，本项目没对外映射所以仅容器内可访问。

### Q：要换 Postgres 16 为别的版本？
A：改镜像 tag 即可（如 `postgres:15-alpine`）。但**别在已有数据的 volume 上跨大版本**，会破坏数据。

---

## 本课产生的术语

- **Docker Compose** — 用一个 YAML 文件描述多容器应用的工具
- **Service（Compose 概念）** — Compose 文件里每个 service = 一个容器
- **Named volume** — Docker 自己管路径的持久化卷
- **Bridge network（自定义）** — Compose 的自定义桥接网络
- **Healthcheck** — Compose service 健康探针
- **`start-dev` vs `start`** — Keycloak 两种启动模式
- **Bootstrap Admin** — Keycloak 26 用 `KC_BOOTSTRAP_ADMIN_USERNAME` / `KC_BOOTSTRAP_ADMIN_PASSWORD` 环境变量首次创建超管
- **`KC_*` 环境变量** — Keycloak 26 配置统一前缀
- **OIDC Discovery 端点** — `/realms/{realm}/.well-known/openid-configuration`
- **Keycloak 管理接口（端口 9000）** — Keycloak 26 把健康检查和 metrics 拆到独立端口
- **Compose 项目名（Project / Stack）** — Compose 把一组互相关联的资源绑在一起的标识；默认取所在目录名

---

## 下一课

➡️ [Lesson4-AdminConsole.md](Lesson4-AdminConsole.md)：登入管理后台，手工创建业务 Realm + Clients + Users + Roles。
