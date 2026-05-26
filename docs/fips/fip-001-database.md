# FIP-001: 数据库设计

> 珠宝行业 ERP 系统完整数据库设计方案。本文档定义所有表结构、索引策略、约束规则、迁移顺序及种子数据。

---

## 1. 设计原则

### 1.1 主键策略

| 表类型 | 主键类型 | 理由 |
|--------|----------|------|
| 业务表 | `UUID v7` | 时间排序、分布式友好、防止 ID 枚举攻击 |
| 纯追加表（审计日志、库存流水、交易流水） | `BIGSERIAL` | 只追加写入，无需 UUID 优势；连续 ID 更利于范围查询和页压缩 |

### 1.2 命名规则

| 对象 | 规则 | 示例 |
|------|------|------|
| 表名 | snake_case 复数 | `purchase_orders`, `sale_items` |
| 列名 | snake_case | `mater_code`, `vendor_id` |
| 索引 | `idx_{table}_{columns}` | `idx_materials_mater_code` |
| 唯一约束 | `uk_{table}_{columns}` | `uk_vendors_vendor_code` |
| 外键 | `fk_{table}_{column}` | `fk_purchase_orders_vendor_id` |
| 枚举类型 | `{table}_{column}_enum` | `materials_status_enum` |

### 1.3 通用字段

所有业务表（审计日志和纯追加表除外）包含以下标准字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `UUID` / `BIGSERIAL` | 主键 |
| `created_at` | `TIMESTAMPTZ` | 创建时间，默认 `now()` |
| `updated_at` | `TIMESTAMPTZ` | 更新时间，默认 `now()`，自动维护 |
| `deleted_at` | `TIMESTAMPTZ` | 软删除时间，`NULL` 表示未删除 |
| `created_by` | `UUID` | 创建人 ID |
| `updated_by` | `UUID` | 最后更新人 ID |

**软删除规则**：
- 审计日志 (`audit_logs`) 不设 `updated_at`、`deleted_at`，记录不可变
- 登录日志 (`login_logs`) 不设 `updated_at`、`deleted_at`，记录不可变
- 库存流水 (`stock_logs`) 不设 `updated_at`、`deleted_at`，纯追加
- 交易流水 (`transactions`) 不设 `updated_at`、`deleted_at`，纯追加
- 积分流水 (`point_events`) 不设 `updated_at`、`deleted_at`，纯追加

### 1.4 时间字段

所有时间字段使用 `TIMESTAMPTZ`（带时区时间戳），以 UTC 存储，前端根据用户时区转换显示。

### 1.5 JSONB 扩展属性

利用 PostgreSQL JSONB 存储珠宝行业特有的灵活属性，避免频繁加列。具体应用：

| 表 | 字段 | 用途 |
|----|------|------|
| `materials` / `inbound_order_items` | `ext_data` | 主石/副石信息、镶嵌费、金重金纯度等 |
| `vendors` | `body_data` | 客户身体数据：手寸、手腕周长、耳距等 |
| `audit_logs` | `metadata` | 审计日志附加上下文信息 |

### 1.6 金额精度

所有金额字段使用 `DECIMAL(14,2)`（14 位总精度，2 位小数），汇率使用 `DECIMAL(10,4)`（4 位小数），重量使用 `DECIMAL(12,3)`（3 位小数）。

---

## 2. 完整表结构设计

### 2.1 系统管理域

#### 2.1.1 users — 用户表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `username` | `VARCHAR(50)` | NOT NULL, uk_users_username | 登录名 |
| `password_hash` | `VARCHAR(200)` | NOT NULL | bcrypt 密码哈希 |
| `real_name` | `VARCHAR(50)` | NOT NULL | 真实姓名 |
| `phone` | `VARCHAR(20)` | | 手机号 |
| `email` | `VARCHAR(100)` | | 邮箱 |
| `avatar_url` | `VARCHAR(500)` | | 头像 URL |
| `org_id` | `UUID` | FK organizations.id, NOT NULL | 所属组织 |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态：0 禁用，1 启用 |
| `last_login_at` | `TIMESTAMPTZ` | | 最后登录时间 |
| `password_changed_at` | `TIMESTAMPTZ` | | 密码修改时间 |
| `must_change_password` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | 是否必须修改密码（首次登录） |
| `failed_login_count` | `SMALLINT` | NOT NULL, DEFAULT 0 | 连续登录失败次数 |
| `locked_until` | `TIMESTAMPTZ` | | 锁定截止时间 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 创建时间 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 更新时间 |
| `deleted_at` | `TIMESTAMPTZ` | | 软删除时间 |
| `created_by` | `UUID` | | 创建人 |
| `updated_by` | `UUID` | | 最后更新人 |

**索引**：
- `uk_users_username` UNIQUE (`username`) WHERE `deleted_at` IS NULL
- `idx_users_org_id` (`org_id`)
- `idx_users_status` (`status`)

---

#### 2.1.2 roles — 角色表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `role_name` | `VARCHAR(50)` | NOT NULL | 角色名称 |
| `description` | `VARCHAR(200)` | | 角色说明 |
| `data_scope` | `VARCHAR(20)` | NOT NULL, DEFAULT 'SELF', CHECK (data_scope IN ('ALL','ORG','SELF','SELF_AND_SUB')) | 数据权限范围：ALL 全部 / ORG 本组织 / SELF 仅本人 / SELF_AND_SUB 本人及下属 |
| `data_visible_days` | `INTEGER` | NOT NULL, DEFAULT 365 | 数据可见天数（0 表示不限） |
| `view_cost` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | 是否可查看成本价 |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态：0 禁用，1 启用 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_roles_status` (`status`)

---

#### 2.1.3 permissions — 权限表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `parent_id` | `UUID` | FK permissions.id | 父权限 ID（树形结构） |
| `permission_name` | `VARCHAR(50)` | NOT NULL | 权限名称 |
| `permission_code` | `VARCHAR(100)` | NOT NULL, uk_permissions_code | 权限编码（如 `system:user:create`） |
| `type` | `VARCHAR(10)` | NOT NULL, CHECK (type IN ('MENU','OPERATION')) | 类型：MENU 菜单 / OPERATION 操作按钮 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 | 排序号 |
| `path` | `VARCHAR(200)` | | 前端路由路径（MENU 类型使用） |
| `icon` | `VARCHAR(50)` | | 菜单图标（MENU 类型使用） |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1 | 状态：0 禁用，1 启用 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_permissions_code` UNIQUE (`permission_code`) WHERE `deleted_at` IS NULL
- `idx_permissions_parent_id` (`parent_id`)
- `idx_permissions_type` (`type`)

---

#### 2.1.4 user_roles — 用户角色关联表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `user_id` | `UUID` | PK, FK users.id, NOT NULL | 用户 ID |
| `role_id` | `UUID` | PK, FK roles.id, NOT NULL | 角色 ID |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 创建时间 |
| `created_by` | `UUID` | | 创建人 |

**说明**：复合主键 `(user_id, role_id)`，无 `updated_at`、`deleted_at`（关联直接删除重建）。

---

#### 2.1.5 role_permissions — 角色权限关联表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `role_id` | `UUID` | PK, FK roles.id, NOT NULL | 角色 ID |
| `permission_id` | `UUID` | PK, FK permissions.id, NOT NULL | 权限 ID |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 创建时间 |
| `created_by` | `UUID` | | 创建人 |

**说明**：复合主键 `(role_id, permission_id)`。

---

#### 2.1.6 organizations — 组织表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `org_name` | `VARCHAR(100)` | NOT NULL | 组织名称 |
| `org_code` | `VARCHAR(50)` | NOT NULL, uk_organizations_org_code | 组织编码 |
| `parent_id` | `UUID` | FK organizations.id | 父组织 ID（支持多级） |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态：0 禁用，1 启用 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_organizations_org_code` UNIQUE (`org_code`) WHERE `deleted_at` IS NULL
- `idx_organizations_parent_id` (`parent_id`)

---

#### 2.1.7 audit_logs — 审计日志表（不可变）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `BIGSERIAL` | PK | 主键（自增） |
| `user_id` | `UUID` | FK users.id | 操作用户 ID |
| `action` | `VARCHAR(50)` | NOT NULL | 操作类型（如 CREATE / UPDATE / DELETE / LOGIN） |
| `module` | `VARCHAR(50)` | NOT NULL | 所属模块（如 system / purchase / sale） |
| `target_type` | `VARCHAR(50)` | | 操作目标实体类型（如 User / PurchaseOrder） |
| `target_id` | `UUID` | | 操作目标实体 ID |
| `metadata` | `JSONB` | DEFAULT '{}' | 附加上下文（变更前后值等） |
| `ip_address` | `VARCHAR(45)` | | 请求 IP（支持 IPv6） |
| `user_agent` | `VARCHAR(500)` | | 浏览器 User-Agent |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 操作时间 |

**说明**：此表为纯追加、不可变记录，无 `updated_at`、`deleted_at`、`created_by`、`updated_by`。

**索引**：
- `idx_audit_logs_user_id` (`user_id`)
- `idx_audit_logs_module_action` (`module`, `action`)
- `idx_audit_logs_target` (`target_type`, `target_id`)
- `idx_audit_logs_created_at` (`created_at`)
- `idx_audit_logs_metadata` GIN (`metadata`)

---

#### 2.1.8 login_logs — 登录日志表（不可变）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `BIGSERIAL` | PK | 主键（自增） |
| `user_id` | `UUID` | FK users.id | 登录用户 ID（登录失败时可能为 NULL） |
| `username` | `VARCHAR(50)` | NOT NULL | 尝试登录的用户名 |
| `login_time` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 登录时间 |
| `ip_address` | `VARCHAR(45)` | | 请求 IP |
| `user_agent` | `VARCHAR(500)` | | 浏览器 User-Agent |
| `login_result` | `VARCHAR(10)` | NOT NULL, CHECK (login_result IN ('SUCCESS','FAILED')) | 登录结果 |
| `fail_reason` | `VARCHAR(100)` | | 失败原因（如 密码错误 / 账号锁定 / 账号禁用） |

**说明**：纯追加、不可变记录。

**索引**：
- `idx_login_logs_user_id` (`user_id`)
- `idx_login_logs_login_time` (`login_time`)
- `idx_login_logs_login_result` (`login_result`)

---

### 2.2 基础数据域

#### 2.2.1 categories — 分类表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `parent_id` | `UUID` | FK categories.id | 父分类 ID（NULL = 大类） |
| `cate_name` | `VARCHAR(50)` | NOT NULL | 分类名称 |
| `cate_code` | `VARCHAR(20)` | NOT NULL, uk_categories_cate_code | 分类编码（如 ZZ/ED，用于饰品编码前缀） |
| `level` | `SMALLINT` | NOT NULL, CHECK (level IN (1, 2)) | 层级：1 大类 / 2 小类 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 | 排序号 |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态：0 禁用，1 启用 |
| `icon` | `VARCHAR(50)` | | 分类图标 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_categories_cate_code` UNIQUE (`cate_code`) WHERE `deleted_at` IS NULL
- `idx_categories_parent_id` (`parent_id`)
- `idx_categories_level` (`level`)

