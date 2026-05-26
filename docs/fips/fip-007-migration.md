# FIP-007: 数据迁移方案

> 示例珠宝公司 ERP 系统数据迁移完整技术方案：从老系统 PHP + MySQL 到新系统 NestJS + PostgreSQL 16

---

## 1. 迁移策略概览

### 1.1 总体策略

采用 **Big Bang 切换 + 并行运行验证** 策略。在迁移窗口内完成全量数据迁移，切换后老系统保留只读模式 3 个月作为兜底。

| 维度 | 老系统 | 新系统 |
|------|--------|--------|
| 后端 | PHP 原生（无框架） | NestJS + TypeScript |
| 数据库 | MySQL（版本待确认） | PostgreSQL 16 |
| 主键 | INT auto_increment | UUID v7 |
| 字符编码 | 待确认（可能 GBK/GB2312） | UTF-8 |
| 文件存储 | 服务器本地磁盘 | MinIO / 阿里云 OSS |

### 1.2 核心风险

**无源代码访问** — 所有迁移逻辑必须基于逆向工程：

1. 数据库 schema 需从 MySQL 导出后分析
2. 字段映射需结合 UI 走查记录与数据库结构交叉验证
3. 业务规则（编号生成、库存扣减、汇率计算）需从运行系统推断

### 1.3 迁移范围评估

| 数据类别 | 预估数据量 | 迁移难度 | 优先级 |
|---------|-----------|---------|--------|
| 用户/角色/权限 | ~6 用户、6 角色 | 低 | P0 |
| 基础数据（分类/款式/客商） | 数百~数千条 | 低 | P0 |
| 库存数据（饰品/物料） | 数千~数万件 | 高 | P0 |
| 历史单据（采购/销售/出入库） | 数月~数年 | 高 | P1 |
| 财务数据（费用/应收/应付） | 数月~数年 | 高 | P1 |
| 微信生态（兑换/保单/手机） | 数百条 | 中 | P2 |
| 配置项 | 6 个 Tab 页 | 中 | P0 |
| 图片文件 | 待评估 | 中 | P1 |

---

## 2. 迁移前准备

### 2.1 老系统调研清单

以下所有项目必须在迁移窗口开启前至少 2 周完成：

| # | 检查项 | 负责人 | 状态 | 备注 |
|---|--------|--------|------|------|
| 1 | 获取老系统服务器 SSH 权限 | 运维 | [ ] | 需联系原开发者或服务器管理员 |
| 2 | 获取 MySQL 数据库访问权限（root 或只读账号） | 运维 | [ ] | 优先获取只读权限即可 |
| 3 | 导出老系统完整数据库 schema（`mysqldump --no-data`） | 后端 | [ ] | 用于字段映射分析 |
| 4 | 确认老系统 MySQL 版本（`SELECT VERSION()`） | 后端 | [ ] | 影响导出工具选择 |
| 5 | 评估每张表的数据量（`SELECT COUNT(*) FROM <table>`） | 后端 | [ ] | 用于估算迁移时间 |
| 6 | 确认数据导出方式：mysqldump / CSV / SELECT INTO OUTFILE | 后端 | [ ] | 推荐 mysqldump + CSV 组合 |
| 7 | 确认老系统字符编码（`SHOW VARIABLES LIKE 'character%'`） | 后端 | [ ] | 如果非 UTF-8 需要转码 |
| 8 | 确认老系统排序规则（`SHOW VARIABLES LIKE 'collation%'`） | 后端 | [ ] | 影响中文字段排序 |
| 9 | 导出老系统完整数据快照（`mysqldump --single-transaction`） | 后端 | [ ] | 用于离线开发和测试迁移脚本 |
| 10 | 记录所有配置项的当前值（6 个 Tab 页逐一截图） | 业务 | [ ] | 入库配置/销售配置/财务费用/顾客配置/采购配置/收支配置 |
| 11 | 确认单据编号当前序列号（采购单/入库单/销售单/盘点单等） | 业务 | [ ] | 用于新系统编号生成器起始值 |
| 12 | 确认图片文件存储路径和总量 | 运维 | [ ] | 评估迁移到 MinIO 的时间 |
| 13 | 确认老系统数据库所有外键关系 | 后端 | [ ] | 用于数据导入顺序规划 |
| 14 | 检测数据质量问题（重复/空值/非法值） | 后端 | [ ] | 建立清理规则 |
| 15 | 获取老系统运行时配置（PHP 版本、MySQL 配置） | 运维 | [ ] | 用于排查兼容性问题 |

### 2.2 数据质量预检

在编写迁移脚本前，对老系统数据执行以下探查性查询：

```sql
-- 1. 每张表的行数统计
SELECT table_name, table_rows
FROM information_schema.tables
WHERE table_schema = 'old_erp_db'
ORDER BY table_rows DESC;

-- 2. 检查重复数据
SELECT mater_code, COUNT(*)
FROM mater GROUP BY mater_code HAVING COUNT(*) > 1;

-- 3. 检查孤立引用（外键指向不存在的记录）
SELECT m.* FROM mater m
LEFT JOIN cate c ON m.big_cate_id = c.id
WHERE c.id IS NULL AND m.big_cate_id IS NOT NULL;

-- 4. 检查空值分布
SELECT
  COUNT(*) AS total,
  SUM(CASE WHEN barcode IS NULL OR barcode = '' THEN 1 ELSE 0 END) AS null_barcode,
  SUM(CASE WHEN cost_price IS NULL OR cost_price = 0 THEN 1 ELSE 0 END) AS null_cost
FROM mater;

-- 5. 检查编码异常
SELECT id, mater_code, HEX(mater_code)
FROM mater
WHERE mater_code != CONVERT(mater_code USING utf8mb4)
LIMIT 100;

-- 6. 检查日期异常
SELECT * FROM mater WHERE in_date > CURDATE() OR in_date < '2010-01-01';
```

### 2.3 数据映射准备流程

```
老系统数据库 Schema 导出
        │
        ▼
与 UI 走查记录交叉比对 ←── docs/erp-data-model.md
        │                       docs/modules_summary.json
        ▼
建立字段映射表 (§3.2)
        │
        ▼
识别数据质量问题 ←── §2.2 探查结果
        │
        ▼
定义清理规则 (§3.3)
        │
        ▼
编写迁移脚本 (§6)
```

---

## 3. 数据映射规则

### 3.1 主键映射策略

**核心原则**：所有 INT auto_increment 主键映射为 UUID v7，通过映射表维护关联关系。

```sql
-- 映射表定义（在迁移 PostgreSQL 实例中创建）
CREATE TABLE migration_id_map (
    old_id       INTEGER       NOT NULL,
    old_table    VARCHAR(64)   NOT NULL,
    new_uuid     UUID          NOT NULL,
    migrated_at  TIMESTAMPTZ   DEFAULT NOW(),
    PRIMARY KEY (old_id, old_table)
);

CREATE INDEX idx_migration_id_map_uuid ON migration_id_map (new_uuid);
CREATE INDEX idx_migration_id_map_table ON migration_id_map (old_table);
```

**外键更新流程**：

```
1. 迁移父表（如 categories）→ 写入 migration_id_map
2. 迁移子表（如 materials）→ 查询 migration_id_map 将 big_cate_id 替换为 UUID
3. 所有引用该父表的外键同理处理
```

**迁移顺序约束**（依赖拓扑排序）：

```
organizations → roles → permissions → users
    → categories → styles → warehouses → vendors
        → purchase_orders → purchase_order_items
            → materials
                → inbound_orders → inbound_order_items
                → sales → sale_items → sale_payments
                → outbound_orders → outbound_order_items
                → lend_returns
                → stock_checks → stock_check_items
            → charges → receives → pays → recall_records
            → wx_exchanges → wx_policies → mobile_binds
```

### 3.2 字段映射详细表

#### 3.2.1 organizations（组织）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| org | id | INT | organizations | id | UUID v7 | 查 migration_id_map |
| org | org_name | VARCHAR(100) | organizations | name | VARCHAR(100) | 直接映射 |
| — | — | — | organizations | code | VARCHAR(20) | 自动生成: `ORG-{流水号}` |
| — | — | — | organizations | status | VARCHAR(20) | 默认 `'ACTIVE'` |
| — | — | — | organizations | created_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | organizations | updated_at | TIMESTAMPTZ | 默认 `NOW()` |

#### 3.2.2 roles（角色）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| role | id | INT | roles | id | UUID v7 | 查 migration_id_map |
| role | role_name | VARCHAR(50) | roles | name | VARCHAR(50) | 直接映射 |
| role | role_desc | VARCHAR(200) | roles | description | TEXT | NULL → `NULL` |
| role | data_days | INT | roles | data_visibility_days | INTEGER | 直接映射 |
| role | view_cost | BOOLEAN | roles | can_view_cost | BOOLEAN | 直接映射 |
| — | — | — | roles | status | VARCHAR(20) | 默认 `'ACTIVE'` |
| — | — | — | roles | created_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | roles | updated_at | TIMESTAMPTZ | 默认 `NOW()` |

**现有角色映射**：

