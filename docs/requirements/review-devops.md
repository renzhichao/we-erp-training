# WE-ERP DevOps 架构评审报告

> 评审人: DevOps Architect | 评审日期: 2026-05-25 | 文档版本: v1.0
> 评审范围: business-requirements.md, architecture-requirements.md, data-analytics-requirements.md, erp-gap-analysis.md

---

## 评审总览

| 统计项 | 数量 |
|--------|------|
| BLOCKER | 4 |
| CRITICAL | 7 |
| MAJOR | 9 |
| MINOR | 7 |
| **合计** | **27** |

### 总体评价

文档在技术架构设计和业务需求层面覆盖较为完整，但在生产部署就绪性、安全加固细节、可观测性具体实现、以及 CI/CD 完整度方面存在显著缺口。多个涉及生产安全的配置仍停留在"建议"或"待确认"状态，未形成可执行的约束。以下按评审维度逐一展开。

---

## 1. 部署架构评审

### BLOCKER

#### B-DEPLOY-001: Docker Compose 生产配置包含明文密码和硬编码凭证

**位置**: architecture-requirements.md Section 7.1

**问题**: docker-compose.yml 中数据库密码 `password`、MinIO 凭证 `minioadmin/minioadmin`、以及 Redis 无密码保护直接写在配置中。虽然 Section 7.3 提到使用 Docker Secrets 或云 KMS，但实际 compose 配置中并未使用 secrets 或环境变量引用。

**风险**: 凭证泄露导致数据库被未授权访问；Redis 无密码意味着任何能连接 Redis 端口的进程都可以执行任意命令（FLUSHALL、CONFIG 等）。

**修复建议**:
1. 所有凭证使用 `${VAR}` 语法引用环境变量，不在 compose 文件中出现明文值。
2. 生产环境使用 Docker Secrets 挂载敏感文件。
3. Redis 添加 `--requirepass` 配置。
4. PostgreSQL 使用 `POSTGRES_PASSWORD_FILE` 指向 secret 文件。
5. MinIO 凭证长度至少 8 位，包含大小写和特殊字符。

---

#### B-DEPLOY-002: 缺少数据库 Schema Migration 的回滚安全策略

**位置**: architecture-requirements.md Section 7.2, Appendix A

**问题**: CD Pipeline 中提到 `migration:run` 自动执行和 `migration:revert` 需人工确认，但未定义以下关键场景:
- 迁移失败时如何处理（部分迁移的数据库处于不一致状态）
- 破坏性迁移（如删列、改类型）的前置备份要求
- 迁移脚本的版本编号与 Git tag 的关联规则
- 生产迁移的灰度策略（先 staging 验证再 production 执行）

**风险**: 生产数据库迁移失败导致服务不可用，且无明确的恢复路径。附录 A 中的 15 个迁移脚本之间有强依赖关系（migration:004 的 materials 表依赖 migration:002 的 users 表作为 FK），任一步失败都会阻塞后续迁移。

**修复建议**:
1. 每个 CD 流程在执行迁移前自动创建数据库快照（pg_dump）。
2. 迁移脚本必须包含 `down()` 方法，且在 staging 环境验证回滚可行性。
3. 破坏性迁移必须分两个版本发布：先添加新结构，下一版本再移除旧结构。
4. 生产迁移增加人工审批门控（manual approval gate）。
5. 迁移脚本与 Git tag 绑定，确保可追溯。

---

### CRITICAL

#### C-DEPLOY-001: Docker Compose 生产环境缺少资源限制

**位置**: architecture-requirements.md Section 7.1

**问题**: 仅有 API 服务配置了 `memory: 512M` 限制。PostgreSQL、Redis、Nginx、MinIO 均未配置 `deploy.resources.limits`。在单机部署场景下，任何一个服务发生内存泄漏都会影响其他服务，可能导致整机 OOM。

**风险**: 单个服务失控消耗全部资源导致整机不可用。

**修复建议**: 为所有服务配置合理的资源限制:
- PostgreSQL: `memory: 1G`（数据量增长后需调整）
- Redis: `memory: 512M`（已通过 maxmemory 限制，但容器级别也需限制）
- Nginx: `memory: 128M`
- MinIO: `memory: 512M`

---

#### C-DEPLOY-002: 数据库持久化卷无备份策略与灾难恢复方案不完整