**初始大类数据（16 条）**：

| cate_code | cate_name |
|-----------|-----------|
| ZZ | 珍珠 |
| ZS | 钻石 |
| FC | 翡翠 |
| ZJ | 足金 |
| KJ | K金 |
| BJ | 铂金 |
| YS | 银饰 |
| HBS | 红宝石 |
| LBS | 蓝宝石 |
| ZML | 祖母绿 |
| BQ | 碧玺 |
| HTY | 和田玉 |
| HP | 琥珀 |
| SJ | 水晶 |
| ZZXL | 珍珠项链 |
| QT | 其他 |

---

#### 2.2.2 styles — 款式表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `big_cate_id` | `UUID` | FK categories.id, NOT NULL | 大类 ID |
| `small_cate_id` | `UUID` | FK categories.id | 小类 ID |
| `series` | `VARCHAR(50)` | | 系列 |
| `style_no` | `VARCHAR(50)` | NOT NULL, uk_styles_style_no | 款式编号（唯一） |
| `style_name` | `VARCHAR(100)` | NOT NULL | 款式名称 |
| `metal_purity` | `VARCHAR(50)` | | 金属成色（如 18K / PT950 / AU999） |
| `description` | `TEXT` | | 款式描述 |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_styles_style_no` UNIQUE (`style_no`) WHERE `deleted_at` IS NULL
- `idx_styles_big_cate_id` (`big_cate_id`)
- `idx_styles_small_cate_id` (`small_cate_id`)
- `idx_styles_style_name` GIN (`style_name` gin_trgm_ops) — 模糊搜索

---

#### 2.2.3 vendors — 客商表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `vendor_code` | `VARCHAR(30)` | NOT NULL, uk_vendors_vendor_code | 客商编号（唯一） |
| `vendor_name` | `VARCHAR(100)` | NOT NULL | 客商名称 |
| `vendor_type` | `VARCHAR(20)` | NOT NULL, DEFAULT 'CUSTOMER', CHECK (vendor_type IN ('CUSTOMER','SUPPLIER','BOTH')) | 类型：CUSTOMER 客户 / SUPPLIER 供应商 / BOTH 双重身份 |
| `vendor_category` | `VARCHAR(20)` | | 分类：个人 / 同行 / BNI / 贵人圈 / 视频号 |
| `contact_person` | `VARCHAR(50)` | | 联系人 |
| `phone` | `VARCHAR(20)` | | 手机号 |
| `email` | `VARCHAR(100)` | | 邮箱 |
| `address` | `VARCHAR(200)` | | 详细地址 |
| `province` | `VARCHAR(50)` | | 省份 |
| `city` | `VARCHAR(50)` | | 城市 |
| `district` | `VARCHAR(50)` | | 区县 |
| `gender` | `VARCHAR(5)` | CHECK (gender IN ('M','F','')) | 性别：M 男 / F 女 |
| `birthday` | `DATE` | | 生日 |
| `wechat` | `VARCHAR(100)` | | 微信号 |
| `wechat_nickname` | `VARCHAR(100)` | | 微信昵称 |
| `referrer_name` | `VARCHAR(50)` | | 推荐人姓名 |
| `body_data` | `JSONB` | DEFAULT '{}' | 客户身体数据（见下方 JSONB 结构） |
| `points_balance` | `DECIMAL(12,2)` | NOT NULL, DEFAULT 0 | 当前可用积分 |
| `total_points_earned` | `DECIMAL(12,2)` | NOT NULL, DEFAULT 0 | 累计获得积分 |
| `service_user_id` | `UUID` | FK users.id | 客服管理员 ID |
| `remarks` | `TEXT` | | 备注 |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**body_data JSONB 结构**：

```json
{
  "ring_size_1": "12",
  "ring_hand_1": "左",
  "ring_finger_1": "无名指",
  "ring_size_2": "13",
  "ring_hand_2": "右",
  "ring_finger_2": "中指",
  "wrist_circumference": "16.5",
  "ear_distance": "2.0",
  "ear_lobe_thickness": "0.5"
}
```

**索引**：
- `uk_vendors_vendor_code` UNIQUE (`vendor_code`) WHERE `deleted_at` IS NULL
- `idx_vendors_vendor_type` (`vendor_type`)
- `idx_vendors_phone` (`phone`)
- `idx_vendors_vendor_name` GIN (`vendor_name` gin_trgm_ops) — 模糊搜索
- `idx_vendors_body_data` GIN (`body_data`)

---

#### 2.2.4 configs — 系统配置表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `config_group` | `VARCHAR(20)` | NOT NULL, CHECK (config_group IN ('INBOUND','SALE','FINANCE','CUSTOMER','PURCHASE','PAYMENT')) | 配置分组 |
| `config_key` | `VARCHAR(100)` | NOT NULL | 配置键 |
| `config_value` | `TEXT` | NOT NULL | 配置值 |
| `description` | `VARCHAR(200)` | | 配置说明 |
| `value_type` | `VARCHAR(10)` | NOT NULL, DEFAULT 'STRING', CHECK (value_type IN ('STRING','NUMBER','BOOLEAN','JSON')) | 值类型 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_configs_group_key` UNIQUE (`config_group`, `config_key`) WHERE `deleted_at` IS NULL

---

#### 2.2.5 warehouses — 仓库表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `warehouse_name` | `VARCHAR(100)` | NOT NULL | 仓库名称 |
| `warehouse_code` | `VARCHAR(20)` | NOT NULL, uk_warehouses_warehouse_code | 仓库编码 |
| `address` | `VARCHAR(200)` | | 仓库地址 |
| `manager_id` | `UUID` | FK users.id | 仓库管理员 |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_warehouses_warehouse_code` UNIQUE (`warehouse_code`) WHERE `deleted_at` IS NULL
- `idx_warehouses_manager_id` (`manager_id`)

---

#### 2.2.6 labels — 标签模板表（Phase 3）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `label_name` | `VARCHAR(100)` | NOT NULL | 标签名称 |
| `label_type` | `VARCHAR(50)` | NOT NULL | 标签类型（如 宝石耳环类 / 珍珠项链类） |
| `template_content` | `TEXT` | NOT NULL | 模板内容（JSON 格式描述标签布局） |
| `status` | `SMALLINT` | NOT NULL, DEFAULT 1, CHECK (status IN (0, 1)) | 状态 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

---

#### 2.2.7 label_items — 标签项表（Phase 3）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `label_id` | `UUID` | FK labels.id, NOT NULL | 所属标签模板 |
| `item_name` | `VARCHAR(50)` | NOT NULL | 项目名称（如 品名 / 证书号 / 重量） |
| `item_value` | `VARCHAR(200)` | | 默认值或取值表达式 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 | 排序号 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_label_items_label_id` (`label_id`)

---

### 2.3 采购管理域

#### 2.3.1 purchase_orders — 采购单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `order_no` | `VARCHAR(30)` | NOT NULL, uk_purchase_orders_order_no | 采购单号（自动生成，格式：CG + yyyyMMdd + 4 位流水） |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 供应商 |
| `order_date` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 单据时间 |
| `currency` | `VARCHAR(3)` | NOT NULL, DEFAULT 'CNY', CHECK (currency IN ('CNY','USD','HKD')) | 币种 |
| `exchange_rate` | `DECIMAL(10,4)` | NOT NULL, DEFAULT 1.0000 | 汇率 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','CONFIRMED','INBOUND','CLOSED')) | 状态：DRAFT 草稿 / CONFIRMED 已确认 / INBOUND 已入库 / CLOSED 已关闭 |
| `total_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 采购金额（外币） |
| `total_quantity` | `INTEGER` | NOT NULL, DEFAULT 0 | 采购数量合计 |
| `total_weight` | `DECIMAL(12,3)` | NOT NULL, DEFAULT 0 | 采购重量合计 |
| `remarks` | `TEXT` | | 备注 |
| `approved_by` | `UUID` | FK users.id | 审批人 |
| `approved_at` | `TIMESTAMPTZ` | | 审批时间 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_purchase_orders_order_no` UNIQUE (`order_no`) WHERE `deleted_at` IS NULL
- `idx_purchase_orders_vendor_id` (`vendor_id`)
- `idx_purchase_orders_status` (`status`)
- `idx_purchase_orders_order_date` (`order_date`)

---

#### 2.3.2 purchase_order_items — 采购单明细表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `purchase_order_id` | `UUID` | FK purchase_orders.id, NOT NULL | 采购单 ID |
| `style_id` | `UUID` | FK styles.id | 款式 ID |
| `mater_name` | `VARCHAR(100)` | NOT NULL | 品名 |
| `big_cate_id` | `UUID` | FK categories.id | 大类 |
| `small_cate_id` | `UUID` | FK categories.id | 小类 |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 1 | 数量 |
| `unit_price` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 单价（外币） |
| `amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 金额（外币） |
| `weight` | `DECIMAL(12,3)` | | 重量 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_purchase_order_items_purchase_order_id` (`purchase_order_id`)
- `idx_purchase_order_items_big_cate_id` (`big_cate_id`)

---

### 2.4 入库管理域

#### 2.4.1 inbound_orders — 入库单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `order_no` | `VARCHAR(30)` | NOT NULL, uk_inbound_orders_order_no | 入库单号（自动生成，格式：RK + yyyyMMdd + 4 位流水） |
| `purchase_order_id` | `UUID` | FK purchase_orders.id | 关联采购单（可为空，表示非采购入库） |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 供应商 |
| `warehouse_id` | `UUID` | FK warehouses.id, NOT NULL | 入库仓库 |
| `inbound_date` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 入库日期 |
| `total_quantity` | `INTEGER` | NOT NULL, DEFAULT 0 | 入库数量合计 |
| `total_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 入库金额合计 |
| `total_weight` | `DECIMAL(12,3)` | NOT NULL, DEFAULT 0 | 入库重量合计 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','CONFIRMED')) | 状态：DRAFT 草稿 / CONFIRMED 已确认 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 操作员 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_inbound_orders_order_no` UNIQUE (`order_no`) WHERE `deleted_at` IS NULL
- `idx_inbound_orders_purchase_order_id` (`purchase_order_id`)
- `idx_inbound_orders_vendor_id` (`vendor_id`)
- `idx_inbound_orders_warehouse_id` (`warehouse_id`)
- `idx_inbound_orders_inbound_date` (`inbound_date`)

---