| 老系统角色名称 | 新系统角色代码 | 说明 |
|--------------|--------------|------|
| 系统管理员 | `ADMIN` | 超级管理员 |
| 采购管理员 | `PURCHASE_MANAGER` | 采购相关操作 |
| 后台运营管理 | `BACKEND_OPS` | 运营相关操作 |
| 平台运营管理 | `PLATFORM_OPS` | 摄影/内容相关 |
| 销售顾问 | `SALES_CONSULTANT` | 销售相关操作 |
| 辅助后台管理 | `BACKEND_ASSIST` | 辅助操作 |

#### 3.2.3 users（用户）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| user | id | INT | users | id | UUID v7 | 查 migration_id_map |
| user | username | VARCHAR(50) | users | username | VARCHAR(50) | 直接映射 |
| user | password | VARCHAR(200) | users | password_hash | VARCHAR(200) | 见 §3.3 密码转换 |
| user | real_name | VARCHAR(50) | users | real_name | VARCHAR(50) | 直接映射 |
| user | org_id | INT | users | org_id | UUID | 查 migration_id_map |
| user | role_id | INT | user_roles | role_id | UUID | 拆分为关联表 |
| user | status | TINYINT | users | status | VARCHAR(20) | 0→`'DISABLED'` 1→`'ACTIVE'` |
| — | — | — | users | must_change_password | BOOLEAN | 默认 `TRUE`（首次登录强制改密） |
| — | — | — | users | last_login_at | TIMESTAMPTZ | `NULL` |
| — | — | — | users | created_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | users | updated_at | TIMESTAMPTZ | 默认 `NOW()` |

#### 3.2.4 categories（分类）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| cate | id | INT | categories | id | UUID v7 | 查 migration_id_map |
| cate | parent_id | INT | categories | parent_id | UUID | NULL→`NULL`；非空查 migration_id_map |
| cate | cate_name | VARCHAR(50) | categories | name | VARCHAR(50) | 直接映射 |
| cate | cate_type | ENUM | categories | level | SMALLINT | `'big'`→`1` `'small'`→`2` |
| cate | sort_order | INT | categories | sort_order | INTEGER | 直接映射；NULL→`0` |
| — | — | — | categories | code | VARCHAR(20) | 自动生成: 大类取拼音首字母（ZZ/ZZS/HS等） |
| — | — | — | categories | status | VARCHAR(20) | 默认 `'ACTIVE'` |
| — | — | — | categories | created_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | categories | updated_at | TIMESTAMPTZ | 默认 `NOW()` |

**现有大类映射**：

| 老系统大类名 | 新系统代码 | 排序 |
|------------|-----------|------|
| 珍珠 | `ZZ` | 1 |
| 钻石 | `ZS` | 2 |
| 其它宝石 | `QTBS` | 3 |
| 琥珀 | `HP` | 4 |
| 翡翠 | `FC` | 5 |
| 配件 | `PJ` | 6 |
| 足金 | `ZJ` | 7 |
| 改款镶嵌 | `GPXQ` | 8 |
| 木制品 | `MZP` | 9 |
| 赠送 | `ZS2` | 10 |
| 活动 | `HD` | 11 |
| 时尚珠宝 | `SSZS` | 12 |
| 大牌 | `DP` | 13 |
| 卡梅奥 | `KMO` | 14 |
| 非洲翠 | `FZC` | 15 |
| 和田玉 | `HTY` | 16 |

#### 3.2.5 styles（款式）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| style | id | INT | styles | id | UUID v7 | 查 migration_id_map |
| style | big_cate_id | INT | styles | big_cate_id | UUID | 查 migration_id_map |
| style | small_cate_id | INT | styles | small_cate_id | UUID | NULL→`NULL`；查 migration_id_map |
| style | series | VARCHAR(50) | styles | series | VARCHAR(50) | 直接映射 |
| style | style_no | VARCHAR(50) | styles | style_no | VARCHAR(50) | 直接映射 |
| style | style_name | VARCHAR(100) | styles | name | VARCHAR(100) | 直接映射 |
| style | quality_no | VARCHAR(50) | styles | quality_no | VARCHAR(50) | 直接映射 |
| style | shape | VARCHAR(50) | styles | shape | VARCHAR(50) | 直接映射 |
| style | www_url | VARCHAR(500) | styles | url | VARCHAR(500) | 直接映射 |
| style | remark | TEXT | styles | remark | TEXT | 直接映射 |
| — | — | — | styles | status | VARCHAR(20) | 默认 `'ACTIVE'` |
| — | — | — | styles | created_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | styles | updated_at | TIMESTAMPTZ | 默认 `NOW()` |

#### 3.2.6 vendors（客商）

此表字段最多（22 个），包含珠宝行业特有的客户身体数据，需映射为 JSONB。

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| vendor | id | INT | vendors | id | UUID v7 | 查 migration_id_map |
| vendor | vendor_no | VARCHAR(30) | vendors | vendor_no | VARCHAR(30) | 直接映射 |
| vendor | vendor_name | VARCHAR(100) | vendors | name | VARCHAR(100) | 直接映射 |
| vendor | vendor_type | ENUM | vendors | type | VARCHAR(20) | `'供应商'`→`'SUPPLIER'` `'工厂'`→`'FACTORY'` `'客户'`→`'CUSTOMER'` |
| vendor | vendor_category | ENUM | vendors | category | VARCHAR(20) | `'个人'`→`'PERSONAL'` `'同行'`→`'PEER'` `'BNI'`→`'BNI'` `'贵人圈'`→`'VIP_CIRCLE'` `'视频号'`→`'VIDEO_ACCOUNT'` |
| vendor | points | DECIMAL(12,2) | vendors | points | DECIMAL(12,2) | 直接映射；NULL→`0` |
| vendor | wx_nickname | VARCHAR(100) | vendors | wx_nickname | VARCHAR(100) | 直接映射 |
| vendor | wx_id | VARCHAR(100) | vendors | wx_id | VARCHAR(100) | 直接映射 |
| vendor | referrer_name | VARCHAR(50) | vendors | referrer_name | VARCHAR(50) | 直接映射 |
| vendor | bind_mobile | VARCHAR(20) | vendors | bind_mobile | VARCHAR(20) | 直接映射 |
| vendor | mobile | VARCHAR(20) | vendors | mobile | VARCHAR(20) | 直接映射 |
| vendor | address | VARCHAR(200) | vendors | address | VARCHAR(200) | 直接映射 |
| vendor | birthday | DATE | vendors | birthday | DATE | 直接映射 |
| vendor | service_user_id | INT | vendors | service_user_id | UUID | 查 migration_id_map |
| vendor | remark | TEXT | vendors | remark | TEXT | 直接映射 |
| vendor | ring_size_1 | VARCHAR(10) | vendors | body_data | JSONB | 见下方 JSONB 映射 |
| vendor | ring_hand_1 | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | ring_finger_1 | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | ring_size_2 | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | ring_hand_2 | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | ring_finger_2 | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | wrist_size | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | ear_hole_dist | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| vendor | ear_lobe_thick | VARCHAR(10) | vendors | body_data | JSONB | 同上 |
| — | — | — | vendors | status | VARCHAR(20) | 默认 `'ACTIVE'` |
| — | — | — | vendors | created_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | vendors | updated_at | TIMESTAMPTZ | 默认 `NOW()` |
| — | — | — | vendors | deleted_at | TIMESTAMPTZ | `NULL` |

**body_data JSONB 结构**：

```json
{
  "ring_measurements": [
    {
      "index": 1,
      "size": "12",
      "hand": "左手",
      "finger": "无名指"
    },
    {
      "index": 2,
      "size": "13",
      "hand": "右手",
      "finger": "中指"
    }
  ],
  "wrist_size": "16.5",
  "ear": {
    "hole_distance": "2.0",
    "lobe_thickness": "0.5"
  }
}
```

**转换函数伪代码**：

```typescript
function mapVendorBodyData(old: OldVendor): object {
  const bodyData: any = {};

  // 戒指数据
  const rings = [];
  if (old.ring_size_1 || old.ring_hand_1 || old.ring_finger_1) {
    rings.push({
      index: 1,
      size: old.ring_size_1 || null,
      hand: old.ring_hand_1 || null,
      finger: old.ring_finger_1 || null,
    });
  }
  if (old.ring_size_2 || old.ring_hand_2 || old.ring_finger_2) {
    rings.push({
      index: 2,
      size: old.ring_size_2 || null,
      hand: old.ring_hand_2 || null,
      finger: old.ring_finger_2 || null,
    });
  }
  if (rings.length > 0) bodyData.ring_measurements = rings;

  // 手腕数据
  if (old.wrist_size) bodyData.wrist_size = old.wrist_size;

  // 耳部数据
  if (old.ear_hole_dist || old.ear_lobe_thick) {
    bodyData.ear = {
      hole_distance: old.ear_hole_dist || null,
      lobe_thickness: old.ear_lobe_thick || null,
    };
  }

  return Object.keys(bodyData).length > 0 ? bodyData : null;
}
```

#### 3.2.7 materials（饰品/库存 — 核心实体）

