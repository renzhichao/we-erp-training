# WE-ERP 管理员指南

> 版本: 1.0 | 更新日期: 2026-05-26

---

## 目录

1. [系统初始化](#系统初始化)
2. [用户与权限管理](#用户与权限管理)
3. [数据备份与恢复](#数据备份与恢复)
4. [系统监控](#系统监控)
5. [故障排除](#故障排除)
6. [性能优化](#性能优化)

---

## 系统初始化

### 1.1 首次登录

1. 使用默认管理员账号登录：
   - 用户名: `admin`
   - 密码: `admin123`
   ⚠️ **重要**: 首次登录后请立即修改密码！

2. 修改默认密码：
   - 点击右上角用户头像
   - 选择 **修改密码**
   - 输入原密码和新密码
   - 点击 **确认**

### 1.2 组织架构设置

#### 创建组织树

1. 进入 **系统管理** > **组织管理**
2. 按以下顺序创建组织：
   ```
   公司名称 (总部)
   ├── 销售部
   │   ├── 销售一组
   │   └── 销售二组
   ├── 采购部
   ├── 仓储部
   │   ├── 主仓库
   │   └── 分仓库A
   └── 财务部
   ```

3. 为每个组织设置负责人和联系方式

### 1.3 角色初始化

#### 预设角色

系统已预设以下角色，可按需调整：

| 角色名称 | 权限说明 | 适用人员 |
|---------|---------|---------|
| 超级管理员 | 所有权限 | 系统管理员 |
| 销售经理 | 销售单查看、创建、审批 | 销售主管 |
| 销售员 | 销售单查看、创建 | 普通销售员 |
| 采购经理 | 采购单查看、创建、审批 | 采购主管 |
| 采购员 | 采购单查看、创建 | 普通采购员 |
| 仓管员 | 库存查看、入库、出库、盘点 | 仓库管理员 |
| 财务人员 | 应收应付查看、操作、报表 | 财务专员 |

#### 自定义角色

如需创建新角色：

1. 进入 **系统管理** > **角色管理**
2. 点击 **新增角色**
3. 填写角色信息并选择权限
4. 保存角色

### 1.4 基础数据配置

#### 分类体系初始化

珠宝分类采用二级结构（大类 - 小类）：

**预设大类**:
- 珍珠
- 钻石
- 翡翠
- 足金
- K金
- 白银
- 铂金
- 玉石
- 彩宝
- 半宝石
- 有机宝石
- 镶嵌饰品
- 配件
- 其他

**预设小类** (部分示例):
- 大类: 钻石
  - 小类: 钻戒
  - 小类: 钻石项链
  - 小类: 钻石耳饰

#### 仓库初始化

1. 进入 **库存管理** > **仓库管理**
2. 创建主仓库：
   - 仓库名称: 主仓库
   - 仓库类型: 正品仓
   - 地址: 实际地址
3. 如有多个仓库，重复创建步骤

---

## 用户与权限管理

### 2.1 用户生命周期管理

#### 创建用户

```bash
# 方法1: 通过 Web 界面
系统管理 > 用户管理 > 新增用户

# 方法2: 通过 API (批量导入)
POST /api/v1/users
{
  "username": "zhangsan",
  "name": "张三",
  "phone": "13800000000",
  "email": "zhangsan@example.com",
  "organizationId": "org-001",
  "roleIds": ["role-001"]
}
```

#### 禁用/启用用户

1. 进入 **系统管理** > **用户管理**
2. 找到目标用户
3. 点击 **禁用** 或 **启用**

⚠️ **注意**: 禁用用户后，该用户将无法登录系统。

#### 重置用户密码

1. 进入 **系统管理** > **用户管理**
2. 找到目标用户
3. 点击 **重置密码**
4. 输入新密码或选择生成随机密码
5. 通知用户新密码

### 2.2 权限矩阵

| 模块 | 操作 | 超级管理员 | 销售经理 | 销售员 | 采购经理 | 采购员 | 仓管员 | 财务人员 |
|-----|------|-----------|---------|-------|---------|-------|-------|---------|
| 用户管理 | 查看 | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| 用户管理 | 创建/编辑/删除 | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| 销售单 | 查看 | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 销售单 | 创建 | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 销售单 | 审批 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| 销售单 | 确认出库 | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 采购单 | 查看 | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| 采购单 | 创建 | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| 采购单 | 审批 | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| 采购单 | 入库 | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 库存 | 查看 | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 库存 | 盘点 | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 财务 | 应收应付 | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| 财务 | 报表 | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ |

### 2.3 审批流程配置

#### 设置审批层级

1. 进入 **系统管理** > **审批流程**
2. 选择单据类型（销售单/采购单）
3. 配置审批规则：
   - 审批层级（一级/二级）
   - 金额阈值
   - 审批人
4. 保存配置

**示例配置**:

| 单据类型 | 金额范围 | 审批层级 |
|---------|---------|---------|
| 销售单 | 0 - 5,000 | 销售经理 |
| 销售单 | > 5,000 | 销售经理 → 总经理 |
| 采购单 | 0 - 10,000 | 采购经理 |
| 采购单 | > 10,000 | 采购经理 → 总经理 |

---

## 数据备份与恢复

### 3.1 自动备份配置

#### 配置定时备份

1. 进入 **系统管理** > **数据备份**
2. 点击 **自动备份设置**
3. 配置参数：

```yaml
schedule:
  type: "daily"  # daily / weekly
  time: "02:00"  # 执行时间
  retention:
    days: 30  # 保留天数

backup_path: "/backups"
compression: true  # 压缩备份文件
```

4. 保存配置

#### 验证备份

```bash
# 检查最新备份文件
ls -lh /backups/we-erp-*.sql.gz

# 查看备份日志
tail -f /var/log/we-erp/backup.log
```

### 3.2 手动备份

#### 快速备份

1. 进入 **系统管理** > **数据备份**
2. 点击 **立即备份**
3. 等待备份完成
4. 下载备份文件

#### 命令行备份（推荐用于生产环境）

```bash
# 数据库备份
pg_dump -h localhost -U postgres -d we_erp \
  -F c -b -v -f "/backups/we-erp-$(date +%Y%m%d-%H%M%S).backup"

# 压缩备份
gzip /backups/we-erp-*.backup

# 文件存储备份
rsync -avz /var/lib/we-erp/uploads/ /backups/uploads/
```

### 3.3 数据恢复

⚠️ **警告**: 数据恢复会覆盖当前数据库，请先备份当前数据！

#### 通过 Web 界面恢复

1. 进入 **系统管理** > **数据备份**
2. 在备份列表中，选择要恢复的备份
3. 点击 **恢复**
4. 确认恢复操作
5. 等待恢复完成

#### 命令行恢复

```bash
# 解压备份
gunzip /backups/we-erp-20240526-020000.backup.gz

# 恢复数据库
pg_restore -h localhost -U postgres -d we_erp \
  -v -c /backups/we-erp-20240526-020000.backup

# 恢复文件
rsync -avz /backups/uploads/ /var/lib/we-erp/uploads/
```

### 3.4 灾难恢复计划

#### RPO/RTO 目标

| 指标 | 目标值 | 说明 |
|-----|-------|------|
| RPO (恢复点目标) | < 1小时 | 数据丢失最多1小时 |
| RTO (恢复时间目标) | < 4小时 | 系统恢复最多4小时 |

#### 灾难恢复步骤

1. **评估影响** - 确认数据丢失范围
2. **选择备份点** - 选择最近的可用备份
3. **停止服务** - 停止所有应用服务
4. **恢复数据库** - 执行数据库恢复
5. **恢复文件** - 恢复上传文件
6. **验证数据** - 核对关键数据
7. **启动服务** - 重新启动应用服务
8. **通知用户** - 通知系统已恢复

---

## 系统监控

### 4.1 Prometheus + Grafana 监控

#### 监控指标

| 指标 | 类型 | 说明 | 告警阈值 |
|-----|------|------|---------|
| `http_requests_total` | Counter | HTTP 请求总数 | - |
| `http_request_duration_ms` | Histogram | HTTP 请求延迟 | P95 > 1000ms |
| `error_rate` | Gauge | 错误率 | > 5% |
| `cpu_usage` | Gauge | CPU 使用率 | > 80% |
| `memory_usage` | Gauge | 内存使用率 | > 85% |
| `disk_usage` | Gauge | 磁盘使用率 | > 80% |
| `database_connections` | Gauge | 数据库连接数 | > 80% |

#### 查看监控面板

1. 访问 Grafana: `http://your-server:3000`
2. 默认账号: `admin` / `admin`
3. 查看 **WE-ERP Overview** 仪表盘

### 4.2 日志管理

#### 日志位置

| 日志类型 | 路径 |
|---------|------|
| 应用日志 | `/var/log/we-erp/app.log` |
| 错误日志 | `/var/log/we-erp/error.log` |
| 访问日志 | `/var/log/we-erp/access.log` |
| 数据库日志 | `/var/log/postgresql/postgresql.log` |

#### 日志级别

| 级别 | 说明 | 适用场景 |
|-----|------|---------|
| ERROR | 错误 | 系统错误、异常 |
| WARN | 警告 | 潜在问题 |
| INFO | 信息 | 正常业务操作 |
| DEBUG | 调试 | 开发调试 |

#### 查看日志

```bash
# 查看实时日志
tail -f /var/log/we-erp/app.log

# 搜索错误日志
grep "ERROR" /var/log/we-erp/error.log

# 按时间范围查看
grep "2024-05-26 1[0-2]:" /var/log/we-erp/app.log
```

### 4.3 健康检查

#### 健康检查端点

```bash
# 系统健康
GET /health

# 数据库健康
GET /health/db

# Redis 健康
GET /health/redis

# 完整健康信息
GET /health/full
```

#### 响应示例

```json
{
  "status": "healthy",
  "timestamp": "2024-05-26T12:00:00Z",
  "checks": {
    "database": {
      "status": "healthy",
      "latency": "5ms"
    },
    "redis": {
      "status": "healthy",
      "latency": "1ms"
    }
  }
}
```

---

## 故障排除

### 5.1 常见问题诊断

#### 问题1: 用户无法登录

**症状**: 用户输入正确密码后仍然无法登录

**排查步骤**:

1. 检查用户状态：
   ```sql
   SELECT username, status, deleted_at FROM users WHERE username = 'zhangsan';
   ```

2. 检查密码哈希：
   ```sql
   SELECT password FROM users WHERE username = 'zhangsan';
   ```

3. 检查登录日志：
   ```bash
   grep "zhangsan" /var/log/we-erp/access.log | tail -10
   ```

**解决方案**:
- 用户被禁用：启用用户
- 密码错误：重置密码
- 账户锁定：解锁账户

#### 问题2: 数据库连接失败

**症状**: 系统提示 "数据库连接失败"

**排查步骤**:

1. 检查数据库状态：
   ```bash
   systemctl status postgresql
   ```

2. 检查连接数：
   ```sql
   SELECT count(*) FROM pg_stat_activity;
   ```

3. 检查数据库日志：
   ```bash
   tail -f /var/log/postgresql/postgresql.log
   ```

**解决方案**:
- 数据库未启动：启动 PostgreSQL
- 连接数过多：增加 `max_connections`
- 连接池耗尽：重启应用服务

#### 问题3: API 响应缓慢

**症状**: 页面加载缓慢，接口超时

**排查步骤**:

1. 检查系统资源：
   ```bash
   top
   free -h
   df -h
   ```

2. 检查数据库慢查询：
   ```sql
   SELECT query, mean_exec_time
   FROM pg_stat_statements
   ORDER BY mean_exec_time DESC
   LIMIT 10;
   ```

3. 检查应用日志：
   ```bash
   grep "slow query" /var/log/we-erp/app.log
   ```

**解决方案**:
- 优化慢查询 SQL
- 添加数据库索引
- 增加服务器资源
- 启用查询缓存

### 5.2 性能问题诊断

#### 检查清单

- [ ] 数据库索引是否正确
- [ ] 查询语句是否优化
- [ ] N+1 查询是否存在
- [ ] 缓存是否启用
- [ ] 数据库连接池配置是否合理
- [ ] 服务器资源是否充足

#### 性能调优建议

```sql
-- 创建缺失的索引
CREATE INDEX idx_materials_code ON materials(material_code);
CREATE INDEX idx_sales_customer_id ON sales(customer_id);
CREATE INDEX idx_sales_created_at ON sales(created_at);

-- 分析查询计划
EXPLAIN ANALYZE SELECT * FROM sales WHERE customer_id = 'xxx';

-- 更新统计信息
ANALYZE materials;
ANALYZE sales;
```

---

## 性能优化

### 6.1 数据库优化

#### 索引优化

```sql
-- 查看索引使用情况
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
ORDER BY idx_scan;

-- 删除未使用的索引
DROP INDEX IF EXISTS idx_unused;
```

#### 查询优化

```sql
-- 启用慢查询日志
ALTER SYSTEM SET log_min_duration_statement = 1000;
SELECT pg_reload_conf();

-- 查看慢查询
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
WHERE mean_exec_time > 1000
ORDER BY mean_exec_time DESC;
```

### 6.2 应用优化

#### 连接池配置

```typescript
// TypeORM 配置
{
  type: 'postgres',
  host: 'localhost',
  port: 5432,
  username: 'postgres',
  password: 'password',
  database: 'we_erp',
  extra: {
    max: 50,              // 最大连接数
    min: 10,              // 最小连接数
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  }
}
```

#### 缓存策略

```typescript
// Redis 缓存配置
{
  host: 'localhost',
  port: 6379,
  db: 0,
  keyPrefix: 'we-erp:',
  defaultTTL: 3600,  // 1小时
}
```

### 6.3 前端优化

#### 代码分割

```typescript
// 路由懒加载
const SaleOrders = lazy(() => import('./pages/sale/orders'));
const PurchaseOrders = lazy(() => import('./pages/purchase/orders'));
```

#### 图片优化

```typescript
// 使用 CDN 和压缩
const getOptimizedImageUrl = (path: string, width: number) => {
  return `https://cdn.example.com/images/${path}?w=${width}&q=80`;
};
```

---

## 附录

### A. 配置文件参考

#### 应用配置 (.env)

```bash
# 数据库
DB_HOST=localhost
DB_PORT=5432
DB_DATABASE=we_erp
DB_USERNAME=postgres
DB_PASSWORD=your_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT
JWT_SECRET=your-jwt-secret
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d

# 文件存储
UPLOAD_PATH=/var/lib/we-erp/uploads
MAX_FILE_SIZE=10485760  # 10MB
```

### B. 端口列表

| 服务 | 端口 | 说明 |
|-----|------|------|
| API 服务 | 3000 | 后端 API |
| Web 服务 | 80 | 前端 Web (HTTP) |
| Web 服务 | 443 | 前端 Web (HTTPS) |
| PostgreSQL | 5432 | 数据库 |
| Redis | 6379 | 缓存 |
| Prometheus | 9090 | 监控 |
| Grafana | 3000 | 监控面板 |

### C. 联系方式

- 技术支持: support@we-erp.com
- 紧急联系: (内部紧急电话)

---

*文档版本: 1.0 | 最后更新: 2026-05-26*