#### 2.4.2 inbound_order_items — 入库单明细表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `inbound_order_id` | `UUID` | FK inbound_orders.id, NOT NULL | 入库单 ID |
| `mater_code` | `VARCHAR(30)` | NOT NULL, uk_inbound_order_items_mater_code | 饰品编码（唯一） |
| `barcode` | `VARCHAR(50)` | NOT NULL, uk_inbound_order_items_barcode | 饰品条码（唯一） |
| `mater_name` | `VARCHAR(100)` | NOT NULL | 品名 |
| `big_cate_id` | `UUID` | FK categories.id, NOT NULL | 大类 |
| `small_cate_id` | `UUID` | FK categories.id | 小类 |
| `style_id` | `UUID` | FK styles.id | 款式 |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 1 | 数量 |
| `weight` | `DECIMAL(12,3)` | | 重量 |
| `unit_cost` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 单位成本 |
| `total_cost` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 总成本 |
| `cert_no` | `VARCHAR(50)` | | 证书号 |
| `domestic_cert_no` | `VARCHAR(50)` | | 国检证书号 |
| `location` | `VARCHAR(50)` | | 存放位置 |
| `ext_data` | `JSONB` | DEFAULT '{}' | 扩展属性（见下方 JSONB 结构） |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**ext_data JSONB 结构**（珠宝行业特有属性）：

```json
{
  "main_stone_type": "钻石",
  "main_stone_weight": 0.5,
  "main_stone_cert": "GIA-12345",
  "main_stone_price": 5000.00,
  "sub_stone_type": "碎钻",
  "sub_stone_weight": 0.2,
  "sub_stone_count": 10,
  "setting_fee": 200.00,
  "gold_weight": 3.5,
  "gold_purity": "18K"
}
```

**索引**：
- `uk_inbound_order_items_mater_code` UNIQUE (`mater_code`) WHERE `deleted_at` IS NULL
- `uk_inbound_order_items_barcode` UNIQUE (`barcode`) WHERE `deleted_at` IS NULL
- `idx_inbound_order_items_inbound_order_id` (`inbound_order_id`)
- `idx_inbound_order_items_big_cate_id` (`big_cate_id`)
- `idx_inbound_order_items_mater_code` GIN (`mater_code` gin_trgm_ops) — 模糊搜索
- `idx_inbound_order_items_mater_name` GIN (`mater_name` gin_trgm_ops) — 模糊搜索
- `idx_inbound_order_items_ext_data` GIN (`ext_data`)

---

### 2.5 库存管理域

#### 2.5.1 materials — 饰品/库存表（核心实体）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `mater_code` | `VARCHAR(30)` | NOT NULL, uk_materials_mater_code | 饰品编码（唯一） |
| `barcode` | `VARCHAR(50)` | NOT NULL, uk_materials_barcode | 饰品条码（唯一） |
| `mater_name` | `VARCHAR(100)` | NOT NULL | 品名 |
| `big_cate_id` | `UUID` | FK categories.id, NOT NULL | 大类 |
| `small_cate_id` | `UUID` | FK categories.id | 小类 |
| `style_id` | `UUID` | FK styles.id | 款式 |
| `warehouse_id` | `UUID` | FK warehouses.id, NOT NULL | 所在仓库 |
| `vendor_id` | `UUID` | FK vendors.id | 供应商（来源） |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'IN_STOCK', CHECK (status IN ('IN_STOCK','SOLD','LENT','DISPOSED','MODIFYING','RETURNED')) | 状态：IN_STOCK 在库 / SOLD 已售 / LENT 借出 / DISPOSED 已处置 / MODIFYING 改款中 / RETURNED 已退货 |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 1 | 数量 |
| `weight` | `DECIMAL(12,3)` | | 重量 |
| `total_weight` | `DECIMAL(12,3)` | | 总重 |
| `unit_cost` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 单位成本 |
| `total_cost` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 总成本 |
| `selling_price` | `DECIMAL(14,2)` | | 售价 |
| `cert_no` | `VARCHAR(50)` | | 证书号 |
| `domestic_cert_no` | `VARCHAR(50)` | | 国检证书号 |
| `location` | `VARCHAR(50)` | | 存放位置 |
| `main_image_url` | `VARCHAR(500)` | | 主图 URL |
| `inbound_date` | `TIMESTAMPTZ` | | 入库日期 |
| `inbound_order_id` | `UUID` | FK inbound_orders.id | 来源入库单 |
| `available_quantity` | `INTEGER` | NOT NULL, DEFAULT 1 | 可用数量（扣除借出等） |
| `ext_data` | `JSONB` | DEFAULT '{}' | 扩展属性（同 inbound_order_items.ext_data） |
| `version` | `INTEGER` | NOT NULL, DEFAULT 1 | 乐观锁版本号 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**计算字段说明**：
- `days_in_stock`：在库天数，通过查询计算 `CURRENT_DATE - inbound_date::date`，不存储

**并发控制**：
- 使用 `version` 字段实现乐观锁，更新时 `WHERE version = :old_version`，同时 `SET version = version + 1`
- 库存扣减使用 `SELECT ... FOR UPDATE` 行级锁

**索引**：
- `uk_materials_mater_code` UNIQUE (`mater_code`) WHERE `deleted_at` IS NULL
- `uk_materials_barcode` UNIQUE (`barcode`) WHERE `deleted_at` IS NULL
- `idx_materials_big_cate_id` (`big_cate_id`)
- `idx_materials_small_cate_id` (`small_cate_id`)
- `idx_materials_warehouse_id` (`warehouse_id`)
- `idx_materials_vendor_id` (`vendor_id`)
- `idx_materials_status` (`status`)
- `idx_materials_inbound_date` (`inbound_date`)
- `idx_materials_mater_code_trgm` GIN (`mater_code` gin_trgm_ops) — 模糊搜索
- `idx_materials_mater_name_trgm` GIN (`mater_name` gin_trgm_ops) — 模糊搜索
- `idx_materials_ext_data` GIN (`ext_data`)
- `idx_materials_composite_query` (`status`, `warehouse_id`, `big_cate_id`) — 常用组合查询

---

#### 2.5.2 stock_logs — 库存流水表（纯追加）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `BIGSERIAL` | PK | 主键（自增） |
| `material_id` | `UUID` | FK materials.id, NOT NULL | 饰品 ID |
| `material_code` | `VARCHAR(30)` | NOT NULL | 饰品编码（冗余，防止关联变更） |
| `action_type` | `VARCHAR(20)` | NOT NULL, CHECK (action_type IN ('INBOUND','SALE','RETURN','LEND','RETURN_LEND','ADJUST','MODIFY','DISPOSE','TRANSFER')) | 操作类型 |
| `quantity_before` | `INTEGER` | NOT NULL | 操作前数量 |
| `quantity_change` | `INTEGER` | NOT NULL | 变动数量（正数为增，负数为减） |
| `quantity_after` | `INTEGER` | NOT NULL | 操作后数量 |
| `reference_type` | `VARCHAR(50)` | | 关联单据类型（如 InboundOrder / Sale） |
| `reference_id` | `UUID` | | 关联单据 ID |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 操作人 |
| `warehouse_id` | `UUID` | FK warehouses.id | 仓库 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 操作时间 |

**说明**：纯追加、不可变记录，无 `updated_at`、`deleted_at`。每次库存变动必须插入一条流水。

**索引**：
- `idx_stock_logs_material_id` (`material_id`)
- `idx_stock_logs_material_code` (`material_code`)
- `idx_stock_logs_action_type` (`action_type`)
- `idx_stock_logs_reference` (`reference_type`, `reference_id`)
- `idx_stock_logs_operator_id` (`operator_id`)
- `idx_stock_logs_warehouse_id` (`warehouse_id`)
- `idx_stock_logs_created_at` (`created_at`)

---

### 2.6 销售管理域

#### 2.6.1 sales — 销售单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `sale_no` | `VARCHAR(30)` | NOT NULL, uk_sales_sale_no | 销售单号（自动生成，格式：XS + yyyyMMdd + 4 位流水） |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 客户 |
| `sale_date` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 销售时间 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','CONFIRMED','CANCELLED')) | 状态：DRAFT 草稿 / CONFIRMED 已确认 / CANCELLED 已取消 |
| `send_status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'PENDING', CHECK (send_status IN ('PENDING','SHIPPED')) | 发货状态：PENDING 待发货 / SHIPPED 已发货 |
| `expected_send_date` | `DATE` | | 预计发货日期 |
| `total_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 销售总额 |
| `discount_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 折扣金额 |
| `actual_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 实收金额 |
| `payment_status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'UNPAID', CHECK (payment_status IN ('UNPAID','PARTIAL','PAID')) | 收款状态：UNPAID 未收 / PARTIAL 部分收款 / PAID 已收全 |
| `points_earned` | `DECIMAL(12,2)` | NOT NULL, DEFAULT 0 | 本次销售获得积分 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 销售人员 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_sales_sale_no` UNIQUE (`sale_no`) WHERE `deleted_at` IS NULL
- `idx_sales_vendor_id` (`vendor_id`)
- `idx_sales_status` (`status`)
- `idx_sales_sale_date` (`sale_date`)
- `idx_sales_operator_id` (`operator_id`)
- `idx_sales_send_status` (`send_status`)

---

#### 2.6.2 sale_items — 销售明细表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `sale_id` | `UUID` | FK sales.id, NOT NULL | 销售单 ID |
| `material_id` | `UUID` | FK materials.id, NOT NULL | 饰品 ID |
| `mater_code` | `VARCHAR(30)` | NOT NULL | 饰品编码（冗余） |
| `mater_name` | `VARCHAR(100)` | NOT NULL | 品名（冗余） |
| `big_cate_id` | `UUID` | FK categories.id | 大类 |
| `weight` | `DECIMAL(12,3)` | | 重量 |
| `unit_price` | `DECIMAL(14,2)` | NOT NULL | 标价 |
| `selling_price` | `DECIMAL(14,2)` | NOT NULL | 售价 |
| `discount` | `DECIMAL(5,2)` | NOT NULL, DEFAULT 10.00 | 折扣（10.00 = 不打折，9.50 = 九五折） |
| `actual_price` | `DECIMAL(14,2)` | NOT NULL | 实际成交价（selling_price * discount / 10） |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_sale_items_sale_id` (`sale_id`)
- `idx_sale_items_material_id` (`material_id`)

---

#### 2.6.3 sale_payments — 销售收款记录表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `sale_id` | `UUID` | FK sales.id, NOT NULL | 销售单 ID |
| `payment_method` | `VARCHAR(20)` | NOT NULL, CHECK (payment_method IN ('CASH','WECHAT','ALIPAY','BANK_CARD','OTHER')) | 收款方式：CASH 现金 / WECHAT 微信 / ALIPAY 支付宝 / BANK_CARD 银行卡 / OTHER 其他 |
| `amount` | `DECIMAL(14,2)` | NOT NULL | 收款金额 |
| `payment_time` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 收款时间 |
| `reference_no` | `VARCHAR(50)` | | 收款凭证号 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 收款操作员 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_sale_payments_sale_id` (`sale_id`)
- `idx_sale_payments_payment_method` (`payment_method`)

---

#### 2.6.4 point_events — 积分流水表（纯追加）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `BIGSERIAL` | PK | 主键（自增） |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 客商 ID |
| `event_type` | `VARCHAR(20)` | NOT NULL, CHECK (event_type IN ('EARN','REDEEM','ADJUST','EXPIRE')) | 事件类型：EARN 获得 / REDEEM 兑换 / ADJUST 调整 / EXPIRE 过期 |
| `points_change` | `DECIMAL(12,2)` | NOT NULL | 积分变动（正数为增，负数为减） |
| `points_balance` | `DECIMAL(12,2)` | NOT NULL | 变动后余额 |
| `reference_type` | `VARCHAR(50)` | | 关联单据类型（如 Sale / ExchangeOrder） |
| `reference_id` | `UUID` | | 关联单据 ID |
| `description` | `VARCHAR(200)` | | 描述 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |

**说明**：纯追加、不可变记录。

**索引**：
- `idx_point_events_vendor_id` (`vendor_id`)
- `idx_point_events_event_type` (`event_type`)
- `idx_point_events_reference` (`reference_type`, `reference_id`)
- `idx_point_events_created_at` (`created_at`)

---

### 2.7 出库扩展域（Phase 2）

#### 2.7.1 lend_orders — 借出单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `order_no` | `VARCHAR(30)` | NOT NULL, uk_lend_orders_order_no | 借出单号（格式：JC + yyyyMMdd + 4 位流水） |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 借用人/客商 |
| `lend_date` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 借出日期 |
| `expected_return_date` | `DATE` | | 预计归还日期 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','LENT','PARTIALLY_RETURNED','RETURNED','OVERDUE')) | 状态 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 操作员 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_lend_orders_order_no` UNIQUE (`order_no`) WHERE `deleted_at` IS NULL
- `idx_lend_orders_vendor_id` (`vendor_id`)
- `idx_lend_orders_status` (`status`)

---

#### 2.7.2 lend_order_items — 借出单明细表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `lend_order_id` | `UUID` | FK lend_orders.id, NOT NULL | 借出单 ID |
| `material_id` | `UUID` | FK materials.id, NOT NULL | 饰品 ID |
| `return_status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'PENDING', CHECK (return_status IN ('PENDING','RETURNED','SOLD')) | 归还状态：PENDING 待还 / RETURNED 已还 / SOLD 已售 |
| `actual_return_date` | `TIMESTAMPTZ` | | 实际归还日期 |
| `sale_id` | `UUID` | FK sales.id | 关联销售单（如果借出后售出） |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_lend_order_items_lend_order_id` (`lend_order_id`)
- `idx_lend_order_items_material_id` (`material_id`)

---

#### 2.7.3 modify_orders — 改款单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `order_no` | `VARCHAR(30)` | NOT NULL, uk_modify_orders_order_no | 改款单号（格式：GK + yyyyMMdd + 4 位流水） |
| `original_material_id` | `UUID` | FK materials.id, NOT NULL | 原饰品 ID |
| `new_mater_code` | `VARCHAR(30)` | | 改后饰品编码 |
| `modify_type` | `VARCHAR(50)` | | 改款类型描述 |
| `modify_cost` | `DECIMAL(14,2)` | DEFAULT 0 | 改款费用 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','PROCESSING','COMPLETED')) | 状态 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 操作员 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_modify_orders_order_no` UNIQUE (`order_no`) WHERE `deleted_at` IS NULL
- `idx_modify_orders_original_material_id` (`original_material_id`)

---

#### 2.7.4 dispose_orders — 处置单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `order_no` | `VARCHAR(30)` | NOT NULL, uk_dispose_orders_order_no | 处置单号（格式：CZ + yyyyMMdd + 4 位流水） |
| `dispose_type` | `VARCHAR(20)` | NOT NULL, CHECK (dispose_type IN ('SCRAP','DISCOUNT','DONATE','LOST')) | 处置类型：SCRAP 报废 / DISCOUNT 折价 / DONATE 捐赠 / LOST 遗失 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','CONFIRMED')) | 状态 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 操作员 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_dispose_orders_order_no` UNIQUE (`order_no`) WHERE `deleted_at` IS NULL
- `idx_dispose_orders_dispose_type` (`dispose_type`)

---

#### 2.7.5 dispose_order_items — 处置单明细表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `dispose_order_id` | `UUID` | FK dispose_orders.id, NOT NULL | 处置单 ID |
| `material_id` | `UUID` | FK materials.id, NOT NULL | 饰品 ID |
| `dispose_reason` | `VARCHAR(200)` | | 处置原因 |
| `estimated_value` | `DECIMAL(14,2)` | | 估计残值 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_dispose_order_items_dispose_order_id` (`dispose_order_id`)
- `idx_dispose_order_items_material_id` (`material_id`)

---

### 2.8 盘点管理域（Phase 2）

#### 2.8.1 stock_checks — 盘点单表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `check_no` | `VARCHAR(30)` | NOT NULL, uk_stock_checks_check_no | 盘点单号（格式：PD + yyyyMMdd + 4 位流水） |
| `warehouse_id` | `UUID` | FK warehouses.id, NOT NULL | 盘点仓库 |
| `check_date` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 盘点日期 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','COUNTING','COMPARING','COMPLETED')) | 状态：DRAFT 草稿 / COUNTING 盘点中 / COMPARING 对比中 / COMPLETED 已完成 |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 盘点操作员 |
| `approved_by` | `UUID` | FK users.id | 审批人 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_stock_checks_check_no` UNIQUE (`check_no`) WHERE `deleted_at` IS NULL
- `idx_stock_checks_warehouse_id` (`warehouse_id`)
- `idx_stock_checks_status` (`status`)

---

#### 2.8.2 stock_check_items — 盘点明细表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `stock_check_id` | `UUID` | FK stock_checks.id, NOT NULL | 盘点单 ID |
| `material_id` | `UUID` | FK materials.id, NOT NULL | 饰品 ID |
| `system_quantity` | `INTEGER` | NOT NULL, DEFAULT 0 | 系统数量 |
| `actual_quantity` | `INTEGER` | NOT NULL, DEFAULT 0 | 实盘数量 |
| `difference` | `INTEGER` | NOT NULL, DEFAULT 0 | 差异数量（actual - system） |
| `difference_type` | `VARCHAR(10)` | NOT NULL, CHECK (difference_type IN ('MATCH','EXCESS','SHORTAGE')) | 差异类型：MATCH 一致 / EXCESS 盘盈 / SHORTAGE 盘亏 |
| `remarks` | `VARCHAR(200)` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_stock_check_items_stock_check_id` (`stock_check_id`)
- `idx_stock_check_items_material_id` (`material_id`)
- `idx_stock_check_items_difference_type` (`difference_type`)

---

### 2.9 财务管理域（Phase 2）

#### 2.9.1 charges — 费用表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `charge_no` | `VARCHAR(30)` | NOT NULL, uk_charges_charge_no | 费用单号（格式：FY + yyyyMMdd + 4 位流水） |
| `charge_type` | `VARCHAR(10)` | NOT NULL, CHECK (charge_type IN ('EXPENSE','INCOME')) | 类型：EXPENSE 支出 / INCOME 收入 |
| `amount` | `DECIMAL(14,2)` | NOT NULL | 金额 |
| `charge_date` | `TIMESTAMPTZ` | NOT NULL | 费用日期 |
| `category` | `VARCHAR(50)` | NOT NULL | 费用分类（如 办公费 / 差旅费 / 水电费） |
| `description` | `VARCHAR(200)` | | 摘要说明 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'DRAFT', CHECK (status IN ('DRAFT','APPROVED','REJECTED')) | 状态：DRAFT 待审核 / APPROVED 已通过 / REJECTED 已拒绝 |
| `applicant_id` | `UUID` | FK users.id, NOT NULL | 申请人 |
| `approver_id` | `UUID` | FK users.id | 审核人 |
| `approved_at` | `TIMESTAMPTZ` | | 审核时间 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `uk_charges_charge_no` UNIQUE (`charge_no`) WHERE `deleted_at` IS NULL
- `idx_charges_charge_type` (`charge_type`)
- `idx_charges_category` (`category`)
- `idx_charges_status` (`status`)
- `idx_charges_charge_date` (`charge_date`)
- `idx_charges_applicant_id` (`applicant_id`)

---

#### 2.9.2 receivables — 应收账款表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 客户 |
| `source_type` | `VARCHAR(20)` | NOT NULL, CHECK (source_type IN ('SALE','OTHER')) | 来源类型 |
| `source_id` | `UUID` | | 来源单据 ID |
| `amount` | `DECIMAL(14,2)` | NOT NULL | 应收金额 |
| `received_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 已收金额 |
| `remaining_amount` | `DECIMAL(14,2)` | NOT NULL | 剩余应收 |
| `due_date` | `DATE` | | 到期日 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'PENDING', CHECK (status IN ('PENDING','PARTIAL','COMPLETED','OVERDUE')) | 状态 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_receivables_vendor_id` (`vendor_id`)
- `idx_receivables_source` (`source_type`, `source_id`)
- `idx_receivables_status` (`status`)
- `idx_receivables_due_date` (`due_date`)

---

#### 2.9.3 payables — 应付账款表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `vendor_id` | `UUID` | FK vendors.id, NOT NULL | 供应商 |
| `source_type` | `VARCHAR(20)` | NOT NULL, CHECK (source_type IN ('PURCHASE','OTHER')) | 来源类型 |
| `source_id` | `UUID` | | 来源单据 ID |
| `amount` | `DECIMAL(14,2)` | NOT NULL | 应付金额 |
| `paid_amount` | `DECIMAL(14,2)` | NOT NULL, DEFAULT 0 | 已付金额 |
| `remaining_amount` | `DECIMAL(14,2)` | NOT NULL | 剩余应付 |
| `due_date` | `DATE` | | 到期日 |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT 'PENDING', CHECK (status IN ('PENDING','PARTIAL','COMPLETED','OVERDUE')) | 状态 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_payables_vendor_id` (`vendor_id`)
- `idx_payables_source` (`source_type`, `source_id`)
- `idx_payables_status` (`status`)
- `idx_payables_due_date` (`due_date`)

---

#### 2.9.4 transactions — 收付流水表（纯追加）

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `BIGSERIAL` | PK | 主键（自增） |
| `transaction_no` | `VARCHAR(30)` | NOT NULL, uk_transactions_transaction_no | 收付流水号 |
| `transaction_type` | `VARCHAR(10)` | NOT NULL, CHECK (transaction_type IN ('INCOME','EXPENSE')) | 类型：INCOME 收入 / EXPENSE 支出 |
| `amount` | `DECIMAL(14,2)` | NOT NULL | 金额 |
| `payment_method` | `VARCHAR(20)` | | 收付方式 |
| `vendor_id` | `UUID` | FK vendors.id | 对方客商 |
| `reference_type` | `VARCHAR(50)` | | 关联单据类型 |
| `reference_id` | `UUID` | | 关联单据 ID |
| `operator_id` | `UUID` | FK users.id, NOT NULL | 经办人 |
| `transaction_date` | `TIMESTAMPTZ` | NOT NULL | 收付日期 |
| `remarks` | `TEXT` | | 备注 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |

**说明**：纯追加、不可变记录。