这是系统中最关键的实体，需要最高级别的迁移精度。

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| mater | id | INT | materials | id | UUID v7 | 查 migration_id_map |
| mater | mater_code | VARCHAR(30) | materials | code | VARCHAR(30) | 直接映射；验证唯一性 |
| mater | barcode | VARCHAR(50) | materials | barcode | VARCHAR(50) | 直接映射；验证唯一性 |
| mater | name | VARCHAR(100) | materials | name | VARCHAR(100) | 直接映射 |
| mater | big_cate_id | INT | materials | big_cate_id | UUID | 查 migration_id_map |
| mater | small_cate_id | INT | materials | small_cate_id | UUID | 查 migration_id_map |
| mater | series | VARCHAR(50) | materials | series | VARCHAR(50) | 直接映射 |
| mater | style_id | INT | materials | style_id | UUID | 查 migration_id_map |
| mater | quantity | INT | materials | quantity | INTEGER | 直接映射 |
| mater | weight | DECIMAL(12,3) | materials | weight | DECIMAL(12,3) | 直接映射 |
| mater | gold_weight | DECIMAL(12,3) | materials | gold_weight | DECIMAL(12,3) | 直接映射 |
| mater | stone_weight | DECIMAL(12,3) | materials | stone_weight | DECIMAL(12,3) | 直接映射 |
| mater | cost_price | DECIMAL(14,2) | materials | cost_price | DECIMAL(14,2) | 直接映射 |
| mater | sale_price | DECIMAL(14,2) | materials | sale_price | DECIMAL(14,2) | 直接映射 |
| mater | tag_price | DECIMAL(14,2) | materials | tag_price | DECIMAL(14,2) | 直接映射 |
| mater | cert_no | VARCHAR(50) | materials | cert_no | VARCHAR(50) | 直接映射 |
| mater | material | VARCHAR(50) | materials | material | VARCHAR(50) | 直接映射 |
| mater | warehouse_id | INT | materials | warehouse_id | UUID | 查 migration_id_map |
| mater | location | VARCHAR(50) | materials | location | VARCHAR(50) | 直接映射 |
| mater | status | ENUM | materials | status | VARCHAR(20) | 见下方状态映射 |
| mater | image_url | VARCHAR(500) | materials | image_url | VARCHAR(500) | 直接映射；图片文件单独迁移 |
| mater | pur_order_id | INT | materials | source_purchase_order_id | UUID | 查 migration_id_map |
| mater | in_date | DATE | materials | in_date | DATE | 直接映射 |
| mater | remark | TEXT | materials | remark | TEXT | 直接映射 |
| — | — | — | materials | ext_data | JSONB | 预留扩展字段 `{}` |
| — | — | — | materials | days_in_stock | INTEGER | `CURRENT_DATE - in_date` |
| — | — | — | materials | created_at | TIMESTAMPTZ | `in_date::TIMESTAMPTZ` 或 `NOW()` |
| — | — | — | materials | updated_at | TIMESTAMPTZ | `NOW()` |
| — | — | — | materials | deleted_at | TIMESTAMPTZ | `NULL` |

**materials 状态映射**：

| 老系统状态（推测中文值） | 新系统状态 | 说明 |
|---------------------|-----------|------|
| 在库 | `IN_STOCK` | 库存中 |
| 已售 | `SOLD` | 已销售出库 |
| 借出 | `LENT_OUT` | 借出中 |
| 处置 | `DISPOSED` | 已处置（报废/折价） |
| 改款中 | `REMODELING` | 正在改款加工 |

#### 3.2.8 purchase_orders（采购单）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| pur_order | id | INT | purchase_orders | id | UUID v7 | 查 migration_id_map |
| pur_order | bill_no | VARCHAR(30) | purchase_orders | bill_no | VARCHAR(30) | 直接映射 |
| pur_order | doc_no | VARCHAR(30) | purchase_orders | doc_no | VARCHAR(30) | 直接映射 |
| pur_order | bill_date | DATETIME | purchase_orders | bill_date | TIMESTAMPTZ | 见 §3.3 日期转换 |
| pur_order | vendor_id | INT | purchase_orders | vendor_id | UUID | 查 migration_id_map |
| pur_order | buyer_id | INT | purchase_orders | buyer_id | UUID | 查 migration_id_map（users） |
| pur_order | total_weight | DECIMAL(12,3) | purchase_orders | total_weight | DECIMAL(12,3) | 直接映射 |
| pur_order | total_count | INT | purchase_orders | total_count | INTEGER | 直接映射 |
| pur_order | total_amount | DECIMAL(14,2) | purchase_orders | total_amount | DECIMAL(14,2) | 直接映射 |
| pur_order | rmb_amount | DECIMAL(14,2) | purchase_orders | rmb_amount | DECIMAL(14,2) | 直接映射 |
| pur_order | exchange_rate | DECIMAL(10,4) | purchase_orders | exchange_rate | DECIMAL(10,4) | 直接映射 |
| pur_order | remark | TEXT | purchase_orders | remark | TEXT | 直接映射 |
| pur_order | status | ENUM | purchase_orders | status | VARCHAR(20) | 见下方状态映射 |
| — | — | — | purchase_orders | created_at | TIMESTAMPTZ | `bill_date` |
| — | — | — | purchase_orders | updated_at | TIMESTAMPTZ | `NOW()` |
| — | — | — | purchase_orders | created_by | UUID | `buyer_id` 的 UUID |
| — | — | — | purchase_orders | deleted_at | TIMESTAMPTZ | `NULL` |

**采购单状态映射**：

| 老系统状态 | 新系统状态 | 说明 |
|-----------|-----------|------|
| 草稿 | `DRAFT` | 初始状态 |
| 已入库 | `COMPLETED` | 已完成入库 |
| 已关闭 | `CLOSED` | 手动关闭 |

#### 3.2.9 inbound_orders（入库单）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| mater_hand | id | INT | inbound_orders | id | UUID v7 | 查 migration_id_map |
| mater_hand | bill_no | VARCHAR(30) | inbound_orders | bill_no | VARCHAR(30) | 直接映射 |
| mater_hand | bill_date | DATE | inbound_orders | bill_date | TIMESTAMPTZ | 见 §3.3 日期转换 |
| mater_hand | vendor_id | INT | inbound_orders | vendor_id | UUID | 查 migration_id_map |
| mater_hand | pur_order_id | INT | inbound_orders | purchase_order_id | UUID | 查 migration_id_map |
| mater_hand | in_type | ENUM | inbound_orders | inbound_type | VARCHAR(20) | `'采购入库'`→`'PURCHASE'` `'退货入库'`→`'RETURN'` `'其他'`→`'OTHER'` |
| mater_hand | warehouse_id | INT | inbound_orders | warehouse_id | UUID | 查 migration_id_map |
| mater_hand | mater_id | INT | inbound_orders | — | — | 见 inbound_order_items |
| mater_hand | status | ENUM | inbound_orders | status | VARCHAR(20) | 映射规则同采购单 |
| — | — | — | inbound_orders | total_quantity | INTEGER | 从关联饰品汇总 |
| — | — | — | inbound_orders | total_weight | DECIMAL(12,3) | 从关联饰品汇总 |
| — | — | — | inbound_orders | total_cost | DECIMAL(14,2) | 从关联饰品汇总 |
| — | — | — | inbound_orders | created_at | TIMESTAMPTZ | `bill_date` |
| — | — | — | inbound_orders | updated_at | TIMESTAMPTZ | `NOW()` |
| — | — | — | inbound_orders | created_by | UUID | 从采购单继承 |
| — | — | — | inbound_orders | deleted_at | TIMESTAMPTZ | `NULL` |

**入库单明细 (inbound_order_items)**：老系统入库单与饰品是 1:1 关系（每个入库单对应一件饰品）。新系统支持 1:N（一个入库单包含多件饰品）。迁移时，每条老系统入库单生成一条 inbound_order_item。

| 老字段 | 新字段 | 转换规则 |
|--------|--------|----------|
| mater_hand.mater_id | inbound_order_items.material_id | 查 migration_id_map（materials） |
| mater（关联的饰品属性） | inbound_order_items.quantity | 从关联 mater 取 |
| mater（关联的饰品属性） | inbound_order_items.weight | 从关联 mater 取 |
| mater（关联的饰品属性） | inbound_order_items.cost_price | 从关联 mater 取 |

#### 3.2.10 sales（销售单）