**位置**: architecture-requirements.md Section 7.1, data-analytics-requirements.md Section 6.3

**问题**:
1. docker-compose.yml 中 `pgdata` 使用 Docker named volume，但未配置卷备份机制。
2. data-analytics-requirements.md 中定义了备份策略（每日全量 + WAL 实时归档，RTO < 4h, RPO < 1h），但 architecture-requirements.md 的部署配置中未实现任何备份自动化。
3. 两份文档之间存在策略与实现的脱节：备份策略文档提到 `pg_dump 完整备份` 和 `WAL 归档`，但 docker-compose.yml 的 PostgreSQL 配置中没有设置 WAL 归档参数（`archive_mode = on`, `archive_command`）。
4. 文件存储（MinIO/OSS）的备份仅提到"周日备份 90 天"，未说明备份脚本的实现方式。

**风险**: 数据丢失无法恢复；RPO 目标 < 1h 在当前配置下无法达成（WAL 归档未启用）。

**修复建议**:
1. 在 PostgreSQL 配置中启用 WAL 归档，配置 `archive_command` 将 WAL 文件写入持久存储或 OSS。
2. 创建定时备份服务（CronJob 容器或外部脚本），执行 `pg_dump` 并上传到异地存储。
3. docker-compose.yml 增加 backup 服务的定义。
4. 在部署文档中明确备份恢复的演练频率（建议每季度一次）。
5. 将备份策略与部署配置对齐，确保所有声明的能力都有对应的实现。

---

#### C-DEPLOY-003: API 服务缺少健康检查端点和容器健康检查

**位置**: architecture-requirements.md Section 7.1

**问题**: PostgreSQL 和 Redis 配置了 healthcheck，但 API 服务（NestJS）没有配置 healthcheck。CD Pipeline 中提到 `curl /api/v1/health`，但 API 设计中没有定义 health 端点的实现规范。Nginx 也缺少健康检查。

**风险**: Docker 无法感知 API 进程健康状态，进程假死时不会触发自动重启。

**修复建议**:
1. API 服务添加 healthcheck:
   ```yaml
   api:
     healthcheck:
       test: ["CMD", "curl", "-f", "http://localhost:3000/api/v1/health"]
       interval: 30s
       timeout: 10s
       retries: 3
       start_period: 40s
   ```
2. 在 API 设计中明确 `/api/v1/health` 端点的实现要求（检查 DB 连接、Redis 连接、磁盘空间）。
3. API Dockerfile 使用 `HEALTHCHECK` 指令作为容器级健康检查。

---

#### C-DEPLOY-004: 环境配置管理缺少密钥轮转方案

**位置**: architecture-requirements.md Section 7.3

**问题**: 文档提到 JWT 使用 RS256 非对称加密，通过 Docker Secrets 注入密钥。但未定义:
- JWT 密钥对的轮转周期和流程
- 密钥轮转期间新旧密钥共存策略
- 数据库密码的轮转方式
- 云服务 AccessKey 的轮转机制

**风险**: 密钥长期不更换增加泄露后被长期利用的风险。

**修复建议**:
1. 制定密钥轮转计划，JWT 密钥至少每 90 天轮转一次。
2. JWT 验证支持多公钥（kid 头部标识），实现无缝轮转。
3. 数据库密码轮转通过 Ansible 或类似工具自动化。
4. 将密钥轮转纳入运维 SOP。

---

### MAJOR

#### M-DEPLOY-001: 端口暴露策略过于宽松

**位置**: architecture-requirements.md Section 7.1

**问题**: Nginx 暴露了 `80:80` 和 `443:443`。MinIO 暴露了 `9001:9001`（注释说仅开发环境，但配置未用 profile 区分）。PostgreSQL 和 Redis 虽然没有暴露端口，但文档未明确说明生产环境的网络隔离策略。

**修复建议**:
1. 使用 Docker Compose profiles 区分开发和生产配置。
2. 生产环境 Nginx 仅暴露 443（80 重定向到 443）。
3. MinIO 端口仅在 `dev` profile 中暴露。
4. 增加文档说明生产环境应使用云安全组/VPC 限制端口访问。

---

#### M-DEPLOY-002: 缺少日志持久化和轮转配置

**位置**: architecture-requirements.md Section 7.3