**索引**：
- `uk_transactions_transaction_no` UNIQUE (`transaction_no`)
- `idx_transactions_vendor_id` (`vendor_id`)
- `idx_transactions_transaction_type` (`transaction_type`)
- `idx_transactions_reference` (`reference_type`, `reference_id`)
- `idx_transactions_operator_id` (`operator_id`)
- `idx_transactions_transaction_date` (`transaction_date`)

---

### 2.10 文件管理域（Phase 2）

#### 2.10.1 files — 文件表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `file_name` | `VARCHAR(200)` | NOT NULL | 原始文件名 |
| `file_path` | `VARCHAR(500)` | NOT NULL | 存储路径 |
| `file_size` | `BIGINT` | NOT NULL | 文件大小（字节） |
| `mime_type` | `VARCHAR(100)` | NOT NULL | MIME 类型 |
| `file_type` | `VARCHAR(20)` | NOT NULL, DEFAULT 'IMAGE', CHECK (file_type IN ('IMAGE','DOCUMENT','OTHER')) | 文件类型 |
| `storage_type` | `VARCHAR(10)` | NOT NULL, DEFAULT 'LOCAL', CHECK (storage_type IN ('LOCAL','OSS')) | 存储类型：LOCAL 本地 / OSS 云存储 |
| `created_by` | `UUID` | FK users.id, NOT NULL | 上传人 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |

**索引**：
- `idx_files_file_type` (`file_type`)
- `idx_files_created_by` (`created_by`)

---

#### 2.10.2 file_relations — 文件关联表

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT uuid_generate_v7() | 主键 |
| `file_id` | `UUID` | FK files.id, NOT NULL | 文件 ID |
| `entity_type` | `VARCHAR(50)` | NOT NULL | 关联实体类型（如 Material / Vendor / Sale） |
| `entity_id` | `UUID` | NOT NULL | 关联实体 ID |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 | 排序号（多图时排序） |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | |
| `deleted_at` | `TIMESTAMPTZ` | | |
| `created_by` | `UUID` | | |
| `updated_by` | `UUID` | | |

**索引**：
- `idx_file_relations_file_id` (`file_id`)
- `idx_file_relations_entity` (`entity_type`, `entity_id`)

---

## 3. 索引策略汇总

### 3.1 索引分类

| 索引类型 | 用途 | 示例 |
|----------|------|------|
| **PRIMARY KEY** | 主键唯一标识 | 自动创建 B-tree 索引 |
| **UNIQUE (uk_*)** | 业务唯一约束 + 高效查询 | 单号、编码、条码 |
| **FOREIGN KEY (idx_*)** | 关联查询加速 | vendor_id, warehouse_id 等 |
| **COMPOSITE (idx_*)** | 多条件组合查询优化 | (status, warehouse_id, big_cate_id) |
| **GIN (JSONB)** | JSONB 字段内容查询 | ext_data, body_data, metadata |
| **GIN (pg_trgm)** | 中文/英文模糊搜索 | mater_code, mater_name, vendor_name |

### 3.2 pg_trgm 模糊搜索索引

需要启用 `pg_trgm` 扩展。以下字段建立 trigram 索引以支持 `ILIKE '%keyword%'` 查询：

| 表 | 字段 | 用途 |
|----|------|------|
| `materials` | `mater_code` | 饰品编码模糊搜索 |
| `materials` | `mater_name` | 品名模糊搜索 |
| `inbound_order_items` | `mater_code` | 入库编码模糊搜索 |
| `inbound_order_items` | `mater_name` | 入库品名模糊搜索 |
| `vendors` | `vendor_name` | 客商名称模糊搜索 |
| `styles` | `style_name` | 款式名称模糊搜索 |

### 3.3 GIN 索引（JSONB）

| 表 | 字段 | 典型查询 |
|----|------|---------|
| `materials` | `ext_data` | `WHERE ext_data @> '{"main_stone_type": "钻石"}'` |
| `inbound_order_items` | `ext_data` | 同上 |
| `vendors` | `body_data` | `WHERE body_data->>'ring_size_1' = '12'` |
| `audit_logs` | `metadata` | `WHERE metadata @> '{"action": "update"}'` |

### 3.4 组合索引（高频查询场景）

| 表 | 索引列 | 查询场景 |
|----|--------|---------|
| `materials` | `(status, warehouse_id, big_cate_id)` | 库存列表：按状态+仓库+分类筛选 |
| `materials` | `(status, inbound_date)` | 在库超期查询 |
| `sales` | `(sale_date, status)` | 销售报表：按日期+状态查询 |
| `stock_logs` | `(material_id, created_at)` | 饰品流转记录：按饰品+时间 |
| `audit_logs` | `(module, action, created_at)` | 审计日志：按模块+操作+时间 |

---

## 4. 数据库迁移顺序

迁移文件按依赖关系排序，共 17 个迁移。

### Migration 001: enable_extensions

```sql
-- 启用必要扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
```

### Migration 002: organizations

创建 `organizations` 表。

### Migration 003: roles_permissions

创建 `roles`、`permissions`、`user_roles`、`role_permissions` 四张表。

### Migration 004: users

创建 `users` 表，依赖 `organizations`。

### Migration 005: audit_login_logs

创建 `audit_logs`、`login_logs` 两张表，依赖 `users`。

### Migration 006: categories_styles

创建 `categories`、`styles` 两张表。`styles` 依赖 `categories`。

### Migration 007: vendors

创建 `vendors` 表，依赖 `users`（service_user_id）。

### Migration 008: configs_warehouses

创建 `configs`、`warehouses` 两张表。`warehouses` 依赖 `users`（manager_id）。

### Migration 009: purchase_orders

创建 `purchase_orders`、`purchase_order_items` 两张表。

### Migration 010: inbound_orders

创建 `inbound_orders`、`inbound_order_items` 两张表。

### Migration 011: materials_stock_logs

创建 `materials`、`stock_logs` 两张表。这是核心表，依赖 `categories`、`styles`、`warehouses`、`vendors`、`inbound_orders`。

### Migration 012: sales

创建 `sales`、`sale_items`、`sale_payments`、`point_events` 四张表。

### Migration 013: outbound_extended（Phase 2）

创建 `lend_orders`、`lend_order_items`、`modify_orders`、`dispose_orders`、`dispose_order_items` 五张表。

### Migration 014: stock_checks（Phase 2）

创建 `stock_checks`、`stock_check_items` 两张表。

### Migration 015: finance（Phase 2）

创建 `charges`、`receivables`、`payables`、`transactions` 四张表。

### Migration 016: files（Phase 2）

创建 `files`、`file_relations` 两张表。

### Migration 017: labels（Phase 3）

创建 `labels`、`label_items` 两张表。

---

## 5. 种子数据

### 5.1 组织

```sql
INSERT INTO organizations (id, org_name, org_code, status) VALUES
  ('a0000000-0000-0000-0000-000000000001', '六月天使珠宝', 'JLTS', 1);
```

### 5.2 管理员用户

```sql
-- 密码: admin123 (bcrypt hash)
INSERT INTO users (id, username, password_hash, real_name, org_id, status, must_change_password)
VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'admin',
  '$2b$10$dummyHashForSeedDataOnlyReplaceOnProduction',
  '系统管理员',
  'a0000000-0000-0000-0000-000000000001',
  1,
  TRUE
);
```

> 实际部署时需用 `bcrypt('admin123', 10)` 生成真实哈希。

### 5.3 角色

```sql
INSERT INTO roles (id, role_name, description, data_scope, data_visible_days, view_cost, status) VALUES
  ('b0000000-0000-0000-0000-000000000001', '系统管理员',   '系统最高权限，管理所有模块',     'ALL',          0,   TRUE,  1),
  ('b0000000-0000-0000-0000-000000000002', '采购管理员',   '负责采购和入库管理',           'ALL',          365, TRUE,  1),
  ('b0000000-0000-0000-0000-000000000003', '后台运营管理', '日常运营管理（运营）',          'ALL',          365, FALSE, 1),
  ('b0000000-0000-0000-0000-000000000004', '平台运营管理', '摄影及平台管理',               'ORG',          90,  FALSE, 1),
  ('b0000000-0000-0000-0000-000000000005', '销售顾问',     '销售开单与客户管理',            'SELF_AND_SUB', 90,  FALSE, 1),
  ('b0000000-0000-0000-0000-000000000006', '辅助后台管理', '辅助后台操作',                'ORG',          30,  FALSE, 1);
```

### 5.4 管理员角色绑定

```sql
INSERT INTO user_roles (user_id, role_id) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');
```

### 5.5 权限定义