| 老表 | 老字段 | 老类型 | 新表 | 新字段 | 新类型 | 转换规则 |
|------|--------|--------|------|--------|--------|----------|
| sale | id | INT | sales | id | UUID v7 | 查 migration_id_map |
| sale | bill_no | VARCHAR(30) | sales | bill_no | VARCHAR(30) | 直接映射 |
| sale | sale_date | DATETIME | sales | sale_date | TIMESTAMPTZ | 见 §3.3 日期转换 |
| sale | sale_user_id | INT | sales | seller_id | UUID | 查 migration_id_map（users） |
| sale | vendor_id | INT | sales | customer_id | UUID | 查 migration_id_map（vendors） |
| sale | plan_send_date | DATE | sales | planned_ship_date | DATE | 直接映射 |
| sale | total_amount | DECIMAL(14,2) | sales | total_amount | DECIMAL(14,2) | 直接映射 |
| sale | received_amount | DECIMAL(14,2) | sales | received_amount | DECIMAL(14,2) | 直接映射 |
| sale | status | ENUM | sales | status | VARCHAR(20) | 见下方状态映射 |
| sale | remark | TEXT | sales | remark | TEXT | 直接映射 |
| — | — | — | sales | payment_status | VARCHAR(20) | 根据金额计算（见下方） |
| — | — | — | sales | created_at | TIMESTAMPTZ | `sale_date` |
| — | — | — | sales | updated_at | TIMESTAMPTZ | `NOW()` |
| — | — | — | sales | created_by | UUID | `seller_id` |
| — | — | — | sales | deleted_at | TIMESTAMPTZ | `NULL` |

**销售单状态映射**：

| 老系统状态 | 新系统状态 | 说明 |
|-----------|-----------|------|
| 待发货 | `PENDING` | 待发货 |
| 已发货 | `SHIPPED` | 已发货 |
| 已完成 | `COMPLETED` | 已完成 |

**payment_status 计算**：

```
IF received_amount >= total_amount THEN 'PAID'
ELSE IF received_amount > 0 THEN 'PARTIAL'
ELSE 'UNPAID'
```

**销售明细 (sale_items)**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| sale_item | id | sale_items | id | UUID v7 |
| sale_item | sale_id | sale_items | sale_id | 查 migration_id_map（sales） |
| sale_item | mater_id | sale_items | material_id | 查 migration_id_map（materials） |
| sale_item | price | sale_items | unit_price | 直接映射 |
| sale_item | discount | sale_items | discount | 直接映射（如 0.95 表示 95 折） |
| sale_item | quantity | sale_items | quantity | 直接映射 |
| — | — | sale_items | line_total | `unit_price * quantity * discount` |
| — | — | sale_items | created_at | 继承 sale.sale_date |

#### 3.2.11 财务模块

**charges（费用）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| charge | id | charges | id | UUID v7 |
| charge | charge_date | charges | charge_date | DATE 直接映射 |
| charge | charge_type | charges | charge_type | VARCHAR 直接映射 |
| charge | amount | charges | amount | DECIMAL 直接映射 |
| charge | summary | charges | summary | VARCHAR 直接映射 |
| charge | handler_id | charges | handler_id | 查 migration_id_map（users） |
| charge | check_status | charges | approval_status | `'待审核'`→`'PENDING'` `'已通过'`→`'APPROVED'` `'已拒绝'`→`'REJECTED'` |
| charge | checker_id | charges | approver_id | 查 migration_id_map（users） |
| — | — | charges | created_at | `charge_date::TIMESTAMPTZ` |
| — | — | charges | updated_at | `NOW()` |

**receives（应收）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| receive | id | receives | id | UUID v7 |
| receive | vendor_id | receives | customer_id | 查 migration_id_map（vendors） |
| receive | sale_id | receives | sale_id | 查 migration_id_map（sales） |
| receive | receivable_amount | receives | receivable_amount | DECIMAL 直接映射 |
| receive | received_amount | receives | received_amount | DECIMAL 直接映射 |
| receive | balance | receives | remaining_amount | DECIMAL 直接映射 |
| receive | due_date | receives | due_date | DATE 直接映射 |

**pays（应付）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| pay | id | pays | id | UUID v7 |
| pay | vendor_id | pays | supplier_id | 查 migration_id_map（vendors） |
| pay | pur_order_id | pays | purchase_order_id | 查 migration_id_map（purchase_orders） |
| pay | payable_amount | pays | payable_amount | DECIMAL 直接映射 |
| pay | paid_amount | pays | paid_amount | DECIMAL 直接映射 |
| pay | balance | pays | remaining_amount | DECIMAL 直接映射 |

**recall_records（收付记录）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| recall | id | recall_records | id | UUID v7 |
| recall | recall_date | recall_records | record_date | DATE 直接映射 |
| recall | recall_type | recall_records | type | `'收入'`→`'INCOME'` `'支出'`→`'EXPENSE'` |
| recall | amount | recall_records | amount | DECIMAL 直接映射 |
| recall | counterparty | recall_records | counterparty | VARCHAR 直接映射 |
| recall | ref_bill_no | recall_records | ref_bill_no | VARCHAR 直接映射 |
| recall | handler_id | recall_records | handler_id | 查 migration_id_map（users） |

#### 3.2.12 其他出库单据

**事务发料单 (outbound_orders — 事务发料类型)**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| send_out | id | outbound_orders | id | UUID v7 |
| send_out | bill_no | outbound_orders | bill_no | 直接映射 |
| send_out | bill_date | outbound_orders | bill_date | TIMESTAMPTZ |
| send_out | receiver | outbound_orders | receiver | 直接映射 |
| send_out | reason | outbound_orders | reason | 直接映射 |
| send_out | status | outbound_orders | status | 映射为标准状态 |
| — | — | outbound_orders | outbound_type | 固定值 `'MATERIAL_ISSUE'` |

**借出归还单 (lend_returns)**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| lend_return | id | lend_returns | id | UUID v7 |
| lend_return | bill_no | lend_returns | bill_no | 直接映射 |
| lend_return | lend_date | lend_returns | lend_date | DATE |
| lend_return | borrower | lend_returns | borrower | 直接映射 |
| lend_return | return_date | lend_returns | return_date | DATE |
| lend_return | mater_id | lend_returns | material_id | 查 migration_id_map |
| lend_return | status | lend_returns | status | `'借出'`→`'LENT'` `'已归还'`→`'RETURNED'` |

**盘点单 (stock_checks + stock_check_items)**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| check | id | stock_checks | id | UUID v7 |
| check | bill_no | stock_checks | bill_no | 直接映射 |
| check | check_date | stock_checks | check_date | DATE |
| check | warehouse_id | stock_checks | warehouse_id | 查 migration_id_map |
| check | status | stock_checks | status | `'进行中'`→`'IN_PROGRESS'` `'已完成'`→`'COMPLETED'` |
| check_item | id | stock_check_items | id | UUID v7 |
| check_item | check_id | stock_check_items | stock_check_id | 查 migration_id_map |
| check_item | mater_id | stock_check_items | material_id | 查 migration_id_map |
| check_item | system_qty | stock_check_items | system_quantity | 直接映射 |
| check_item | actual_qty | stock_check_items | actual_quantity | 直接映射 |
| check_item | diff_qty | stock_check_items | diff_quantity | 直接映射 |

#### 3.2.13 微信生态

**wx_exchanges（兑换记录）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| wx_exchange | id | wx_exchanges | id | UUID v7 |
| wx_exchange | vendor_id | wx_exchanges | customer_id | 查 migration_id_map |
| wx_exchange | points_used | wx_exchanges | points_used | 直接映射 |
| wx_exchange | gift_item | wx_exchanges | gift_item | 直接映射 |
| wx_exchange | exchange_date | wx_exchanges | exchanged_at | TIMESTAMPTZ |

**wx_policies（电子保单）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| wx_sale | id | wx_policies | id | UUID v7 |
| wx_sale | sale_id | wx_policies | sale_id | 查 migration_id_map |
| wx_sale | vendor_id | wx_policies | customer_id | 查 migration_id_map |
| wx_sale | policy_no | wx_policies | policy_no | 直接映射 |

**mobile_binds（手机绑定）**：

| 老表 | 老字段 | 新表 | 新字段 | 转换规则 |
|------|--------|------|--------|----------|
| mobile_bind | id | mobile_binds | id | UUID v7 |
| mobile_bind | vendor_id | mobile_binds | customer_id | 查 migration_id_map |
| mobile_bind | mobile | mobile_binds | mobile | 直接映射 |
| mobile_bind | bind_date | mobile_binds | bound_at | TIMESTAMPTZ |
| mobile_bind | status | mobile_binds | status | 直接映射或转英文 |

### 3.3 特殊转换规则

#### 3.3.1 日期格式转换

```typescript
// MySQL datetime → PostgreSQL timestamptz
// 假设老系统数据库时区为中国标准时间 (UTC+8)

function convertDateToTimestamptz(mysqlDate: string | null): Date | null {
  if (!mysqlDate || mysqlDate === '0000-00-00' || mysqlDate === '0000-00-00 00:00:00') {
    return null;
  }
  // MySQL datetime 存储为无时区字符串，需要明确指定为 Asia/Shanghai
  const parsed = new Date(mysqlDate + '+08:00');
  if (isNaN(parsed.getTime())) {
    // 记录异常到 migration_errors
    return null;
  }
  return parsed;
}
```

**异常日期处理规则**：

| 异常值 | 处理方式 |
|--------|----------|
| `0000-00-00` | 转 `NULL`，记录到 migration_errors |
| `0000-00-00 00:00:00` | 转 `NULL`，记录到 migration_errors |
| 未来日期（大于当前日期） | 保留原值，标记 warning |
| 远古日期（早于 2010-01-01） | 保留原值，标记 warning |