**问题**: 文档提到"日志持久化到文件 + 7 天轮转"，但 Docker Compose 配置中没有:
- 配置 Docker logging driver（建议使用 `json-file` 并设置 `max-size` 和 `max-file`）
- 定义应用日志的文件输出路径和 volume 挂载
- 说明日志聚合方案（ELK、Loki 或云日志服务）

**修复建议**:
1. 在 docker-compose.yml 全局或每个服务添加 logging 配置:
   ```yaml
   logging:
     driver: json-file
     options:
       max-size: "50m"
       max-file: "5"
   ```
2. 应用层日志同时输出到 stdout（Docker 采集）和文件（持久化）。
3. 明确日志聚合方案的选择和实施计划。

---

#### M-DEPLOY-003: 部署策略未定义零停机方案

**位置**: architecture-requirements.md Section 7.2

**问题**: CD Pipeline 定义为 `docker-compose pull && docker-compose up -d`，这是滚动重启策略，会导致短暂的服务中断。文档未定义蓝绿部署或滚动部署的具体实现。

**修复建议**:
1. 对于当前单机 Docker Compose 部署，接受短暂中断但确保:
   - 前端资源先于 API 部署（Nginx 挂载新构建产物后再更新 API）。
   - 数据库迁移先于 API 部署执行（且迁移需向后兼容）。
2. 在部署 SOP 中记录预计中断时间和维护窗口。
3. 如需零停机，考虑运行双 API 实例配合 Nginx upstream 逐一更新。

---

## 2. 安全性评审

### BLOCKER

#### B-SEC-001: CORS 配置未明确生产环境白名单

**位置**: architecture-requirements.md Section 2.3.3

**问题**: 文档仅提到"允许前端开发域名"和"生产环境限定 Origin"，但没有定义:
- 生产环境允许的 Origin 具体列表
- 是否允许携带凭证（credentials）
- CORS 预检请求的缓存时间
- 对 WebSocket 升级请求的处理

**风险**: CORS 配置不当可能导致跨站请求伪造（CSRF）或阻止合法的前端请求。

**修复建议**:
1. 明确 CORS 白名单配置项（如 `CORS_ORIGINS=https://erp.company.com,https://staging.we-erp.com`）。
2. 生产环境严格限定 `Access-Control-Allow-Origin`，不允许 `*`。
3. 明确 `Access-Control-Allow-Credentials: true` 仅在需要时启用。
4. 配置合理的 `Access-Control-Max-Age`（建议 86400 秒减少预检请求）。

---

#### B-SEC-002: 缺少 API 输入校验和注入防护的具体实现要求

**位置**: architecture-requirements.md Section 2.3.3

**问题**: 文档声称"OWASP Top 10 全覆盖"和"参数化查询防注入"，但缺少以下关键实现细节:
- SQL 注入防护仅依赖 TypeORM 参数化查询，未提及原始查询场景的防护要求
- XSS 防护未提及前端输出编码策略和 CSP（Content Security Policy）配置
- 文件上传缺少 MIME 类型校验、文件内容检测、以及上传路径遍历防护
- 导入功能（Excel 批量导入）缺少对恶意文件的防护（如 ZIP 炸弹、宏病毒）
- 报表导出缺少对大量数据请求的 DoS 防护

**风险**: 攻击者可通过构造恶意输入绕过应用层防护。

**修复建议**:
1. 明确禁止使用 TypeORM 的 `.query()` 方法拼接用户输入。
2. Nginx 配置 CSP 头: `Content-Security-Policy: default-src 'self'; script-src 'self'`.
3. 文件上传增加: MIME 类型白名单校验、文件头魔数检测、文件名 sanitize（去除路径分隔符）。
4. 上传文件存储到 MinIO/OSS 时使用 UUID 重命名，不使用原始文件名。
5. Excel 导入使用流式解析（防止大文件 OOM），限制单次导入行数上限。
6. 导出接口增加数据量上限（如单次最多导出 100,000 行），超出则异步任务处理。

---

### CRITICAL

#### C-SEC-001: JWT Access Token 携带完整权限列表存在安全风险

**位置**: architecture-requirements.md Section 3.1.1

**问题**: Access Token 的 payload 包含 `permissions: [...]`（完整权限列表）。对于 RBAC 模型中 100-300 条权限记录，这会导致:
1. Token 体积过大（可能超过 Cookie 大小限制或 HTTP 头建议大小）
2. 权限变更后最长需 15 分钟才生效（Access Token 自然过期）
3. 每次请求都传输大量权限数据，增加带宽消耗