```sql
-- 一级菜单
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, path, icon, status) VALUES
  ('c0000001-0000-0000-0000-000000000001', NULL, '系统管理',   'system',         'MENU',      1,  '/system',         'SettingOutlined',  1),
  ('c0000001-0000-0000-0000-000000000002', NULL, '基础设置',   'base',           'MENU',      2,  '/base',           'DatabaseOutlined', 1),
  ('c0000001-0000-0000-0000-000000000003', NULL, '采购管理',   'purchase',       'MENU',      3,  '/purchase',       'ShoppingOutlined', 1),
  ('c0000001-0000-0000-0000-000000000004', NULL, '库存管理',   'inventory',      'MENU',      4,  '/inventory',      'InboxOutlined',    1),
  ('c0000001-0000-0000-0000-000000000005', NULL, '销售管理',   'sale',           'MENU',      5,  '/sale',           'ShopOutlined',     1),
  ('c0000001-0000-0000-0000-000000000006', NULL, '出库管理',   'outbound',       'MENU',      6,  '/outbound',       'SendOutlined',     1),
  ('c0000001-0000-0000-0000-000000000007', NULL, '财务管理',   'finance',        'MENU',      7,  '/finance',        'PayCircleOutlined',1),
  ('c0000001-0000-0000-0000-000000000008', NULL, '统计报表',   'report',         'MENU',      8,  '/report',         'BarChartOutlined', 1),
  ('c0000001-0000-0000-0000-000000000009', NULL, '工作台',     'dashboard',      'MENU',      0,  '/dashboard',      'HomeOutlined',     1);

-- 二级菜单：系统管理
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, path, status) VALUES
  ('c0000002-0000-0000-0000-000000000001', 'c0000001-0000-0000-0000-000000000001', '角色管理', 'system:role',     'MENU', 1, '/system/role',     1),
  ('c0000002-0000-0000-0000-000000000002', 'c0000001-0000-0000-0000-000000000001', '权限管理', 'system:permission','MENU', 2, '/system/permission',1),
  ('c0000002-0000-0000-0000-000000000003', 'c0000001-0000-0000-0000-000000000001', '用户管理', 'system:user',     'MENU', 3, '/system/user',     1),
  ('c0000002-0000-0000-0000-000000000004', 'c0000001-0000-0000-0000-000000000001', '日志管理', 'system:log',      'MENU', 4, '/system/log',      1);

-- 二级菜单：基础设置
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, path, status) VALUES
  ('c0000003-0000-0000-0000-000000000001', 'c0000001-0000-0000-0000-000000000002', '分类维护', 'base:category',   'MENU', 1, '/base/category',   1),
  ('c0000003-0000-0000-0000-000000000002', 'c0000001-0000-0000-0000-000000000002', '款式维护', 'base:style',      'MENU', 2, '/base/style',      1),
  ('c0000003-0000-0000-0000-000000000003', 'c0000001-0000-0000-0000-000000000002', '客商维护', 'base:vendor',     'MENU', 3, '/base/vendor',     1),
  ('c0000003-0000-0000-0000-000000000004', 'c0000001-0000-0000-0000-000000000002', '配置管理', 'base:config',     'MENU', 4, '/base/config',     1),
  ('c0000003-0000-0000-0000-000000000005', 'c0000001-0000-0000-0000-000000000002', '仓库管理', 'base:warehouse',  'MENU', 5, '/base/warehouse',  1);

-- 二级菜单：采购管理
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, path, status) VALUES
  ('c0000004-0000-0000-0000-000000000001', 'c0000001-0000-0000-0000-000000000003', '采购单',   'purchase:order',  'MENU', 1, '/purchase/order',  1),
  ('c0000004-0000-0000-0000-000000000002', 'c0000001-0000-0000-0000-000000000003', '入库单',   'purchase:inbound','MENU', 2, '/purchase/inbound',1);

-- 二级菜单：库存管理
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, path, status) VALUES
  ('c0000005-0000-0000-0000-000000000001', 'c0000001-0000-0000-0000-000000000004', '库存维护', 'inventory:material','MENU',1,'/inventory/material',1),
  ('c0000005-0000-0000-0000-000000000002', 'c0000001-0000-0000-0000-000000000004', '库存明细', 'inventory:detail',  'MENU',2,'/inventory/detail',  1),
  ('c0000005-0000-0000-0000-000000000003', 'c0000001-0000-0000-0000-000000000004', '盘点单',   'inventory:check',   'MENU',3,'/inventory/check',   1);

-- 二级菜单：销售管理
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, path, status) VALUES
  ('c0000006-0000-0000-0000-000000000001', 'c0000001-0000-0000-0000-000000000005', '销售开单', 'sale:create',     'MENU', 1, '/sale/create',     1),
  ('c0000006-0000-0000-0000-000000000002', 'c0000001-0000-0000-0000-000000000005', '销售列表', 'sale:list',       'MENU', 2, '/sale/list',       1);

-- 操作权限（每个二级菜单的 CRUD 操作）
INSERT INTO permissions (id, parent_id, permission_name, permission_code, type, sort_order, status) VALUES
  -- 角色
  ('d0000001-0000-0000-0000-000000000001', 'c0000002-0000-0000-0000-000000000001', '创建角色', 'system:role:create',    'OPERATION', 1, 1),
  ('d0000001-0000-0000-0000-000000000002', 'c0000002-0000-0000-0000-000000000001', '编辑角色', 'system:role:update',    'OPERATION', 2, 1),
  ('d0000001-0000-0000-0000-000000000003', 'c0000002-0000-0000-0000-000000000001', '删除角色', 'system:role:delete',    'OPERATION', 3, 1),
  -- 用户
  ('d0000002-0000-0000-0000-000000000001', 'c0000002-0000-0000-0000-000000000003', '创建用户', 'system:user:create',    'OPERATION', 1, 1),
  ('d0000002-0000-0000-0000-000000000002', 'c0000002-0000-0000-0000-000000000003', '编辑用户', 'system:user:update',    'OPERATION', 2, 1),
  ('d0000002-0000-0000-0000-000000000003', 'c0000002-0000-0000-0000-000000000003', '删除用户', 'system:user:delete',    'OPERATION', 3, 1),
  ('d0000002-0000-0000-0000-000000000004', 'c0000002-0000-0000-0000-000000000003', '重置密码', 'system:user:resetPwd',  'OPERATION', 4, 1),
  -- 分类
  ('d0000003-0000-0000-0000-000000000001', 'c0000003-0000-0000-0000-000000000001', '创建分类', 'base:category:create',  'OPERATION', 1, 1),
  ('d0000003-0000-0000-0000-000000000002', 'c0000003-0000-0000-0000-000000000001', '编辑分类', 'base:category:update',  'OPERATION', 2, 1),
  ('d0000003-0000-0000-0000-000000000003', 'c0000003-0000-0000-0000-000000000001', '删除分类', 'base:category:delete',  'OPERATION', 3, 1),
  -- 款式
  ('d0000004-0000-0000-0000-000000000001', 'c0000003-0000-0000-0000-000000000002', '创建款式', 'base:style:create',     'OPERATION', 1, 1),
  ('d0000004-0000-0000-0000-000000000002', 'c0000003-0000-0000-0000-000000000002', '编辑款式', 'base:style:update',     'OPERATION', 2, 1),
  ('d0000004-0000-0000-0000-000000000003', 'c0000003-0000-0000-0000-000000000002', '删除款式', 'base:style:delete',     'OPERATION', 3, 1),
  -- 客商
  ('d0000005-0000-0000-0000-000000000001', 'c0000003-0000-0000-0000-000000000003', '创建客商', 'base:vendor:create',    'OPERATION', 1, 1),
  ('d0000005-0000-0000-0000-000000000002', 'c0000003-0000-0000-0000-000000000003', '编辑客商', 'base:vendor:update',    'OPERATION', 2, 1),
  ('d0000005-0000-0000-0000-000000000003', 'c0000003-0000-0000-0000-000000000003', '删除客商', 'base:vendor:delete',    'OPERATION', 3, 1),
  -- 采购单
  ('d0000006-0000-0000-0000-000000000001', 'c0000004-0000-0000-0000-000000000001', '创建采购', 'purchase:order:create', 'OPERATION', 1, 1),
  ('d0000006-0000-0000-0000-000000000002', 'c0000004-0000-0000-0000-000000000001', '编辑采购', 'purchase:order:update', 'OPERATION', 2, 1),
  ('d0000006-0000-0000-0000-000000000003', 'c0000004-0000-0000-0000-000000000001', '删除采购', 'purchase:order:delete', 'OPERATION', 3, 1),
  -- 入库单
  ('d0000007-0000-0000-0000-000000000001', 'c0000004-0000-0000-0000-000000000002', '创建入库', 'purchase:inbound:create','OPERATION',1, 1),
  ('d0000007-0000-0000-0000-000000000002', 'c0000004-0000-0000-0000-000000000002', '确认入库', 'purchase:inbound:confirm','OPERATION',2, 1),
  -- 销售开单
  ('d0000008-0000-0000-0000-000000000001', 'c0000006-0000-0000-0000-000000000001', '创建销售', 'sale:create:create',    'OPERATION', 1, 1),
  ('d0000008-0000-0000-0000-000000000002', 'c0000006-0000-0000-0000-000000000001', '确认销售', 'sale:create:confirm',   'OPERATION', 2, 1),
  ('d0000008-0000-0000-0000-000000000003', 'c0000006-0000-0000-0000-000000000001', '取消销售', 'sale:create:cancel',    'OPERATION', 3, 1),
  -- 库存
  ('d0000009-0000-0000-0000-000000000001', 'c0000005-0000-0000-0000-000000000001', '编辑库存', 'inventory:material:update','OPERATION',1,1),
  ('d0000009-0000-0000-0000-000000000002', 'c0000005-0000-0000-0000-000000000001', '导出库存', 'inventory:material:export','OPERATION',2,1);
```

### 5.6 系统管理员角色权限（全量）

```sql
-- 为系统管理员角色分配所有权限
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'b0000000-0000-0000-0000-000000000001', id FROM permissions WHERE status = 1;
```

### 5.7 16 个大类初始数据

```sql
INSERT INTO categories (id, cate_name, cate_code, level, sort_order, status) VALUES
  ('e0000001-0000-0000-0000-000000000001', '珍珠',     'ZZ',   1,  1,  1),
  ('e0000001-0000-0000-0000-000000000002', '钻石',     'ZS',   1,  2,  1),
  ('e0000001-0000-0000-0000-000000000003', '翡翠',     'FC',   1,  3,  1),
  ('e0000001-0000-0000-0000-000000000004', '足金',     'ZJ',   1,  4,  1),
  ('e0000001-0000-0000-0000-000000000005', 'K金',      'KJ',   1,  5,  1),
  ('e0000001-0000-0000-0000-000000000006', '铂金',     'BJ',   1,  6,  1),
  ('e0000001-0000-0000-0000-000000000007', '银饰',     'YS',   1,  7,  1),
  ('e0000001-0000-0000-0000-000000000008', '红宝石',   'HBS',  1,  8,  1),
  ('e0000001-0000-0000-0000-000000000009', '蓝宝石',   'LBS',  1,  9,  1),
  ('e0000001-0000-0000-0000-000000000010', '祖母绿',   'ZML',  1, 10,  1),
  ('e0000001-0000-0000-0000-000000000011', '碧玺',     'BQ',   1, 11,  1),
  ('e0000001-0000-0000-0000-000000000012', '和田玉',   'HTY',  1, 12,  1),
  ('e0000001-0000-0000-0000-000000000013', '琥珀',     'HP',   1, 13,  1),
  ('e0000001-0000-0000-0000-000000000014', '水晶',     'SJ',   1, 14,  1),
  ('e0000001-0000-0000-0000-000000000015', '珍珠项链', 'ZZXL', 1, 15,  1),
  ('e0000001-0000-0000-0000-000000000016', '其他',     'QT',   1, 16,  1);
```

### 5.8 默认配置项

```sql
-- 入库配置
INSERT INTO configs (config_group, config_key, config_value, description, value_type) VALUES
  ('INBOUND', 'auto_generate_code',     'true',    '入库自动生成饰品编码',          'BOOLEAN'),
  ('INBOUND', 'code_prefix_format',     '{big_cate}-{small_cate}-{seq}', '编码格式', 'STRING'),
  ('INBOUND', 'require_cert_no',        'false',   '入库是否必须填写证书号',        'BOOLEAN'),
  ('INBOUND', 'default_warehouse',      '',        '默认入库仓库 ID',              'STRING'),
  ('INBOUND', 'barcode_prefix',         'HY',      '条码前缀',                     'STRING');

-- 销售配置
INSERT INTO configs (config_group, config_key, config_value, description, value_type) VALUES
  ('SALE', 'points_rate',              '1',       '积分比率：每消费1元获得积分',    'NUMBER'),
  ('SALE', 'allow_partial_payment',    'true',    '允许部分收款',                  'BOOLEAN'),
  ('SALE', 'stock_deduct_on',          'confirm', '库存扣减时机：confirm 确认时 / ship 发货时', 'STRING'),
  ('SALE', 'allow_below_cost',         'false',   '是否允许低于成本价销售',         'BOOLEAN'),
  ('SALE', 'default_discount',         '10',      '默认折扣（10 = 不打折）',        'NUMBER');

-- 财务费用配置
INSERT INTO configs (config_group, config_key, config_value, description, value_type) VALUES
  ('FINANCE', 'expense_categories',    '["办公费","差旅费","水电费","房租","人工费","其他"]', '费用分类列表', 'JSON'),
  ('FINANCE', 'require_approval',      'true',    '费用是否需要审批',              'BOOLEAN'),
  ('FINANCE', 'approval_threshold',    '1000',    '超过此金额需要审批（元）',       'NUMBER');

-- 顾客配置
INSERT INTO configs (config_group, config_key, config_value, description, value_type) VALUES
  ('CUSTOMER', 'auto_create_vendor',   'true',    '销售时自动创建新客户',           'BOOLEAN'),
  ('CUSTOMER', 'default_vendor_type',  'CUSTOMER', '默认客商类型',                'STRING'),
  ('CUSTOMER', 'points_expire_months', '24',      '积分过期月数（0 = 永不过期）',   'NUMBER');

-- 采购配置
INSERT INTO configs (config_group, config_key, config_value, description, value_type) VALUES
  ('PURCHASE', 'default_currency',     'CNY',     '默认采购币种',                  'STRING'),
  ('PURCHASE', 'exchange_rate_source', 'manual',  '汇率来源：manual 手动 / api 接口', 'STRING'),
  ('PURCHASE', 'allow_excess_inbound', 'false',   '入库是否允许超出采购数量',       'BOOLEAN');

-- 收支配置
INSERT INTO configs (config_group, config_key, config_value, description, value_type) VALUES
  ('PAYMENT', 'payment_methods',       '["CASH","WECHAT","ALIPAY","BANK_CARD","OTHER"]', '收款方式列表', 'JSON'),
  ('PAYMENT', 'default_payment_method','CASH',    '默认收款方式',                  'STRING');
```