#### 3.3.2 字符编码转换

```bash
# 导出时指定编码
mysqldump --default-character-set=utf8mb4 \
  --single-transaction \
  --routines \
  --triggers \
  old_erp_db > old_erp_dump.sql

# 如果老系统是 GBK/GB2312 编码
mysqldump --default-character-set=gbk \
  --single-transaction \
  old_erp_db | iconv -f gbk -t utf-8 > old_erp_dump_utf8.sql
```

**编码检测脚本**：

```sql
-- 检测数据库字符集
SHOW VARIABLES LIKE 'character_set_database';
SHOW VARIABLES LIKE 'character_set_client';

-- 检测是否有乱码
SELECT id, HEX(mater_code), LENGTH(mater_code), CHAR_LENGTH(mater_code)
FROM mater
WHERE LENGTH(mater_code) != CHAR_LENGTH(mater_code)
LIMIT 20;
```

#### 3.3.3 布尔值转换

```typescript
// MySQL TINYINT(1) → PostgreSQL BOOLEAN
function convertTinyIntToBoolean(value: number | null): boolean | null {
  if (value === null) return null;
  return value !== 0; // 0→false, 1→true, 其他非零→true
}
```

#### 3.3.4 JSON/JSONB 转换

```typescript
// 老系统可能存储的 JSON 字符串 → PostgreSQL JSONB
function convertToJsonb(value: string | null): object | null {
  if (!value || value.trim() === '') return null;
  try {
    const parsed = JSON.parse(value);
    return parsed;
  } catch {
    // 非标准 JSON，尝试修复常见问题
    // 1. 单引号 → 双引号
    // 2. 尾部逗号
    // 3. 记录异常
    return null;
  }
}
```

#### 3.3.5 软删除转换

```typescript
// 老系统可能用 is_deleted (TINYINT) 或 status 标识删除
// 新系统使用 deleted_at (TIMESTAMPTZ)

function convertSoftDelete(isDeleted: boolean, deletedAt?: string): Date | null {
  if (deletedAt) return new Date(deletedAt);
  if (isDeleted) return new Date(); // 如果被标记删除但没有时间戳，用迁移时间
  return null;
}
```

#### 3.3.6 密码哈希转换

**策略**：老系统密码（推测 MD5）无法迁移到 bcrypt。所有用户必须重置密码。

```typescript
// 迁移时处理
function migratePassword(oldPasswordHash: string): string {
  // 方案1: 生成随机临时密码，标记 must_change_password = true
  const tempPassword = generateSecureRandom(12);
  const bcryptHash = await bcrypt.hash(tempPassword, 12);
  return bcryptHash;
  // 临时密码通过邮件/短信发送给用户
  // 或者: 设置 must_change_password = true，首次登录时强制修改
}

// 方案2 (兼容验证): 如果老系统是 MD5
// 存储老 MD5 hash，登录时先尝试 MD5 验证，通过后自动升级为 bcrypt
// 这样用户可以用原密码登录，体验更好

// migration 中:
// users.password_hash = '$legacy-md5$' + old_md5_hash
// users.must_change_password = false  // 不强制改密
// users.password_version = 'LEGACY_MD5'

// 登录验证逻辑:
// if (user.password_version === 'LEGACY_MD5') {
//   if (md5(input) === extractLegacyHash(user.password_hash)) {
//     // 验证通过，升级为 bcrypt
//     user.password_hash = await bcrypt.hash(input, 12);
//     user.password_version = 'BCRYPT';
//     await userRepo.save(user);
//     return valid;
//   }
// }
```

**推荐方案**：使用方案2（兼容验证），减少用户迁移摩擦。

---

## 4. 迁移阶段

### 4.1 阶段总览

```
Phase 0          Phase 1          Phase 2          Phase 3          Phase 4          Phase 5          Phase 6
环境准备          基础数据          库存数据          历史单据          财务数据          微信数据          最终验证
(1 周)           (1 周)           (1 周)           (2 周)           (1 周)           (0.5 周)         (1 周)
─────────────────────────────────────────────────────────────────────────────────────────────────────────────
│                │                │                │                │                │                │
▼                ▼                ▼                ▼                ▼                ▼                ▼
搭建 PG 实例      organizations    materials        purchase_orders  charges          wx_exchanges     结构校验
migration_id_map  roles            (含条码校验)      inbound_orders   receives         wx_policies      业务校验
脚本框架          users                             sales            pays             mobile_binds     校验报告
                  categories                        sale_items       recall_records
                  styles                            outbound_orders
                  vendors                           lend_returns
                  warehouses                        stock_checks
                  configs
```

### 4.2 Phase 0: 环境准备（1 周）

**目标**：搭建迁移基础设施，完成老系统数据完整导出和分析。

| 步骤 | 任务 | 交付物 |
|------|------|--------|
| 0.1 | 搭建专用 PostgreSQL 16 实例（与开发环境隔离） | 数据库实例 |
| 0.2 | 执行新系统 schema 迁移（TypeORM migrations） | 所有新系统表结构 |
| 0.3 | 创建 `migration_id_map` 表 | 映射表 |
| 0.4 | 创建 `migration_errors` 表（见 §6.2） | 错误记录表 |
| 0.5 | 创建 `migration_progress` 表（断点续传） | 进度追踪表 |
| 0.6 | 导出老系统完整数据库（mysqldump + CSV） | 数据快照 |
| 0.7 | 在 PostgreSQL 中恢复老系统数据为临时 schema | `old_db.*` 临时表 |
| 0.8 | 执行数据质量预检（§2.2 查询） | 数据质量报告 |
| 0.9 | 编写迁移脚本框架（§6.1） | 脚本骨架 |
| 0.10 | 用小样本数据（100 条）测试迁移脚本 | 验证通过 |

**migration_progress 表定义**：

```sql
CREATE TABLE migration_progress (
    phase          VARCHAR(20)    NOT NULL,     -- 'base', 'inventory', 'orders' 等
    table_name     VARCHAR(64)    NOT NULL,
    last_processed_id  INTEGER    NOT NULL DEFAULT 0,
    total_count    INTEGER        NOT NULL DEFAULT 0,
    processed_count INTEGER       NOT NULL DEFAULT 0,
    error_count    INTEGER        NOT NULL DEFAULT 0,
    status         VARCHAR(20)    NOT NULL DEFAULT 'PENDING', -- PENDING/RUNNING/COMPLETED/FAILED
    started_at     TIMESTAMPTZ,
    completed_at   TIMESTAMPTZ,
    PRIMARY KEY (phase, table_name)
);
```

### 4.3 Phase 1: 基础数据迁移（1 周）

**迁移顺序**（严格按依赖关系）：

```
Step 1: organizations → migration_id_map
Step 2: roles → migration_id_map
Step 3: permissions（新建，不迁移老系统权限）
Step 4: role_permissions（根据老系统岗位权限映射）
Step 5: users + user_roles → migration_id_map
Step 6: warehouses（从配置项提取）
Step 7: categories（大类 → 小类）→ migration_id_map
Step 8: styles → migration_id_map
Step 9: vendors → migration_id_map
Step 10: configs（6 个 Tab 页配置项迁移到 configs 表）
Step 11: labels + label_items
```

**验证规则**：

| 表 | 校验项 | 通过标准 |
|----|--------|----------|
| organizations | 旧行数 = 新行数 | 100% |
| roles | 旧行数 = 新行数 | 100% |
| users | 旧行数 = 新行数 | 100% |
| categories | 大类数 + 小类数 = 新行数 | 100% |
| styles | 旧行数 = 新行数 | 100% |
| vendors | 旧行数 = 新行数 | 100% |
| vendors | body_data JSONB 非空率 | >= 老系统身体数据非空率 |
| 所有表 | 外键引用完整性 | 100% |
| 所有表 | 随机抽检 10% 记录字段值 | 99.9% |

### 4.4 Phase 2: 库存数据迁移（1 周）

**这是最关键的迁移阶段**。materials 是系统核心实体，库存数据不准确将直接影响业务。

**迁移步骤**：

```
Step 1: 迁移 materials（全量）
        → 生成 UUID v7
        → 查询 migration_id_map 替换所有外键
        → 计算 days_in_stock = CURRENT_DATE - in_date
        → 初始化 ext_data = '{}'
        → 写入 migration_id_map

Step 2: 条码唯一性校验
        → 检查 barcode 在新系统中的唯一性
        → 重复条码记录到 migration_errors
        → 人工确认处理方式

Step 3: 在库状态饰品数量校验
        → SUM(quantity) WHERE status = 'IN_STOCK'
        → 与老系统对比

Step 4: 成本价校验
        → 所有 cost_price 不为 NULL 且 > 0
        → 异常记录标记
```

**特殊处理**：

| 场景 | 处理方式 |
|------|----------|
| barcode 重复 | 记录到 migration_errors，人工确认后决定保留哪个 |
| barcode 为空 | 生成临时条码 `TMP-{老ID}`，标记需要补录 |
| cost_price 为 0 或 NULL | 记录到 migration_errors，标记 warning |
| big_cate_id 外键无效 | 记录到 migration_errors，设置为 NULL 并标记 |
| status 值无法识别 | 默认设为 `'IN_STOCK'`，记录到 migration_errors |