**修复建议**:
1. Access Token 仅包含 `sub`（userId）、`orgId`、`roleId`、`iat`、`exp`。
2. 权限在 API 侧从 Redis 缓存读取（`permissions:user:{userId}`）。
3. 权限变更时主动失效 Redis 缓存并触发 Token 刷新。
4. 减少 Access Token 体积也有助于性能优化。

---

#### C-SEC-002: Refresh Token 存储在 httpOnly Cookie 但缺少 CSRF 防护

**位置**: architecture-requirements.md Section 3.1.1

**问题**: Refresh Token 存储在 httpOnly Cookie 中，`/auth/refresh` 接口通过 Cookie 自动携带。但文档未提及:
- CSRF Token 机制
- SameSite 属性配置
- `/auth/refresh` 是否验证来源（Referer/Origin 头）

**风险**: 攻击者可构造恶意页面触发 `/auth/refresh` 请求，获取新的 Access Token。

**修复建议**:
1. Cookie 设置 `SameSite=Strict` 或 `SameSite=Lax`。
2. `/auth/refresh` 端点验证请求的 Origin 或 Referer 头。
3. 或使用自定义请求头（如 `X-Requested-With`）+ CORS 预检来防止跨站请求。

---

#### C-SEC-003: RBAC 权限模型缺少提权风险防护

**位置**: architecture-requirements.md Section 3.1.2, business-requirements.md BR-SYS-002

**问题**:
1. 用户-角色关联是 N:N 关系，一个用户可拥有多个角色，权限取并集。未限制角色组合的合法性（如普通销售同时拥有"系统管理员"角色）。
2. 角色删除时仅检查"角色下无用户"，但未考虑权限变更的级联影响。
3. `data_scope: SELF_AND_SUB` 中的"下属"定义不明确（组织层级？汇报关系？），可能导致数据越权访问。
4. 管理员可修改自身角色和权限，缺少自修改限制。

**风险**: 不当的角色组合可能导致权限膨胀（privilege escalation）。

**修复建议**:
1. 增加角色互斥规则（如"系统管理员"与"销售顾问"不可同时赋予同一用户）。
2. 禁止用户修改自身角色和权限（需要其他管理员操作）。
3. 明确 `SELF_AND_SUB` 的"下属"定义，建议基于组织树层级关系。
4. 所有关键权限变更（角色分配、权限修改）增加二次确认和审计日志。

---

### MAJOR

#### M-SEC-001: 密码策略定义不够严格

**位置**: business-requirements.md BR-SYS-003

**问题**: 文档提到"密码强度校验"和"登录失败 N 次锁定"，但未定义:
- 密码复杂度要求（最小长度、大小写、数字、特殊字符）
- `N` 的具体值（架构文档中写的是 5 次，但业务需求文档未明确）
- 锁定后的解锁方式（自动解锁时间？管理员手动解锁？）
- 密码历史记录（防止重复使用最近 N 次密码）

**修复建议**:
1. 明确密码策略: 最少 8 位，包含大小写字母和数字。
2. 统一文档中的锁定阈值（建议 5 次失败锁定 30 分钟，与架构文档一致）。
3. 支持管理员手动解锁和自动解锁。
4. 保留最近 5 次密码历史，禁止重复使用。

---

#### M-SEC-002: 审计日志缺少防篡改机制

**位置**: business-requirements.md BR-SYS-004, data-analytics-requirements.md Section 6.4

**问题**: 文档声明"审计日志不可删除、不可修改"，但技术实现仅靠"纯追加表无 deleted_at 字段"。没有数据库级别的约束防止:
- 具有 PostgreSQL superuser 权限的用户直接修改 audit_logs 表
- 应用层 bug 导致的日志覆盖或误删

**修复建议**:
1. PostgreSQL 层面: 创建审计日志的 INSERT ONLY 级别策略（Row Security Policy）。
2. 限制应用数据库用户的权限（不应拥有 audit_logs 表的 UPDATE/DELETE 权限）。
3. 考虑对关键审计日志增加签名校验（如 HMAC）。
4. 定期将审计日志归档到只读存储（如 OSS 的 WORM 模式）。

---

## 3. 可观测性评审

### CRITICAL