### 5.9 默认仓库

```sql
INSERT INTO warehouses (id, warehouse_name, warehouse_code, status) VALUES
  ('f0000001-0000-0000-0000-000000000001', '默认仓库', 'WH001', 1);
```

---

## 6. 完整 SQL DDL（核心表）

以下为系统管理域和核心业务表的完整 DDL，供直接使用。

```sql
-- ============================================================
-- Migration 001: enable_extensions
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 自定义 UUID v7 生成函数（基于 timestamp + random）
CREATE OR REPLACE FUNCTION uuid_generate_v7()
RETURNS UUID AS $$
BEGIN
    RETURN encode(
        set_bit(
            set_bit(
                -- 48 bits timestamp (ms since epoch)
                (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::BIGINT::BYTEA || 
                -- 74 bits random
                gen_random_bytes(10),
                -- Set version bits (0111 = v7)
                6, 0
            ),
            7, 1
        ) || 
        -- Set variant bits (10xx)
        set_bit(
            set_bit(
                gen_random_bytes(2),
                6, 1
            ),
            7, 0
        ) || gen_random_bytes(8),
        'hex'
    )::UUID;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- Migration 002: organizations
-- ============================================================
CREATE TABLE organizations (
    id         UUID        PRIMARY KEY DEFAULT uuid_generate_v7(),
    org_name   VARCHAR(100) NOT NULL,
    org_code   VARCHAR(50)  NOT NULL,
    parent_id  UUID         REFERENCES organizations(id),
    status     SMALLINT     NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,
    created_by UUID,
    updated_by UUID
);

CREATE UNIQUE INDEX uk_organizations_org_code 
    ON organizations (org_code) WHERE deleted_at IS NULL;
CREATE INDEX idx_organizations_parent_id 
    ON organizations (parent_id);

-- ============================================================
-- Migration 003: roles + permissions + user_roles + role_permissions
-- ============================================================
CREATE TABLE roles (
    id                 UUID         PRIMARY KEY DEFAULT uuid_generate_v7(),
    role_name          VARCHAR(50)  NOT NULL,
    description        VARCHAR(200),
    data_scope         VARCHAR(20)  NOT NULL DEFAULT 'SELF' 
                        CHECK (data_scope IN ('ALL','ORG','SELF','SELF_AND_SUB')),
    data_visible_days  INTEGER      NOT NULL DEFAULT 365,
    view_cost          BOOLEAN      NOT NULL DEFAULT FALSE,
    status             SMALLINT     NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at         TIMESTAMPTZ,
    created_by         UUID,
    updated_by         UUID
);

CREATE INDEX idx_roles_status ON roles (status);

CREATE TABLE permissions (
    id              UUID         PRIMARY KEY DEFAULT uuid_generate_v7(),
    parent_id       UUID         REFERENCES permissions(id),
    permission_name VARCHAR(50)  NOT NULL,
    permission_code VARCHAR(100) NOT NULL,
    type            VARCHAR(10)  NOT NULL CHECK (type IN ('MENU','OPERATION')),
    sort_order      INTEGER      NOT NULL DEFAULT 0,
    path            VARCHAR(200),
    icon            VARCHAR(50),
    status          SMALLINT     NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ,
    created_by      UUID,
    updated_by      UUID
);

CREATE UNIQUE INDEX uk_permissions_code 
    ON permissions (permission_code) WHERE deleted_at IS NULL;
CREATE INDEX idx_permissions_parent_id ON permissions (parent_id);
CREATE INDEX idx_permissions_type ON permissions (type);

CREATE TABLE user_roles (
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id    UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE role_permissions (
    role_id       UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID        NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by    UUID,
    PRIMARY KEY (role_id, permission_id)
);

-- ============================================================
-- Migration 004: users
-- ============================================================
CREATE TABLE users (
    id                    UUID         PRIMARY KEY DEFAULT uuid_generate_v7(),
    username              VARCHAR(50)  NOT NULL,
    password_hash         VARCHAR(200) NOT NULL,
    real_name             VARCHAR(50)  NOT NULL,
    phone                 VARCHAR(20),
    email                 VARCHAR(100),
    avatar_url            VARCHAR(500),
    org_id                UUID         NOT NULL REFERENCES organizations(id),
    status                SMALLINT     NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
    last_login_at         TIMESTAMPTZ,
    password_changed_at   TIMESTAMPTZ,
    must_change_password  BOOLEAN      NOT NULL DEFAULT FALSE,
    failed_login_count    SMALLINT     NOT NULL DEFAULT 0,
    locked_until          TIMESTAMPTZ,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at            TIMESTAMPTZ,
    created_by            UUID,
    updated_by            UUID
);

CREATE UNIQUE INDEX uk_users_username 
    ON users (username) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_org_id ON users (org_id);
CREATE INDEX idx_users_status ON users (status);

-- ============================================================
-- Migration 005: audit_logs + login_logs
-- ============================================================
CREATE TABLE audit_logs (
    id          BIGSERIAL    PRIMARY KEY,
    user_id     UUID         REFERENCES users(id),
    action      VARCHAR(50)  NOT NULL,
    module      VARCHAR(50)  NOT NULL,
    target_type VARCHAR(50),
    target_id   UUID,
    metadata    JSONB        NOT NULL DEFAULT '{}',
    ip_address  VARCHAR(45),
    user_agent  VARCHAR(500),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs (user_id);
CREATE INDEX idx_audit_logs_module_action ON audit_logs (module, action);
CREATE INDEX idx_audit_logs_target ON audit_logs (target_type, target_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at);
CREATE INDEX idx_audit_logs_metadata ON audit_logs USING GIN (metadata);

CREATE TABLE login_logs (
    id            BIGSERIAL    PRIMARY KEY,
    user_id       UUID         REFERENCES users(id),
    username      VARCHAR(50)  NOT NULL,
    login_time    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    ip_address    VARCHAR(45),
    user_agent    VARCHAR(500),
    login_result  VARCHAR(10)  NOT NULL CHECK (login_result IN ('SUCCESS','FAILED')),
    fail_reason   VARCHAR(100)
);

CREATE INDEX idx_login_logs_user_id ON login_logs (user_id);
CREATE INDEX idx_login_logs_login_time ON login_logs (login_time);
CREATE INDEX idx_login_logs_login_result ON login_logs (login_result);

-- ============================================================
-- Migration 006: categories + styles
-- ============================================================
CREATE TABLE categories (
    id         UUID         PRIMARY KEY DEFAULT uuid_generate_v7(),
    parent_id  UUID         REFERENCES categories(id),
    cate_name  VARCHAR(50)  NOT NULL,
    cate_code  VARCHAR(20)  NOT NULL,
    level      SMALLINT     NOT NULL CHECK (level IN (1, 2)),
    sort_order INTEGER      NOT NULL DEFAULT 0,
    status     SMALLINT     NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
    icon       VARCHAR(50),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,
    created_by UUID,
    updated_by UUID
);

CREATE UNIQUE INDEX uk_categories_cate_code 
    ON categories (cate_code) WHERE deleted_at IS NULL;
CREATE INDEX idx_categories_parent_id ON categories (parent_id);
CREATE INDEX idx_categories_level ON categories (level);

CREATE TABLE styles (
    id           UUID         PRIMARY KEY DEFAULT uuid_generate_v7(),
    big_cate_id  UUID         NOT NULL REFERENCES categories(id),
    small_cate_id UUID        REFERENCES categories(id),
    series       VARCHAR(50),
    style_no     VARCHAR(50)  NOT NULL,
    style_name   VARCHAR(100) NOT NULL,
    metal_purity VARCHAR(50),
    description  TEXT,
    status       SMALLINT     NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at   TIMESTAMPTZ,
    created_by   UUID,
    updated_by   UUID
);

CREATE UNIQUE INDEX uk_styles_style_no 
    ON styles (style_no) WHERE deleted_at IS NULL;
CREATE INDEX idx_styles_big_cate_id ON styles (big_cate_id);
CREATE INDEX idx_styles_small_cate_id ON styles (small_cate_id);
CREATE INDEX idx_styles_style_name ON styles USING GIN (style_name gin_trgm_ops);

-- ============================================================
-- Migration 007: vendors
-- ============================================================
CREATE TABLE vendors (
    id                   UUID         PRIMARY KEY DEFAULT uuid_generate_v7(),
    vendor_code          VARCHAR(30)  NOT NULL,
    vendor_name          VARCHAR(100) NOT NULL,
    vendor_type          VARCHAR(20)  NOT NULL DEFAULT 'CUSTOMER' 
                          CHECK (vendor_type IN ('CUSTOMER','SUPPLIER','BOTH')),
    vendor_category      VARCHAR(20),
    contact_person       VARCHAR(50),
    phone                VARCHAR(20),
    email                VARCHAR(100),
    address              VARCHAR(200),
    province             VARCHAR(50),
    city                 VARCHAR(50),
    district             VARCHAR(50),
    gender               VARCHAR(5) CHECK (gender IN ('M','F','')),
    birthday             DATE,
    wechat               VARCHAR(100),
    wechat_nickname      VARCHAR(100),
    referrer_name        VARCHAR(50),
    body_data            JSONB        NOT NULL DEFAULT '{}',
    points_balance       DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_points_earned  DECIMAL(12,2) NOT NULL DEFAULT 0,
    service_user_id      UUID         REFERENCES users(id),
    remarks              TEXT,
    status               SMALLINT     NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at           TIMESTAMPTZ,
    created_by           UUID,
    updated_by           UUID
);

CREATE UNIQUE INDEX uk_vendors_vendor_code 
    ON vendors (vendor_code) WHERE deleted_at IS NULL;
CREATE INDEX idx_vendors_vendor_type ON vendors (vendor_type);
CREATE INDEX idx_vendors_phone ON vendors (phone);
CREATE INDEX idx_vendors_vendor_name ON vendors USING GIN (vendor_name gin_trgm_ops);
CREATE INDEX idx_vendors_body_data ON vendors USING GIN (body_data);

-- ============================================================
-- Migration 011: materials (核心表)
-- ============================================================
CREATE TABLE materials (
    id                  UUID          PRIMARY KEY DEFAULT uuid_generate_v7(),
    mater_code          VARCHAR(30)   NOT NULL,
    barcode             VARCHAR(50)   NOT NULL,
    mater_name          VARCHAR(100)  NOT NULL,
    big_cate_id         UUID          NOT NULL REFERENCES categories(id),
    small_cate_id       UUID          REFERENCES categories(id),
    style_id            UUID          REFERENCES styles(id),
    warehouse_id        UUID          NOT NULL REFERENCES warehouses(id),
    vendor_id           UUID          REFERENCES vendors(id),
    status              VARCHAR(20)   NOT NULL DEFAULT 'IN_STOCK' 
                        CHECK (status IN ('IN_STOCK','SOLD','LENT','DISPOSED','MODIFYING','RETURNED')),
    quantity            INTEGER       NOT NULL DEFAULT 1,
    weight              DECIMAL(12,3),
    total_weight        DECIMAL(12,3),
    unit_cost           DECIMAL(14,2) NOT NULL DEFAULT 0,
    total_cost          DECIMAL(14,2) NOT NULL DEFAULT 0,
    selling_price       DECIMAL(14,2),
    cert_no             VARCHAR(50),
    domestic_cert_no    VARCHAR(50),
    location            VARCHAR(50),
    main_image_url      VARCHAR(500),
    inbound_date        TIMESTAMPTZ,
    inbound_order_id    UUID          REFERENCES inbound_orders(id),
    available_quantity  INTEGER       NOT NULL DEFAULT 1,
    ext_data            JSONB         NOT NULL DEFAULT '{}',
    version             INTEGER       NOT NULL DEFAULT 1,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ,
    created_by          UUID,
    updated_by          UUID
);

-- 唯一约束
CREATE UNIQUE INDEX uk_materials_mater_code 
    ON materials (mater_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uk_materials_barcode 
    ON materials (barcode) WHERE deleted_at IS NULL;

-- 外键索引
CREATE INDEX idx_materials_big_cate_id ON materials (big_cate_id);
CREATE INDEX idx_materials_small_cate_id ON materials (small_cate_id);
CREATE INDEX idx_materials_warehouse_id ON materials (warehouse_id);
CREATE INDEX idx_materials_vendor_id ON materials (vendor_id);

-- 状态与日期索引
CREATE INDEX idx_materials_status ON materials (status);
CREATE INDEX idx_materials_inbound_date ON materials (inbound_date);

-- 模糊搜索索引
CREATE INDEX idx_materials_mater_code_trgm 
    ON materials USING GIN (mater_code gin_trgm_ops);
CREATE INDEX idx_materials_mater_name_trgm 
    ON materials USING GIN (mater_name gin_trgm_ops);

-- JSONB 索引
CREATE INDEX idx_materials_ext_data ON materials USING GIN (ext_data);

-- 组合查询索引（库存列表最常用）
CREATE INDEX idx_materials_composite_query 
    ON materials (status, warehouse_id, big_cate_id);

-- ============================================================
-- Migration 011: stock_logs (库存流水)
-- ============================================================
CREATE TABLE stock_logs (
    id              BIGSERIAL     PRIMARY KEY,
    material_id     UUID          NOT NULL REFERENCES materials(id),
    material_code   VARCHAR(30)   NOT NULL,
    action_type     VARCHAR(20)   NOT NULL 
                    CHECK (action_type IN (
                        'INBOUND','SALE','RETURN','LEND','RETURN_LEND',
                        'ADJUST','MODIFY','DISPOSE','TRANSFER'
                    )),
    quantity_before INTEGER       NOT NULL,
    quantity_change INTEGER       NOT NULL,
    quantity_after  INTEGER       NOT NULL,
    reference_type  VARCHAR(50),
    reference_id    UUID,
    operator_id     UUID          NOT NULL REFERENCES users(id),
    warehouse_id    UUID          REFERENCES warehouses(id),
    remarks         TEXT,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_stock_logs_material_id ON stock_logs (material_id);
CREATE INDEX idx_stock_logs_material_code ON stock_logs (material_code);
CREATE INDEX idx_stock_logs_action_type ON stock_logs (action_type);
CREATE INDEX idx_stock_logs_reference ON stock_logs (reference_type, reference_id);
CREATE INDEX idx_stock_logs_operator_id ON stock_logs (operator_id);
CREATE INDEX idx_stock_logs_warehouse_id ON stock_logs (warehouse_id);
CREATE INDEX idx_stock_logs_created_at ON stock_logs (created_at);
```