### 4.5 Phase 3: 历史单据迁移（2 周）

**迁移顺序**（按业务时间线）：

```
Week 1:
  Step 1: purchase_orders → migration_id_map
  Step 2: purchase_order_items（如果老系统有独立明细表）
  Step 3: inbound_orders + inbound_order_items → migration_id_map
  Step 4: 验证采购→入库→库存的关联链路

Week 2:
  Step 5: sales → migration_id_map
  Step 6: sale_items → migration_id_map
  Step 7: outbound_orders（事务发料）→ migration_id_map
  Step 8: lend_returns → migration_id_map
  Step 9: stock_checks + stock_check_items → migration_id_map
  Step 10: 生成追溯性 stock_logs（为所有历史出入库操作生成库存日志）
```

**状态映射特别注意**：

老系统的状态值需要通过数据探查确认实际存储值。以下为基于 UI 走查推测的映射：

```
采购单:
  '草稿' | 'DRAFT' | 'draft'       → DRAFT
  '已入库' | 'COMPLETED' | 'completed' → COMPLETED
  '已关闭' | 'CLOSED' | 'closed'       → CLOSED

销售单:
  '待发货' | 'PENDING'               → PENDING
  '已发货' | 'SHIPPED'               → SHIPPED
  '已完成' | 'COMPLETED'             → COMPLETED

入库单:
  同采购单状态映射

借出归还:
  '借出' | 'LENT'                    → LENT
  '已归还' | 'RETURNED'              → RETURNED
```

**追溯性库存日志生成**：

```sql
-- 为历史入库操作生成 stock_logs
INSERT INTO stock_logs (material_id, transaction_type, quantity_change, reference_type, reference_id, created_at)
SELECT
  m.new_uuid,
  'INBOUND',
  m.quantity,
  'INBOUND_ORDER',
  io.new_uuid,
  io.bill_date
FROM old_db.mater_hand mh
JOIN migration_id_map m ON m.old_id = mh.mater_id AND m.old_table = 'mater'
JOIN migration_id_map io ON io.old_id = mh.id AND io.old_table = 'mater_hand';

-- 为历史销售出库生成 stock_logs
INSERT INTO stock_logs (material_id, transaction_type, quantity_change, reference_type, reference_id, created_at)
SELECT
  m.new_uuid,
  'SALE',
  -si.quantity,
  'SALE',
  s.new_uuid,
  s.sale_date
FROM old_db.sale_item si
JOIN old_db.sale s ON s.id = si.sale_id
JOIN migration_id_map m ON m.old_id = si.mater_id AND m.old_table = 'mater'
JOIN migration_id_map s ON s.old_id = s.id AND s.old_table = 'sale';
```

### 4.6 Phase 4: 财务数据迁移（1 周）

```
Step 1: charges → migration_id_map
Step 2: receives → migration_id_map
Step 3: pays → migration_id_map
Step 4: recall_records → migration_id_map
```

**金额校验**：

```
验证1: 应收余额 = SUM(receives.remaining_amount)
       应等于老系统应收管理页面的应收总额

验证2: 应付余额 = SUM(pays.remaining_amount)
       应等于老系统应付管理页面的应付总额

验证3: 销售收款 = SUM(sales.received_amount)
       应等于 SUM(recall_records.amount WHERE type='INCOME' AND ref_bill_no LIKE 'XS%')

验证4: 费用总额 = SUM(charges.amount)
       应等于老系统费用报表的费用总额
```

### 4.7 Phase 5: 微信生态数据（0.5 周）

此阶段对应新系统 Phase 3 功能，可在核心功能稳定后执行。

```
Step 1: wx_exchanges → migration_id_map
Step 2: wx_policies → migration_id_map
Step 3: mobile_binds → migration_id_map
Step 4: wx_cent（兑换管理配置项）→ configs 表
```

### 4.8 Phase 6: 最终验证（1 周）

详见 §5 数据校验规则。此阶段完成所有结构性校验和业务性校验，输出最终校验报告。

---

## 5. 数据校验规则

### 5.1 结构性校验

对每张迁移的表执行以下检查：

| # | 校验项 | SQL 示例 | 通过标准 |
|---|--------|----------|----------|
| S1 | 行数匹配 | `SELECT COUNT(*) FROM new_table` vs `SELECT COUNT(*) FROM old_table` | 新 = 旧（软删除表除外） |
| S2 | 外键完整性 | `SELECT COUNT(*) FROM new_table n LEFT JOIN ref_table r ON n.fk = r.id WHERE r.id IS NULL AND n.fk IS NOT NULL` | = 0 |
| S3 | 唯一约束 | `SELECT col, COUNT(*) FROM new_table GROUP BY col HAVING COUNT(*) > 1` | = 0 |
| S4 | NOT NULL 约束 | `SELECT COUNT(*) FROM new_table WHERE required_col IS NULL` | = 0 |
| S5 | 枚举值合法性 | `SELECT COUNT(*) FROM new_table WHERE status NOT IN ('DRAFT','COMPLETED','CLOSED')` | = 0 |
| S6 | 主键映射完整性 | `SELECT COUNT(*) FROM old_table o LEFT JOIN migration_id_map m ON o.id = m.old_id AND m.old_table = 'old_table' WHERE m.new_uuid IS NULL` | = 0 |
| S7 | 金额非负 | `SELECT COUNT(*) FROM new_table WHERE amount < 0` | = 0（或按业务规则） |

### 5.2 业务性校验

| # | 校验项 | 校验公式 | 容差 |
|---|--------|----------|------|
| B1 | 库存余额 | `SUM(materials.quantity) WHERE status='IN_STOCK'` = 老系统库存总额 | 精确匹配 |
| B2 | 在库资产 | `SUM(materials.cost_price * materials.quantity) WHERE status='IN_STOCK'` = 老系统资产总额 | 容差 0.01% |
| B3 | 应收总额 | `SUM(receives.remaining_amount)` = 老系统应收余额 | 精确匹配 |
| B4 | 应付总额 | `SUM(pays.remaining_amount)` = 老系统应付余额 | 精确匹配 |
| B5 | 销售总额 | `SUM(sales.total_amount)` = 老系统销售报表总额 | 容差 0.01% |
| B6 | 采购总额 | `SUM(purchase_orders.rmb_amount)` = 老系统采购报表总额 | 容差 0.01% |
| B7 | 单据编号连续性 | 检查各单据类型编号是否有跳跃或重复 | 允许老系统已有跳跃 |
| B8 | 客户积分 | `SUM(vendors.points)` = 老系统积分总额 | 精确匹配 |
| B9 | 收付对账 | `SUM(recall_records.amount WHERE type='INCOME')` >= `SUM(sales.received_amount)` | 逻辑校验 |
| B10 | 入库-采购关联 | 所有 inbound_orders.purchase_order_id 在 purchase_orders 中存在 | 100% |

### 5.3 校验报告模板

```
================================================================
              WE-ERP 数据迁移校验报告
================================================================
报告时间: {YYYY-MM-DD HH:mm:ss}
迁移实例: {migration_db_host}

一、结构性校验结果
================================================================
| 表名                 | 旧行数 | 新行数 | 差异 | 差异原因     | 状态 |
|----------------------|--------|--------|------|-------------|------|
| organizations        | 1      | 1      | 0    | —           | PASS |
| roles                | 6      | 6      | 0    | —           | PASS |
| users                | 6      | 6      | 0    | —           | PASS |
| categories           | {n}    | {n}    | 0    | —           | PASS |
| styles               | {n}    | {n}    | 0    | —           | PASS |
| vendors              | {n}    | {n}    | 0    | —           | PASS |
| materials            | {n}    | {n}    | 0    | —           | PASS |
| purchase_orders      | {n}    | {n}    | 0    | —           | PASS |
| inbound_orders       | {n}    | {n}    | 0    | —           | PASS |
| sales                | {n}    | {n}    | 0    | —           | PASS |
| charges              | {n}    | {n}    | 0    | —           | PASS |
| receives             | {n}    | {n}    | 0    | —           | PASS |
| pays                 | {n}    | {n}    | 0    | —           | PASS |
| ...                  | ...    | ...    | ...  | ...         | ...  |

结构校验通过率: {pass_rate}%
目标: >= 100%（差异必须有明确原因）

二、业务性校验结果
================================================================
| 校验项       | 老系统值    | 新系统值    | 差异      | 容差    | 状态 |
|-------------|-----------|-----------|----------|---------|------|
| 库存余额     | {v1}      | {v2}      | {diff}   | 0       | PASS |
| 在库资产     | {v1}      | {v2}      | {diff}   | 0.01%   | PASS |
| 应收总额     | {v1}      | {v2}      | {diff}   | 0       | PASS |
| ...         | ...       | ...       | ...      | ...     | ...  |

业务校验通过率: {pass_rate}%
目标: >= 99.9%

三、异常记录汇总
================================================================
| 类型      | 表名      | 记录ID    | 异常描述          | 处理状态  |
|----------|-----------|----------|------------------|----------|
| FK_MISSING | materials | 1234     | big_cate_id=999 不存在 | 已忽略  |
| DUP_BARCODE | materials | 5678     | barcode 重复     | 人工处理 |
| ...      | ...       | ...      | ...              | ...      |

异常总数: {error_count}
已处理: {resolved_count}
未处理: {unresolved_count}

四、结论
================================================================
[  ] 通过 — 可以进入并行运行阶段
[  ] 有条件通过 — 需处理以下未解决异常后可进入并行运行
[  ] 不通过 — 需重新迁移

签字:
项目经理: _____________ 日期: _________
业务负责人: _____________ 日期: _________
技术负责人: _____________ 日期: _________
```