#### C-OBS-001: 监控方案完全缺失

**位置**: architecture-requirements.md 全文

**问题**: 文档声称"可观测性"为系统质量属性之一，提到"结构化日志"、"请求 ID 透传"、"业务指标埋点"，但缺少以下关键实现:
- 无监控工具选型（Prometheus + Grafana？云监控？）
- 无告警规则定义（CPU > 80%、内存 > 90%、磁盘 > 85%、API P99 > 2s）
- 无告警通知渠道（邮件、钉钉、短信？）
- 无关键业务指标定义（订单创建失败率、库存扣减异常数、支付超时率）
- 无仪表盘监控配置（与业务仪表盘不同，此处指系统运行指标）

**风险**: 生产故障无法及时发现，平均检测时间（MTTD）不可控。

**修复建议**:
1. 选型 Prometheus + Grafana 作为基础监控方案（与现有 Docker Compose 部署兼容）。
2. 定义基础告警规则:
   - 基础设施: CPU > 80%/5min, Memory > 90%, Disk > 85%
   - 数据库: 连接数 > 80% 最大值, 复制延迟 > 10s, 慢查询 > 1s
   - API: P99 延迟 > 2s, 错误率 > 1%, 5xx 响应
   - 业务: 库存扣减失败率, 登录失败率激增, BullMQ 队列积压
3. 配置告警通知渠道（建议钉钉/飞书 Webhook）。
4. API 服务暴露 `/metrics` 端点（prom-client 库）。

---

#### C-OBS-002: 链路追踪方案未具体化

**位置**: architecture-requirements.md Section 1.1

**问题**: 文档提到"全链路请求追踪"和"请求 ID 透传"，但未定义:
- request_id 的生成方式（UUID？ULID？）
- request_id 的传递方式（HTTP 头 `X-Request-Id`？）
- 是否使用分布式追踪系统（Jaeger？OpenTelemetry？）
- 前端请求的 trace ID 如何与后端日志关联

**修复建议**:
1. 定义 request_id 使用 UUID v7（与主键一致），通过 `X-Request-Id` HTTP 头传递。
2. LoggerMiddleware 生成或透传 request_id，注入到所有后续日志。
3. NestJS 使用 NestJS OpenTelemetry 模块集成基础的 trace 能力。
4. 前端 Axios 拦截器从响应头获取 request_id，用于错误报告关联。

---

### MAJOR

#### M-OBS-001: 日志策略缺少结构化规范

**位置**: architecture-requirements.md Section 2.3.3

**问题**: 文档提到"结构化日志（JSON）"，但未定义日志格式规范:
- JSON 日志的字段集（timestamp, level, message, requestId, userId, module, ...）
- 日志级别使用规范（DEBUG/INFO/WARN/ERROR 各记录什么）
- 敏感信息脱敏规则（日志中不应包含密码、Token、完整手机号）

**修复建议**:
1. 定义 JSON 日志字段规范:
   ```json
   {
     "timestamp": "2026-05-25T10:00:00.000Z",
     "level": "INFO",
     "message": "Sale order created",
     "requestId": "uuid",
     "userId": "uuid",
     "module": "sale",
     "action": "create",
     "duration": 120,
     "meta": { "billNo": "XS202605250001" }
   }
   ```
2. 明确禁止在日志中输出: 密码、Token、完整银行卡号。
3. 手机号在日志中脱敏为 `138****1234` 格式。
4. 生产环境默认 INFO 级别，可通过 API 动态调整为 DEBUG（限时）。

---

#### M-OBS-002: 数据质量监控指标缺少实现方案

**位置**: data-analytics-requirements.md Section 4.5

**问题**: 文档定义了数据质量监控指标（必填字段完整率 >= 99.9%、单据编号唯一率 100% 等），但未说明:
- 监控指标如何采集（定时 SQL 查询？应用埋点？）
- 告警通知方式和升级流程
- 数据质量异常时的自动修复还是仅告警

**修复建议**:
1. 使用 BullMQ 定时任务每日执行数据质量检查 SQL。
2. 检查结果写入 `data_quality_reports` 表并推送告警。
3. 关键指标（唯一率 < 100%、库存一致性差异）触发即时告警。
4. 定义数据质量异常的处理 SOP。

---

## 4. CI/CD 与发布评审

### MAJOR