> 其余 Phase 2 / Phase 3 表的 DDL 结构与上述一致，按第 2 节表结构定义编写即可。此处不再逐一列出，在对应迁移文件中生成。

---

## 7. ER 关系图

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ organizations│     │    roles     │     │ permissions  │
│              │     │              │     │  (tree)      │
└──────┬───────┘     └──────┬───────┘     └──────┬───────┘
       │                    │                    │
       │ 1:N                │ M:N                │ M:N
       ▼                    ▼                    ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    users     │◄────│  user_roles  │     │role_permiss. │
│              │     └──────────────┘     └──────────────┘
└──┬───────────┘
   │
   │ writes
   ▼
┌──────────────┐     ┌──────────────┐
│  audit_logs  │     │  login_logs  │
│ (immutable)  │     │ (immutable)  │
└──────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────┐
│  categories  │     │   styles     │
│  (tree)      │◄────│              │
└──────┬───────┘     └──────────────┘
       │
       ├─────────────────────────────────────┐
       │                                     │
       ▼                                     ▼
┌──────────────┐                      ┌──────────────┐
│   vendors    │                      │  warehouses  │
│  (客商)      │                      │              │
└──────┬───────┘                      └──────┬───────┘
       │                                     │
       │         ┌───────────────────┐       │
       │         │                   │       │
       ├────────►│    materials      │◄──────┤
       │         │  (饰品/库存)      │       │
       │         └───────┬───────────┘       │
       │                 │                   │
       │                 │ 1:N               │
       │                 ▼                   │
       │         ┌──────────────┐            │
       │         │  stock_logs  │            │
       │         │ (immutable)  │            │
       │         └──────────────┘            │
       │                                     │
       │         ┌───────────────────┐       │
       │         │                   │       │
       ├────────►│  inbound_orders   │◄──────┤
       │         │  (入库单)         │       │
       │         └───────┬───────────┘       │
       │                 │ 1:N               │
       │                 ▼                   │
       │         ┌───────────────────┐       │
       │         │inbound_order_items│       │
       │         │  (入库明细)       │       │
       │         └───────────────────┘       │
       │                                     │
       │         ┌───────────────────┐       │
       │         │                   │       │
       ├────────►│ purchase_orders   │       │
       │         │  (采购单)         │       │
       │         └───────┬───────────┘       │
       │                 │ 1:N               │
       │                 ▼                   │
       │         ┌───────────────────┐       │
       │         │purchase_order_its │       │
       │         └───────────────────┘       │
       │                                     │
       │         ┌───────────────────┐       │
       │         │                   │       │
       ├────────►│     sales         │       │
       │         │  (销售单)         │       │
       │         └──┬─────────┬──────┘       │
       │            │ 1:N     │ 1:N          │
       │            ▼         ▼              │
       │  ┌──────────────┐ ┌──────────────┐ │
       │  │  sale_items  │ │sale_payments │ │
       │  └──────────────┘ └──────────────┘ │
       │                                     │
       │         ┌───────────────────┐       │
       │         │                   │       │
       └────────►│  point_events     │       │
                 │  (积分流水)       │       │
                 └───────────────────┘       │
                                             │
         Phase 2 关系（结构同上）              │
         ┌─────────────────────────┐         │
         │ lend_orders / items     │◄────────┤
         │ modify_orders           │         │
         │ dispose_orders / items  │◄────────┘
         │ stock_checks / items    │
         │ charges / receivables   │
         │ payables / transactions │
         │ files / file_relations  │
         └─────────────────────────┘
```

---

## 8. 设计约束与注意事项

### 8.1 库存并发控制

饰品表 (`materials`) 使用双重并发保护策略：

1. **乐观锁**：`version` 字段。更新时 `UPDATE materials SET ... , version = version + 1 WHERE id = :id AND version = :old_version`。若 `affected rows = 0` 则抛出并发冲突异常，由上层重试。

2. **行级锁**：库存扣减场景使用 `SELECT * FROM materials WHERE id = :id FOR UPDATE`，在事务内锁定行直到提交。适用于销售确认时的库存扣减（ADR-005）。

### 8.2 软删除一致性

- 所有业务表使用 `deleted_at` 软删除
- 唯一约束使用 `WHERE deleted_at IS NULL` 条件索引，允许删除后重建同名记录
- 删除操作记录到 `audit_logs`

### 8.3 JSONB 字段使用规范

- 所有 JSONB 字段默认值设为 `'{}'`，不允许 NULL
- 查询使用 PostgreSQL JSONB 操作符：`@>` 包含、`->>` 文本取值、`#>` 路径取值
- GIN 索引支持 `@>` 操作符的高效查询
- 不对 JSONB 内部键建立 NOT NULL 约束（灵活性），由应用层校验

### 8.4 单号生成规则

所有单据编号使用 `{前缀}{yyyyMMdd}{4位流水号}` 格式，在数据库层通过事务 + 序列保证唯一：

| 单据类型 | 前缀 | 示例 |
|----------|------|------|
| 采购单 | CG | CG202605250001 |
| 入库单 | RK | RK202605250001 |
| 销售单 | XS | XS202605250001 |
| 借出单 | JC | JC202605250001 |
| 改款单 | GK | GK202605250001 |
| 处置单 | CZ | CZ202605250001 |
| 盘点单 | PD | PD202605250001 |
| 费用单 | FY | FY202605250001 |

流水号按天重置，通过 `SELECT COUNT(*) + 1` 并加锁生成，或使用 PostgreSQL 序列。

### 8.5 TypeORM 映射说明

使用 TypeORM 定义 Entity 时需注意：

- UUID 主键：`@PrimaryColumn({ type: 'uuid', default: () => 'uuid_generate_v7()' })`
- 软删除：`@DeleteDateColumn({ type: 'timestamptz' })`
- JSONB：`@Column({ type: 'jsonb', default: '{}' })`
- 枚举字段使用 `VARCHAR` + `CHECK` 约束，不使用 PostgreSQL ENUM 类型（避免迁移困难）
- 乐观锁：`@VersionColumn()` 对应 `version` 字段
- 时区：`@CreateDateColumn({ type: 'timestamptz' })`