---

## 6. 迁移工具设计

### 6.1 迁移脚本架构

```
scripts/migration/
├── migrate.ts                    # 主入口 — 按阶段编排执行
├── config.ts                     # 迁移配置（数据库连接、批量大小等）
├── connection.ts                 # MySQL (source) + PostgreSQL (target) 连接管理
│
├── steps/                        # 按阶段组织
│   ├── 00-prepare.ts             # Phase 0: 环境检查和准备
│   ├── 01-base.ts                # Phase 1: 基础数据（org→role→user→cate→style→vendor）
│   ├── 02-inventory.ts           # Phase 2: 库存数据（materials）
│   ├── 03-orders.ts              # Phase 3: 历史单据（purchase→inbound→sale→outbound）
│   ├── 04-finance.ts             # Phase 4: 财务数据（charge→receive→pay→recall）
│   ├── 05-wechat.ts              # Phase 5: 微信生态（exchange→policy→bind）
│   └── 06-validate.ts            # Phase 6: 全量校验
│
├── mappers/                      # 字段映射器
│   ├── id-mapper.ts              # 主键映射（migration_id_map 读写）
│   ├── organization.mapper.ts
│   ├── role.mapper.ts
│   ├── user.mapper.ts
│   ├── category.mapper.ts
│   ├── style.mapper.ts
│   ├── vendor.mapper.ts          # 含 body_data JSONB 组装
│   ├── material.mapper.ts        # 含 ext_data JSONB 组装
│   ├── purchase-order.mapper.ts
│   ├── inbound-order.mapper.ts
│   ├── sale.mapper.ts
│   ├── finance.mapper.ts
│   └── wechat.mapper.ts
│
├── transformers/                 # 通用转换函数
│   ├── date.ts                   # 日期转换（MySQL→PG）
│   ├── encoding.ts               # 编码转换
│   ├── boolean.ts                # 布尔值转换
│   ├── json.ts                   # JSON/JSONB 转换
│   ├── password.ts               # 密码哈希处理
│   ├── status.ts                 # 状态枚举映射
│   └── soft-delete.ts            # 软删除转换
│
├── validators/                   # 校验规则
│   ├── structural.ts             # 结构性校验（S1-S7）
│   ├── business.ts               # 业务性校验（B1-B10）
│   └── report.ts                 # 校验报告生成
│
├── utils/
│   ├── batch.ts                  # 批量处理工具
│   ├── progress.ts               # 进度显示和记录
│   ├── error-handler.ts          # 错误处理和记录
│   └── logger.ts                 # 日志工具
│
└── types/
    ├── old-schema.ts             # 老系统数据类型定义
    └── new-schema.ts             # 新系统数据类型定义
```

### 6.2 主入口设计

```typescript
// migrate.ts 核心流程伪代码

import { MigrationConfig } from './config';
import { Phase00Prepare } from './steps/00-prepare';
import { Phase01Base } from './steps/01-base';
// ...

async function main() {
  const config = MigrationConfig.fromEnv();
  const connection = await MigrationConnection.create(config);

  const phases = [
    new Phase00Prepare(connection),
    new Phase01Base(connection),
    new Phase02Inventory(connection),
    new Phase03Orders(connection),
    new Phase04Finance(connection),
    new Phase05Wechat(connection),
    new Phase06Validate(connection),
  ];

  // 支持指定从某个阶段开始（断点续传）
  const startPhase = config.startPhase ?? 0;

  for (let i = startPhase; i < phases.length; i++) {
    const phase = phases[i];
    console.log(`=== Phase ${i}: ${phase.name} ===`);

    try {
      await phase.validate();      // 前置检查
      await phase.execute();       // 执行迁移
      await phase.verify();        // 后置校验
      await phase.report();        // 输出报告
    } catch (error) {
      console.error(`Phase ${i} failed:`, error);
      // 记录失败状态到 migration_progress
      await connection.updateProgress(i, 'FAILED');
      if (!config.continueOnError) {
        process.exit(1);
      }
    }
  }
}
```

### 6.3 错误处理策略

**migration_errors 表定义**：

```sql
CREATE TABLE migration_errors (
    id            BIGSERIAL      PRIMARY KEY,
    phase         VARCHAR(20)    NOT NULL,
    table_name    VARCHAR(64)    NOT NULL,
    old_id        INTEGER,                    -- 老系统记录 ID
    field_name    VARCHAR(64),                -- 出错字段
    error_type    VARCHAR(32)    NOT NULL,    -- FK_MISSING / DUP_VALUE / NULL_VIOLATION / ENCODING / DATA_FORMAT
    error_message TEXT           NOT NULL,
    old_value     TEXT,                        -- 原始值
    resolution    VARCHAR(20),                -- PENDING / SKIPPED / FIXED / MANUAL
    resolved_at   TIMESTAMPTZ,
    resolved_by   VARCHAR(50),
    created_at    TIMESTAMPTZ    DEFAULT NOW()
);

CREATE INDEX idx_migration_errors_phase ON migration_errors (phase, table_name);
CREATE INDEX idx_migration_errors_resolution ON migration_errors (resolution);
```

**错误处理流程**：

```
每条记录处理:
  try {
    mappedData = mapper.transform(oldRecord);
    validate(mappedData);
    await batchInsert(mappedData);
  } catch (error) {
    await logError(error, oldRecord);
    if (config.abortOnError) {
      throw error; // 中止整个阶段
    } else {
      continue;   // 跳过，继续处理下一条
    }
  }

错误类型处理策略:
  FK_MISSING     → 记录，设置外键为 NULL，标记需人工修复
  DUP_VALUE      → 记录，跳过该记录，标记需人工确认
  NULL_VIOLATION → 记录，填充默认值（根据字段类型）
  ENCODING       → 记录，尝试自动修复编码
  DATA_FORMAT    → 记录，尝试转换，失败则跳过
```

### 6.4 断点续传机制

```typescript
// 每处理完一个 batch (1000 条)，更新进度
async function updateProgress(tableName: string, lastId: number, processed: number) {
  await pg.query(`
    INSERT INTO migration_progress (phase, table_name, last_processed_id, processed_count, status)
    VALUES ($1, $2, $3, $4, 'RUNNING')
    ON CONFLICT (phase, table_name)
    DO UPDATE SET last_processed_id = $3, processed_count = $4
  `, [currentPhase, tableName, lastId, processed]);
}

// 重启时从断点继续
async function resumeFromBreakpoint(tableName: string): Promise<number> {
  const result = await pg.query(`
    SELECT last_processed_id FROM migration_progress
    WHERE phase = $1 AND table_name = $2 AND status = 'RUNNING'
  `, [currentPhase, tableName]);
  return result?.last_processed_id ?? 0;
}
```

### 6.5 性能优化

| 优化手段 | 说明 | 预期效果 |
|---------|------|----------|
| 批量插入 | 每批 1000 条，使用 `INSERT ... VALUES (...), (...), ...` | 比 INSERT 逐条快 10-50x |
| 临时关闭索引 | 迁移前 `DROP INDEX`，迁移后 `CREATE INDEX CONCURRENTLY` | 插入速度提升 3-5x |
| 临时关闭外键 | 迁移前禁用外键约束，迁移后统一校验 | 避免逐条外键检查 |
| 临时关闭触发器 | 迁移期间禁用 audit trigger | 减少写入量 |
| 连接池配置 | MySQL: 5 连接, PostgreSQL: 10 连接 | 充足的并发写入能力 |
| 流式读取 | MySQL 使用 `stream()` 而非全量加载到内存 | 内存使用可控 |

**预估时间**（基于数据量估算）：

| 数据量 | 批量插入时间 | 含校验时间 |
|--------|------------|-----------|
| 1,000 条 | < 1 秒 | < 5 秒 |
| 10,000 条 | ~3 秒 | ~15 秒 |
| 100,000 条 | ~30 秒 | ~3 分钟 |
| 1,000,000 条 | ~5 分钟 | ~30 分钟 |
| 全量（预估 10-50 万条） | ~30 分钟 | ~2-3 小时 |

---

## 7. 并行运行方案

### 7.1 策略选择

**方案 B: 老系统只读 + 新系统承载新业务**

| 维度 | 方案 |
|------|------|
| 策略 | 老系统设为只读，所有新业务在新系统操作 |
| 迁移窗口 | 周五 18:00 至 周日 18:00（48 小时） |
| 上线时间 | 周一 08:00 员工上班使用新系统 |
| 老系统保留 | 只读模式保留 3 个月 |
| 数据同步 | 迁移窗口内老系统的只读操作无需同步 |