#### M-CICD-001: CI/CD 流程缺少测试覆盖要求

**位置**: architecture-requirements.md Section 7.2

**问题**: CI Pipeline 包含 `unit tests (jest --coverage)` 但未定义:
- 最低覆盖率要求（如整体 >= 70%，核心业务逻辑 >= 90%）
- E2E 测试策略（API 集成测试、前端 E2E 测试）
- 测试数据库的管理（使用 Docker PostgreSQL 容器？内存数据库？）
- 性能测试和压力测试计划

**修复建议**:
1. 定义覆盖率门控: 核心模块（库存扣减、金额计算、权限校验）>= 90%，整体 >= 70%。
2. CI 增加 API 集成测试阶段（使用 testcontainers 或 Docker Compose 启动依赖服务）。
3. 定义关键路径的 E2E 测试用例: 采购 -> 入库 -> 销售 -> 收款完整流程。
4. Phase 2 增加性能基准测试（k6 或 Artillery）。

---

#### M-CICD-002: 回滚方案不够具体

**位置**: architecture-requirements.md Section 7.2

**问题**: CD Pipeline 提到"失败自动回滚（docker-compose down，恢复上一版本镜像）"，但:
1. 未定义"失败"的判断标准（健康检查失败？错误率超标？人工确认？）
2. `docker-compose down` 会停止所有服务，不是回滚而是停服
3. 回滚时数据库迁移如何处理（新版迁移已执行，回滚 API 到旧版可能导致不兼容）
4. 缺少镜像版本标签策略（latest vs Git SHA vs 语义版本号）

**修复建议**:
1. 使用 Git SHA 作为镜像标签，保留最近 N 个版本用于回滚。
2. 回滚命令应为 `docker-compose up -d --force-recreate api:<previous-sha>`，而非 `down`。
3. 定义回滚决策流程: 健康检查失败 3 次 => 自动回滚 API；数据库不兼容 => 人工决策。
4. 镜像仓库保留策略: 最近 10 个版本不清理。

---

#### M-CICD-003: 缺少前端构建产物的缓存和 CDN 策略

**位置**: architecture-requirements.md Section 7.1, 7.3

**问题**: Nginx 直接挂载 `./web/dist` 目录提供静态资源服务，但:
1. 未定义前端构建产物的缓存策略（Cache-Control 头）
2. 未提及静态资源的 CDN 分发方案
3. 前端部署需要重新构建 Docker 镜像或手动复制 dist 目录
4. 缺少静态资源的 hash 文件名策略（防止浏览器缓存旧版本）

**修复建议**:
1. 前端构建配置文件名 hash（Vite/CRA 默认支持）。
2. Nginx 配置: HTML 文件 `no-cache`，JS/CSS/图片 `max-age=31536000, immutable`。
3. 生产环境考虑使用阿里云 CDN 分发静态资源。
4. 前端部署集成到 CI/CD 流程中自动化。

---

## 5. 备份与容灾评审

### CRITICAL

#### C-DR-001: RTO/RPO 目标与实际部署能力不匹配

**位置**: data-analytics-requirements.md Section 6.3

**问题**: 文档声称 RTO < 4h, RPO < 1h（通过 WAL 实时归档），但:
1. Docker Compose 单机部署在整机故障时，恢复需要: 重新部署 Docker 环境 + 恢复数据库 + 恢复文件存储，4 小时内完成需要完整的自动化脚本和预演验证。
2. WAL 实时归档在当前配置中未启用。
3. 文档未定义: 谁负责恢复操作、恢复的步骤文档在哪里、是否演练过。
4. 珠宝行业 ERP 的库存数据（5,000-50,000 件饰品）如果丢失，重新录入成本极高。

**修复建议**:
1. 启用 PostgreSQL WAL 归档，确保 RPO < 1h 可达成。
2. 编写灾难恢复 runbook，详细记录恢复步骤。
3. 每季度执行一次灾难恢复演练并记录恢复时间。
4. 考虑使用云数据库 RDS 替代自建 PostgreSQL（自动备份、时间点恢复）。
5. 文件存储（饰品图片）使用 OSS 版本控制保护。

---

### MAJOR

#### M-DR-001: 数据迁移过程缺少安全保障

**位置**: data-analytics-requirements.md Section 5, erp-gap-analysis.md Section 6

**问题**: 数据迁移文档定义了详细的映射规则和验证方法，但缺少:
1. 迁移过程中的错误处理策略（单条失败是中断还是跳过并记录？）
2. 迁移期间新系统的写入控制（迁移中是否禁止业务操作？）
3. 并行运行期间新老系统数据同步方案（Gap Analysis 中标记为"待确认"）
4. 迁移脚本本身的版本控制和测试要求

**修复建议**:
1. 迁移策略: 单条失败记录到 `migration_errors` 表并跳过，不中断整体迁移。
2. 迁移期间新系统设置为只读模式，迁移完成后切换。
3. 尽早确认并行运行期间的数据同步方案。
4. 迁移脚本纳入 Git 版本控制，在 staging 环境至少完整执行一次。

---

## 6. 成本与资源评审

### MAJOR

#### M-COST-001: 缺少基础设施资源估算和弹性伸缩策略

**位置**: architecture-requirements.md Section 7.1, 7.3

**问题**: 文档假设 "<= 20 并发用户"（Section 8.4），据此选择单机 Docker Compose 部署。但:
1. 未提供资源估算依据（CPU、内存、磁盘的基线和增长预估）
2. PostgreSQL 单机部署的数据量上限预估（50,000 饰品 + 100,000 库存事务 + 50,000 销售单/年）
3. Redis 256MB 内存上限在数据增长后是否足够
4. 图片存储从 MinIO 迁移到 OSS 的成本预估缺失
5. 没有定义从单机扩展到多机的触发条件和路径

**修复建议**:
1. 提供资源基线估算:
   - API: 2 核 CPU, 1GB 内存（支持 20 并发）
   - PostgreSQL: 2 核 CPU, 2GB 内存, 50GB SSD（预估 3 年数据量）
   - Redis: 1 核 CPU, 256MB 内存
   - 存储: 预估 50,000 张图片 x 3MB 平均 = 150GB
2. 定义扩展触发条件: 并发用户 > 50, 数据库慢查询 > 500ms, 磁盘使用 > 80%。
3. 扩展路径: 单机 -> 垂直升级 -> 数据库读写分离 -> 应用多实例 + Nginx 负载均衡。

---

### MINOR

#### MI-COST-001: Redis 持久化配置可能不需要

**位置**: architecture-requirements.md Section 7.1

**问题**: Redis 配置了 `--appendonly yes`（AOF 持久化），但文档明确说"禁止使用 Redis 做持久存储（仅做加速层）"。AOF 持久化会增加写性能开销。

**修复建议**: 如果 Redis 仅做缓存加速层，可以关闭 AOF 持久化，减少磁盘 I/O。或者保留 AOF 以减少 Redis 重启后的缓存预热时间。明确取舍并记录。

---

## 7. 其他建议性改进

### MINOR

#### MI-001: Docker Compose 文件使用已弃用的 `version` 字段

**位置**: architecture-requirements.md Section 7.1

**问题**: `version: '3.8'` 在 Docker Compose V2 中已弃用，不再需要。

**修复建议**: 移除 `version` 字段，使用 Compose V2 原生格式。

---

#### MI-002: API 健康检查端点应区分 liveness 和 readiness

**位置**: architecture-requirements.md Section 7.2

**问题**: CD Pipeline 中只有一个 `/api/v1/health` 端点，建议区分:
- `/health/live`: 进程存活检查（简单的 200 OK）
- `/health/ready`: 就绪检查（DB 和 Redis 连接正常）

**修复建议**: 实现 Kubernetes 风格的双端点健康检查，便于未来迁移到 K8s。

---

#### MI-003: 建议增加 Docker 构建的多阶段优化

**位置**: architecture-requirements.md Section 7.1

**问题**: API 服务仅提到 `Dockerfile`，未说明多阶段构建策略。

**修复建议**: 使用多阶段构建（builder 阶段安装依赖和编译，runtime 阶段仅复制产物），减小镜像体积，减少攻击面。

---

#### MI-004: 建议锁定 Alpine 基础镜像版本

**位置**: architecture-requirements.md Section 7.1

**问题**: Nginx 使用 `nginx:1.24-alpine`，PostgreSQL 使用 `postgres:16-alpine`，Redis 使用 `redis:7-alpine`。未锁定 Alpine 补丁版本。

**修复建议**: 锁定到具体补丁版本（如 `postgres:16.4-alpine3.20`），避免构建不可重现。