### 7.2 切换步骤（时间线）

```
T-14天 (迁移前2周)
├── 完成所有迁移脚本开发和测试
├── 使用数据快照完成至少 2 次完整演练
└── 输出演练报告，确认迁移时间在窗口内

T-7天 (迁移前1周)
├── 冻结老系统非必要修改（停止创建新配置项）
├── 通知所有用户切换计划
├── 准备用户培训材料
└── 确认新系统所有功能通过 UAT 测试

T-3天
├── 最终数据快照（评估增量数据量）
├── 在测试环境执行最终迁移演练
└── 确认新系统部署就绪

T-1天 18:00 (周五下班后)
├── 老系统设为只读模式（禁止所有写操作）
├── 通知所有用户老系统已锁定
└── 开始执行全量数据迁移

T-1天 18:00 ~ 22:00 (预计4小时)
├── Phase 1-4: 全量数据迁移执行
├── 实时监控迁移进度和错误
└── 迁移完成后启动自动校验

T-1天 22:00 ~ T日 02:00 (预计4小时)
├── 执行全部结构性校验 (S1-S7)
├── 执行全部业务性校验 (B1-B10)
├── 人工抽查关键数据
└── 生成校验报告

T日 02:00 ~ 06:00 (缓冲时间)
├── 处理校验发现的问题
├── 增量同步迁移窗口内的变化（如果老系统有只读前的延迟写入）
├── 新系统最终配置检查
└── 准备上线

T日 06:00
├── 新系统切换为生产模式
├── DNS/代理切换指向新系统
├── 老系统保留只读访问（独立域名或端口）
└── 发送上线通知

T日 08:00 (周一上班)
├── 全员使用新系统
├── 技术团队现场支持
└── 监控系统运行状态

T日 ~ T+3天
├── 密切监控新系统运行
├── 收集用户反馈
├── 快速修复发现的问题
└── 每日对比新老系统关键指标

T+7天
├── 确认新系统稳定运行
├── 输出切换确认报告
└── 如有问题严重，启动回滚评估

T+30天
├── 新系统运行稳定
├── 老系统保留但降低优先级
└── 启动新功能迭代

T+90天
├── 确认无需回退
├── 老系统下线
└── 服务器资源释放
```

### 7.3 回滚方案

**回滚决策矩阵**：

| 场景 | 触发条件 | 决策人 | 回滚方式 |
|------|---------|--------|----------|
| 核心功能不可用 | 登录/入库/销售/库存查询任一功能无法使用超过 2 小时 | 项目经理 + 业务负责人 | 切回老系统只读模式 |
| 数据严重错误 | 库存数量偏差 > 5% 或金额偏差 > 1% | 技术负责人 | 停止新系统，老系统恢复可写 |
| 性能不可接受 | 页面加载 > 10 秒或接口超时率 > 10% | 技术负责人 | 切回老系统 |
| 用户无法操作 | > 50% 用户无法完成日常工作 | 业务负责人 | 切回老系统 |

**回滚步骤**：

```
1. 决策确认（项目经理 + 业务负责人签字）
2. 通知所有用户新系统暂停，切回老系统
3. 老系统恢复可写模式（如果期间有新数据）
4. DNS/代理切回老系统
5. 新系统数据不丢失（PostgreSQL 保留）
6. 分析回滚原因，制定修复计划
7. 修复后重新安排切换时间

关键保障:
- 老系统数据在迁移期间不变（只读模式）
- 老系统可以随时恢复可写模式
- 新系统的数据（切换后新增）需要评估是否需要反向同步
```

**切换期间新增数据的反向同步（如果需要回滚）**：

```
如果切换后老系统被设为只读，回滚时：
  - 切换期间新系统产生的数据 → 需要人工判断是否录入老系统
  - 建议策略：切换后前 3 天，所有新业务同时在老系统做备份记录

如果切换后老系统完全停用，回滚时：
  - 需要从新系统导出增量数据 → 导入老系统
  - 这个场景下回滚成本较高，建议尽量在新系统修复问题
```

---

## 8. 风险与缓解

| # | 风险 | 概率 | 影响 | 缓解措施 | 负责人 |
|---|------|------|------|----------|--------|
| R1 | 老系统数据库无法获取访问权限 | 中 | 高 | 提前 2 周确认权限；备用方案：通过 UI 导出 Excel + CSV；最坏情况手工补录基础数据 | 项目经理 |
| R2 | 数据量超出预期（>50 万条） | 低 | 中 | 分批迁移，先迁移活跃数据（近 2 年），历史数据后续迁移；预估每 10 万条约 30 分钟 | 后端 |
| R3 | 数据质量问题严重（重复/空值/乱码 >5%） | 高 | 中 | 提前数据探查（§2.2），建立清理规则（§3.3），异常记录到 migration_errors 表 | 后端 |
| R4 | 字符编码问题导致数据乱码 | 中 | 低 | 全量编码检测，UTF-8 转换测试；保留原始数据备份 | 后端 |
| R5 | 迁移时间超出窗口（>8 小时） | 低 | 高 | 支持断点续传，可分多次执行；提前演练确认时间 | 后端 |
| R6 | 外键关联断裂（子表引用不存在的父表记录） | 高 | 中 | 预检外键完整性，断裂记录标记为 PENDING 人工处理 | 后端 |
| R7 | 老系统字段含义与推测不符 | 中 | 中 | 与业务负责人逐表确认关键字段含义；保留老系统数据快照备查 | 业务 |
| R8 | 切换后用户不会用新系统 | 中 | 中 | 切换前培训 + 操作手册；切换日现场指导；保留老系统只读 3 个月 | 产品 |
| R9 | 新系统出现未发现的 Bug | 中 | 中 | Phase 6 充分测试；切换后技术团队现场支持；回滚方案就绪 | 后端 |
| R10 | 配置项遗漏导致业务异常 | 中 | 高 | 6 个 Tab 页配置逐一截图记录（§2.1 #10）；在新系统配置管理中核对 | 业务 |
| R11 | 单据编号序列不连续或冲突 | 低 | 中 | 确认老系统当前最大编号（§2.1 #11）；新系统序列起始值 > 老系统最大值 | 后端 |
| R12 | 图片文件迁移失败 | 中 | 低 | 图片非核心业务数据，可后续补迁移；优先确保数据准确性 | 运维 |

---

## 附录

### A. 迁移检查清单（Migration Day Checklist）

```
迁移日前准备:
[ ] 老系统数据快照已导出（至少 2 份备份）
[ ] 迁移脚本在测试环境通过完整演练（至少 2 次）
[ ] 演练时间在迁移窗口的 70% 以内
[ ] 新系统所有功能通过 UAT 测试
[ ] 用户培训完成
[ ] 老系统配置项已完整记录（6 个 Tab 页截图）
[ ] 单据编号当前序列号已记录
[ ] 回滚方案已测试
[ ] 所有相关人已收到切换通知
[ ] 迁移当日值班人员已确认

迁移日执行:
[ ] T-1天 18:00 老系统已设为只读
[ ] 迁移脚本启动成功
[ ] Phase 1-5 迁移完成
[ ] 结构性校验全部通过
[ ] 业务性校验全部通过
[ ] 人工抽查关键数据确认无误
[ ] 新系统切换为生产模式
[ ] DNS/代理已切换
[ ] 用户可以正常登录新系统

迁移日后:
[ ] T+1 监控报告正常
[ ] T+3 关键业务指标对比正常
[ ] T+7 切换确认报告输出
[ ] T+30 老系统保留确认
[ ] T+90 老系统下线
```

### B. 紧急联系方式

| 角色 | 姓名 | 电话 | 微信 | 职责 |
|------|------|------|------|------|
| 项目经理 | {name} | {phone} | {wechat} | 最终决策、资源协调 |
| 业务负责人 | {name} | {phone} | {wechat} | 业务验证、回滚决策 |
| 技术负责人 | {name} | {phone} | {wechat} | 迁移执行、技术决策 |
| 后端开发 | {name} | {phone} | {wechat} | 迁移脚本执行、问题修复 |
| 运维 | {name} | {phone} | {wechat} | 服务器、数据库、网络 |
| DBA | {name} | {phone} | {wechat} | 数据库迁移、性能优化 |

### C. 参考文档

| 文档 | 路径 | 说明 |
|------|------|------|
| 数据模型 | `docs/erp-data-model.md` | 老系统实体关系和字段定义 |
| 功能模块 | `docs/erp-modules.md` | 老系统 43 个模块走查记录 |
| GAP 分析 | `docs/erp-gap-analysis.md` | 老新系统差距分析 |
| 新系统设计 | `docs/erp-new-design.md` | 新系统架构设计 |
| 数据库设计 | `docs/fips/fip-001-database.md` | 新系统数据库完整表结构 |
| API 规范 | `docs/fips/fip-002-api.md` | 新系统 RESTful API 定义 |
| 安全实现 | `docs/fips/fip-005-security.md` | JWT 认证和 RBAC 权限设计 |