---

#### MI-005: 前端状态管理中 Token 存储策略需验证

**位置**: architecture-requirements.md Section 3.1.1

**问题**: 文档声称 Access Token 存"前端内存（Zustand store），不存 localStorage（防 XSS）"。但 Zustand store 在页面刷新时会丢失，需要依赖 Refresh Token 恢复会话。需确认:
- 页面刷新时是否自动调用 `/auth/refresh` 恢复 Access Token
- 多标签页场景下 Token 的同步方式（BroadcastChannel？localStorage 事件？）

**修复建议**: 在架构文档中补充页面刷新和多标签页场景下的 Token 恢复流程。

---

#### MI-006: 建议增加 API 文档自动生成

**位置**: architecture-requirements.md Section 5

**问题**: 文档定义了完整的 API 规范，但未提及 OpenAPI/Swagger 文档的自动生成。

**修复建议**: NestJS 集成 `@nestjs/swagger` 装饰器，自动生成 OpenAPI 3.0 文档，提供 Swagger UI 供开发测试使用。

---

#### MI-007: 建议为 MinIO 生产配置补充删除保护

**位置**: architecture-requirements.md Section 3.2

**问题**: MinIO 作为文件存储未配置对象锁定或版本控制。

**修复建议**: MinIO 启用版本控制（versioning），防止误删饰品图片。或使用 OSS 的跨区域复制和版本控制功能。

---

## 8. 待确认事项对 DevOps 的影响

以下来自 business-requirements.md 的待确认事项直接影响 DevOps 架构决策:

| 待确认事项 | DevOps 影响 | 阻塞程度 |
|-----------|------------|---------|
| #1 老系统数据库访问权限 | 决定数据迁移方案和迁移工具开发工作量 | 高 |
| #11 并行运行期间数据同步 | 决定上线策略和额外基础设施需求 | 高 |
| #12 原料管理模块需求 | 影响数据库分区策略和存储容量规划 | 中 |
| #13 系统并发用户数预期 | 直接影响服务器配置和是否需要负载均衡 | 中 |
| 系统部署环境（云/自建） | 决定是否使用 RDS/云 Redis/CDN 等托管服务 | 高 |

建议在 Phase 1 开发启动前，至少确认并发用户数预期和部署环境选型。

---

## 9. 修复优先级建议

### Phase 1 上线前必须完成 (BLOCKER + CRITICAL)

| 优先级 | 编号 | 修复项 | 预估工时 |
|--------|------|--------|---------|
| P0 | B-DEPLOY-001 | 凭证从配置文件中移除，使用环境变量/Secrets | 4h |
| P0 | B-SEC-001 | CORS 白名单配置和 CSP 策略 | 4h |
| P0 | B-SEC-002 | 输入校验和文件上传安全加固 | 8h |
| P0 | B-DEPLOY-002 | 数据库迁移回滚策略和安全措施 | 8h |
| P1 | C-DEPLOY-001 | 所有服务资源限制 | 2h |
| P1 | C-DEPLOY-002 | 备份自动化和 WAL 归档 | 8h |
| P1 | C-DEPLOY-003 | API 健康检查端点 | 4h |
| P1 | C-SEC-001 | JWT Token 精简和权限缓存方案调整 | 4h |
| P1 | C-SEC-002 | Refresh Token CSRF 防护 | 4h |
| P1 | C-OBS-001 | Prometheus + Grafana 基础监控 | 16h |
| P1 | C-DR-001 | 灾难恢复 runbook 和演练 | 8h |

**合计预估: 约 70 人时（9 个工作日）**

### Phase 2 改进 (MAJOR)

| 编号 | 修复项 | 预估工时 |
|------|--------|---------|
| M-DEPLOY-001 | 端口暴露策略和 Profile 分离 | 2h |
| M-DEPLOY-002 | 日志持久化和聚合方案 | 8h |
| M-SEC-001 | 密码策略完善 | 2h |
| M-SEC-002 | 审计日志防篡改 | 4h |
| M-OBS-001 | 日志结构化规范 | 4h |
| M-CICD-001 | 测试覆盖要求和集成测试 | 16h |
| M-CICD-002 | 回滚方案具体化 | 4h |
| M-COST-001 | 资源估算和扩展路径 | 4h |

**合计预估: 约 44 人时（5.5 个工作日）**
