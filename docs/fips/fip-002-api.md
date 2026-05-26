# FIP-002: API 接口规范

> 珠宝行业 ERP 系统 RESTful API 设计文档。定义所有接口的请求/响应格式、业务规则和错误码。

## 1. 通用规范

### 1.1 请求规范

| 项目 | 规范 |
|------|------|
| Base URL | `/api/v1` |
| Content-Type | `application/json` |
| 认证 | `Authorization: Bearer {accessToken}` |
| 分页 | `?page=1&pageSize=20` (默认 page=1, pageSize=20, max=100) |
| 排序 | `?sortField=created_at&sortOrder=desc` |
| 过滤 | 字段级查询参数，如 `?status=DRAFT&vendorId=xxx` |
| 时间范围 | `?startDate=2026-01-01&endDate=2026-12-31` |

### 1.2 通用响应格式

**成功响应**：

```json
{
  "code": 0,
  "message": "success",
  "data": { ... },
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 100
  }
}
```

> `pagination` 仅列表接口返回。

**错误响应**：

```json
{
  "code": 40001,
  "message": "角色名称已存在",
  "details": [
    { "field": "roleName", "message": "角色名称【管理员】已存在" }
  ]
}
```

### 1.3 HTTP 状态码

| 状态码 | 含义 | 使用场景 |
|--------|------|----------|
| 200 | 成功 | GET / PUT / PATCH 成功 |
| 201 | 已创建 | POST 成功 |
| 204 | 无内容 | DELETE 成功 / logout |
| 400 | 请求错误 | 参数校验失败 |
| 401 | 未认证 | Token 缺失/过期 |
| 403 | 无权限 | 权限不足 |
| 404 | 未找到 | 资源不存在 |
| 409 | 冲突 | 唯一约束冲突 |
| 422 | 不可处理 | 业务规则校验失败 |
| 429 | 限流 | 超出请求频率限制 |
| 500 | 服务器错误 | 未捕获异常 |

### 1.4 错误码体系

| 范围 | 模块 | 示例 |
|------|------|------|
| 10001-19999 | 认证 | 10001 用户名或密码错误 |
| 20001-29999 | 系统管理 | 20001 角色名称已存在 |
| 30001-39999 | 基础设置 | 30001 分类已被引用 |
| 40001-49999 | 采购管理 | 40001 采购单已关闭 |
| 50001-59999 | 销售管理 | 50001 库存不足 |
| 60001-69999 | 库存管理 | 60001 盘点进行中 |
| 70001-79999 | 财务管理 | 70001 应收金额不匹配 |

**认证错误码**：

| 错误码 | 含义 |
|--------|------|
| 10001 | 用户名或密码错误 |
| 10002 | Token 已过期 |
| 10003 | Token 无效 |
| 10004 | 无权限访问 |
| 10005 | 账户已锁定 |
| 10006 | 密码已过期，请修改 |

**系统管理错误码**：

| 错误码 | 含义 |
|--------|------|
| 20001 | 角色名称已存在 |
| 20002 | 角色已分配用户，不可删除 |
| 20003 | 无此权限 |
| 20004 | 用户名已存在 |
| 20005 | 原密码错误 |
| 20006 | 密码不能与最近3次相同 |

**基础设置错误码**：

| 错误码 | 含义 |
|--------|------|
| 30001 | 分类已被款式或饰品引用 |
| 30002 | 分类存在子分类，不可删除 |
| 30003 | 款式号已存在 |
| 30004 | 客商编码已存在 |
| 30005 | 仓库已被饰品引用 |

**采购管理错误码**：

| 错误码 | 含义 |
|--------|------|
| 40001 | 采购单已关闭，不可操作 |
| 40002 | 采购单未确认，不可入库 |
| 40003 | 入库数量超出采购数量容差(10%) |
| 40004 | 入库成本偏差超出允许范围(5%) |
| 40005 | 入库单已确认，不可修改 |
| 40006 | 条码已存在 |

**销售管理错误码**：

| 错误码 | 含义 |
|--------|------|
| 50001 | 库存不足 |
| 50002 | 饰品已售出或不在库 |
| 50003 | 折扣低于系统设置下限 |
| 50004 | 销售单已确认，不可修改 |
| 50005 | 销售单已有支付记录，不可取消 |
| 50006 | 并发修改冲突，请重试 |

**库存管理错误码**：

| 错误码 | 含义 |
|--------|------|
| 60001 | 盘点进行中，禁止操作 |
| 60002 | 饰品不在库 |
| 60003 | 并发修改冲突，请刷新后重试 |
| 60004 | 条码已存在 |

**财务管理错误码**：

| 错误码 | 含义 |
|--------|------|
| 70001 | 应收金额不匹配 |
| 70002 | 应付金额不匹配 |
| 70003 | 费用已审核，不可修改 |
| 70004 | 支付金额超出余额 |
| 70005 | 审批人不能与申请人相同 |

### 1.5 软删除

- DELETE 接口统一执行软删除（设置 `deleted_at` 字段）
- 列表查询默认排除已删除记录
- 审计日志和库存流水表不可删除

---

## 2. 认证接口

### POST /auth/login

登录。

**请求**：

```json
{
  "username": "admin",
  "password": "admin123"
}
```

**响应** `200`：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiIs...",
    "userInfo": {
      "id": "0190xxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
      "username": "admin",
      "realName": "系统管理员",
      "orgId": "0190xxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
      "roleId": "0190xxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
      "roleName": "系统管理员"
    }
  }
}
```

**规则**：
- 连续失败5次锁定30分钟（按username计）
- 返回 `Set-Cookie: refreshToken=xxx; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth/refresh; Max-Age=604800`
- 密码校验使用 bcrypt

**错误码**：10001, 10005

---

### POST /auth/refresh

刷新 Token。

**请求**：Refresh Token 从 Cookie 自动读取。

**响应** `200`：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiIs..."
  }
}
```

**规则**：
- 旧 Refresh Token 加入黑名单
- 每用户最多5个活跃 Refresh Token（FIFO淘汰）

**错误码**：10002, 10003

---

### POST /auth/logout

登出。

**响应** `204`：无内容。

**规则**：
- Refresh Token 加入黑名单
- 清除 Redis 权限缓存

---

### GET /auth/profile

获取当前用户信息及权限。

**响应** `200`：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "uuid",
    "username": "admin",
    "realName": "系统管理员",
    "phone": "138****1234",
    "email": "admin@example.com",
    "orgId": "uuid",
    "role": {
      "id": "uuid",
      "roleName": "系统管理员",
      "dataScope": "ALL",
      "dataVisibleDays": 365,
      "viewCost": true
    },
    "permissions": ["dashboard:view", "role:view", "role:create", "..."],
    "lastLoginAt": "2026-05-25T10:00:00+08:00"
  }
}
```

**错误码**：10002, 10003

---

### PUT /auth/password

修改密码。

**请求**：

```json
{
  "oldPassword": "old123",
  "newPassword": "new456",
  "confirmPassword": "new456"
}
```

**响应** `200`：

```json
{ "code": 0, "message": "success", "data": null }
```

**规则**：
- 8位以上，必须包含大小写字母+数字+特殊字符
- 不能与最近3次密码相同
- 修改后所有 Refresh Token 失效

**错误码**：20005, 20006

---

## 3. 系统管理接口

### 3.1 角色管理

#### GET /roles

角色列表（分页）。

**参数**：`page`, `pageSize`, `keyword`（搜索角色名）

**响应**：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": "uuid",
        "roleName": "销售顾问",
        "description": "门店销售人员",
        "dataScope": "SELF",
        "dataVisibleDays": 30,
        "viewCost": false,
        "status": "ACTIVE",
        "userCount": 5,
        "createdAt": "2026-05-01T00:00:00+08:00"
      }
    ]
  },
  "pagination": { "page": 1, "pageSize": 20, "total": 6 }
}
```

#### GET /roles/:id

角色详情（含权限列表）。

**响应**：

```json
{
  "code": 0,
  "data": {
    "id": "uuid",
    "roleName": "销售顾问",
    "description": "门店销售人员",
    "dataScope": "SELF",
    "dataVisibleDays": 30,
    "viewCost": false,
    "status": "ACTIVE",
    "permissions": [
      { "id": "uuid", "permissionCode": "dashboard:view", "permissionName": "看板查看" }
    ],
    "users": [
      { "id": "uuid", "username": "sale01", "realName": "张三" }
    ]
  }
}
```

#### POST /roles

创建角色。

**请求**：

```json
{
  "roleName": "销售主管",
  "description": "门店销售主管",
  "dataScope": "ORG",
  "dataVisibleDays": 90,
  "viewCost": true,
  "permissionIds": ["uuid1", "uuid2"]
}
```

**规则**：
- `roleName` 全局唯一
- `dataScope`: `ALL` | `ORG` | `SELF` | `SELF_AND_SUB`
- `dataVisibleDays`: 1-3650
- 自动清除相关用户权限缓存

**错误码**：20001

#### PUT /roles/:id

更新角色。字段同 POST。

#### DELETE /roles/:id

删除角色（软删除）。

**规则**：检查无用户关联才可删除。

**错误码**：20002

#### PUT /roles/:id/permissions

设置角色权限（全量替换）。

**请求**：

```json
{ "permissionIds": ["uuid1", "uuid2", "uuid3"] }
```

**规则**：替换后清除相关用户权限缓存。

---

### 3.2 权限管理

#### GET /permissions/tree

权限树。

**响应**：

```json
{
  "code": 0,
  "data": [
    {
      "id": "uuid",
      "permissionName": "系统管理",
      "permissionCode": "system",
      "type": "MENU",
      "path": "/system",
      "icon": "SettingOutlined",
      "sortOrder": 1,
      "children": [
        {
          "id": "uuid",
          "permissionName": "角色管理",
          "permissionCode": "role",
          "type": "MENU",
          "path": "/system/roles",
          "icon": "TeamOutlined",
          "sortOrder": 1,
          "children": [
            { "id": "uuid", "permissionName": "查看", "permissionCode": "role:view", "type": "OPERATION" },
            { "id": "uuid", "permissionName": "新增", "permissionCode": "role:create", "type": "OPERATION" },
            { "id": "uuid", "permissionName": "编辑", "permissionCode": "role:update", "type": "OPERATION" },
            { "id": "uuid", "permissionName": "删除", "permissionCode": "role:delete", "type": "OPERATION" }
          ]
        }
      ]
    }
  ]
}
```

#### POST /permissions

创建权限。

**请求**：

```json
{
  "parentId": "uuid-or-null",
  "permissionName": "查看",
  "permissionCode": "report:sales-detail:view",
  "type": "OPERATION",
  "path": null,
  "icon": null,
  "sortOrder": 1
}
```

#### PUT /permissions/:id

更新权限。

#### DELETE /permissions/:id

删除权限。检查无角色引用。

---

### 3.3 用户管理

#### GET /users

用户列表（分页、搜索、角色筛选）。

**参数**：`page`, `pageSize`, `keyword`, `roleId`, `status`

**响应**：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": "uuid",
        "username": "sale01",
        "realName": "张三",
        "phone": "138****1234",
        "email": "zhang@example.com",
        "orgName": "总店",
        "roles": [{ "id": "uuid", "roleName": "销售顾问" }],
        "status": "ACTIVE",
        "lastLoginAt": "2026-05-25T10:00:00+08:00",
        "createdAt": "2026-01-01T00:00:00+08:00"
      }
    ]
  },
  "pagination": { "page": 1, "pageSize": 20, "total": 20 }
}
```

#### GET /users/:id

用户详情。

#### POST /users

创建用户。

**请求**：

```json
{
  "username": "sale01",
  "password": "Pass@123",
  "realName": "张三",
  "phone": "13800000000",
  "email": "zhang@example.com",
  "orgId": "uuid",
  "roleIds": ["uuid1"],
  "status": "ACTIVE"
}
```

**规则**：
- `username` 全局唯一
- 密码 bcrypt 哈希，首次登录强制修改

**错误码**：20004

#### PUT /users/:id

更新用户。

#### DELETE /users/:id

软删除。

#### PUT /users/:id/reset-password

重置密码（管理员操作）。

**请求**：`{ "newPassword": "Temp@123" }`

#### PUT /users/:id/status

启用/禁用。

**请求**：`{ "status": "DISABLED" }`

**规则**：禁用时将所有 Refresh Token 加入黑名单。

---

### 3.4 审计日志

#### GET /audit-logs

审计日志列表。

**参数**：`page`, `pageSize`, `userId`, `module`, `action` (INSERT/UPDATE/DELETE), `startDate`, `endDate`

**响应**：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": 100001,
        "userId": "uuid",
        "username": "admin",
        "realName": "系统管理员",
        "action": "UPDATE",
        "module": "material",
        "targetType": "material",
        "targetId": "uuid",
        "beforeData": { "sellingPrice": 5000 },
        "afterData": { "sellingPrice": 4800 },
        "ipAddress": "192.168.1.100",
        "createdAt": "2026-05-25T14:30:00+08:00"
      }
    ]
  },
  "pagination": { "page": 1, "pageSize": 20, "total": 5000 }
}
```

#### GET /login-logs

登录日志列表。

**参数**：`page`, `pageSize`, `userId`, `loginResult` (SUCCESS/FAILED), `startDate`, `endDate`

---

### 3.5 组织管理

#### GET /organizations/tree

组织树。

#### POST /organizations

**请求**：`{ "orgName": "旗舰店", "orgCode": "STORE01", "parentId": "uuid" }`

#### PUT /organizations/:id

#### DELETE /organizations/:id

---

## 4. 基础设置接口

### 4.1 分类管理

#### GET /categories/tree

分类树（16大类+小类）。

**响应**：

```json
{
  "code": 0,
  "data": [
    {
      "id": "uuid",
      "cateName": "珍珠",
      "cateCode": "ZZ",
      "level": 1,
      "sortOrder": 1,
      "children": [
        { "id": "uuid", "cateName": "淡水珍珠", "cateCode": "ZZ-01", "level": 2, "sortOrder": 1, "children": [] }
      ]
    }
  ]
}
```

#### POST /categories

**请求**：`{ "parentId": "uuid-or-null", "cateName": "南洋珍珠", "cateCode": "ZZ-02", "icon": "pearl", "sortOrder": 2 }`

**规则**：
- 大类 level=1, 小类 level=2
- 大类 cateCode 2位，小类 cateCode 格式 `XX-YY`

#### PUT /categories/:id

#### DELETE /categories/:id

**规则**：检查是否被 styles 或 materials 引用。

**错误码**：30001, 30002

---

### 4.2 款式管理

#### GET /styles

款式列表（分页、分类筛选、搜索）。

**参数**：`page`, `pageSize`, `bigCateId`, `smallCateId`, `keyword`

#### GET /styles/:id

#### POST /styles

**请求**：

```json
{
  "bigCateId": "uuid",
  "smallCateId": "uuid",
  "series": "经典系列",
  "styleNo": "ZZ-001",
  "styleName": "淡水珍珠项链",
  "metalPurity": "S925",
  "description": "925银淡水珍珠项链"
}
```

**规则**：`styleNo` 全局唯一。

**错误码**：30003

#### PUT /styles/:id

#### DELETE /styles/:id

#### POST /styles/import

Excel 导入款式。

**请求**：`multipart/form-data`，字段 `file` 为 xlsx 文件。

**规则**：
- 最大 5000 行
- 校验 styleNo 唯一性
- 校验分类 ID 有效性
- 返回导入结果（成功数/失败数/失败明细）

**响应**：

```json
{
  "code": 0,
  "data": {
    "total": 100,
    "success": 95,
    "failed": 5,
    "errors": [
      { "row": 12, "styleNo": "ZZ-001", "message": "款式号已存在" }
    ]
  }
}
```

#### GET /styles/export

导出款式 Excel。

**参数**：`bigCateId`, `smallCateId`, `keyword`

**响应**：`Content-Type: application/octet-stream`，文件名 `styles_YYYYMMDD.xlsx`

#### GET /styles/template

下载导入模板。

**响应**：空模板 xlsx 文件。

---

### 4.3 客商管理

#### GET /vendors

客商列表。

**参数**：`page`, `pageSize`, `vendorType` (CUSTOMER/SUPPLIER/BOTH), `keyword`

#### GET /vendors/:id

客商详情（含 bodyData JSONB）。

**响应**：

```json
{
  "code": 0,
  "data": {
    "id": "uuid",
    "vendorCode": "C001",
    "vendorName": "张女士",
    "vendorType": "CUSTOMER",
    "contactPerson": "张女士",
    "phone": "13800000000",
    "email": "zhang@example.com",
    "address": "深圳市罗湖区xxx",
    "province": "广东省",
    "city": "深圳市",
    "district": "罗湖区",
    "gender": "FEMALE",
    "birthday": "1990-05-20",
    "wechat": "zhangwx",
    "bodyData": {
      "ringSize": 12,
      "ringSizeStandard": "HK",
      "wristCircumference": 16.5,
      "earDistance": 8
    },
    "pointsBalance": 150,
    "totalPointsEarned": 200,
    "remarks": "VIP客户",
    "status": "ACTIVE",
    "createdAt": "2026-01-15T10:00:00+08:00"
  }
}
```

#### POST /vendors

**请求**：

```json
{
  "vendorCode": "C001",
  "vendorName": "张女士",
  "vendorType": "CUSTOMER",
  "contactPerson": "张女士",
  "phone": "13800000000",
  "email": "zhang@example.com",
  "address": "深圳市罗湖区xxx",
  "province": "广东省",
  "city": "深圳市",
  "district": "罗湖区",
  "gender": "FEMALE",
  "birthday": "1990-05-20",
  "wechat": "zhangwx",
  "bodyData": {
    "ringSize": 12,
    "ringSizeStandard": "HK",
    "wristCircumference": 16.5,
    "earDistance": 8
  },
  "remarks": "VIP客户"
}
```

**规则**：
- `vendorCode` 全局唯一
- `bodyData.ringSize`: HK标准 5-35，国际标准 3-13
- `bodyData.wristCircumference`: 单位cm，范围 10-25

**错误码**：30004

#### PUT /vendors/:id

#### DELETE /vendors/:id

**规则**：检查是否被采购单/销售单引用。

#### GET /vendors/:id/points

客户积分详情。

**响应**：

```json
{
  "code": 0,
  "data": {
    "vendorId": "uuid",
    "vendorName": "张女士",
    "pointsBalance": 150,
    "totalPointsEarned": 200,
    "recentEvents": [
      {
        "id": "uuid",
        "eventType": "EARN",
        "pointsChange": 50,
        "pointsBalance": 150,
        "referenceType": "sale",
        "referenceId": "uuid",
        "description": "销售单 SA202605250001 获得50积分",
        "createdAt": "2026-05-25T14:00:00+08:00"
      }
    ]
  }
}
```

---

### 4.4 配置管理

#### GET /configs

所有配置（按 group 分组）。

**响应**：

```json
{
  "code": 0,
  "data": {
    "INBOUND": [
      { "id": "uuid", "configKey": "ORDER_NO_PREFIX", "configValue": "IN", "description": "入库单号前缀", "valueType": "STRING" }
    ],
    "SALE": [
      { "id": "uuid", "configKey": "MIN_DISCOUNT", "configValue": "70", "description": "最低折扣(%)", "valueType": "NUMBER" },
      { "id": "uuid", "configKey": "STOCK_DEDUCTION_TIMING", "configValue": "ON_CONFIRM", "description": "库存扣减时机", "valueType": "STRING" },
      { "id": "uuid", "configKey": "POINTS_RATE", "configValue": "100", "description": "积分比率(每X元积1分)", "valueType": "NUMBER" },
      { "id": "uuid", "configKey": "POINTS_EXPIRY_MONTHS", "configValue": "24", "description": "积分有效期(月)", "valueType": "NUMBER" }
    ],
    "PURCHASE": [
      { "id": "uuid", "configKey": "INBOUND_QTY_TOLERANCE", "configValue": "10", "description": "入库数量容差(%)", "valueType": "NUMBER" },
      { "id": "uuid", "configKey": "INBOUND_COST_TOLERANCE", "configValue": "5", "description": "入库成本偏差容许(%)", "valueType": "NUMBER" }
    ],
    "FINANCE": [],
    "CUSTOMER": [],
    "PAYMENT": []
  }
}
```

#### GET /configs/:group

按组获取配置。

#### PUT /configs/:id

**请求**：`{ "configValue": "75" }`

**规则**：
- 按 `valueType` 校验：STRING/NUMBER/BOOLEAN/JSON
- 修改后记录审计日志
- 清除 Redis 配置缓存

---

### 4.5 仓库管理

#### GET /warehouses

仓库列表。

#### POST /warehouses

**请求**：`{ "warehouseName": "总仓", "warehouseCode": "WH01", "address": "深圳市xxx", "managerId": "uuid" }`

#### PUT /warehouses/:id

#### DELETE /warehouses/:id

**错误码**：30005

---

## 5. 采购管理接口

### 5.1 采购单

#### GET /purchase-orders

采购单列表。

**参数**：`page`, `pageSize`, `status`, `vendorId`, `startDate`, `endDate`

**响应**：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": "uuid",
        "orderNo": "PO202605250001",
        "vendorId": "uuid",
        "vendorName": "供应商A",
        "orderDate": "2026-05-25",
        "currency": "CNY",
        "exchangeRate": 1.0000,
        "status": "CONFIRMED",
        "totalAmount": 150000.00,
        "totalQuantity": 50,
        "itemCount": 5,
        "inboundQuantity": 30,
        "createdAt": "2026-05-25T10:00:00+08:00"
      }
    ]
  },
  "pagination": { "page": 1, "pageSize": 20, "total": 50 }
}
```

#### GET /purchase-orders/:id

采购单详情（含明细行）。

**响应**：

```json
{
  "code": 0,
  "data": {
    "id": "uuid",
    "orderNo": "PO202605250001",
    "vendor": { "id": "uuid", "vendorName": "供应商A", "vendorCode": "S001" },
    "orderDate": "2026-05-25",
    "currency": "HKD",
    "exchangeRate": 0.9000,
    "status": "CONFIRMED",
    "totalAmount": 150000.00,
    "totalQuantity": 50,
    "remarks": "5月补货",
    "approvedBy": "uuid",
    "approvedAt": "2026-05-25T11:00:00+08:00",
    "items": [
      {
        "id": "uuid",
        "styleId": "uuid",
        "styleNo": "ZZ-001",
        "materName": "淡水珍珠项链",
        "bigCateName": "珍珠",
        "smallCateName": "淡水珍珠",
        "quantity": 10,
        "unitPrice": 3000.00,
        "amount": 30000.00,
        "weight": 50.5,
        "inboundQuantity": 8,
        "remarks": ""
      }
    ],
    "createdAt": "2026-05-25T10:00:00+08:00",
    "createdBy": "uuid"
  }
}
```

#### POST /purchase-orders

创建采购单。

**请求**：

```json
{
  "vendorId": "uuid",
  "orderDate": "2026-05-25",
  "currency": "CNY",
  "exchangeRate": 1.0000,
  "remarks": "5月补货",
  "items": [
    {
      "styleId": "uuid",
      "materName": "淡水珍珠项链",
      "bigCateId": "uuid",
      "smallCateId": "uuid",
      "quantity": 10,
      "unitPrice": 3000.00,
      "weight": 50.5,
      "remarks": ""
    }
  ]
}
```

**规则**：
- 自动生成 `orderNo`: `PO` + YYYYMMDD + 4位流水号
- `currency`: CNY / USD / HKD
- `exchangeRate`: 精度4位小数
- 人民币金额 = 外币金额 × 汇率

#### PUT /purchase-orders/:id

更新采购单（仅 DRAFT 状态）。

#### DELETE /purchase-orders/:id

删除采购单（仅 DRAFT 状态）。

**错误码**：40001

#### PATCH /purchase-orders/:id/confirm

确认采购单。DRAFT → CONFIRMED。

**规则**：校验至少有一条明细行。

#### PATCH /purchase-orders/:id/close

关闭采购单。

**规则**：所有明细行已入库完成（或手动关闭）。

#### GET /purchase-orders/:id/inbound-summary

入库汇总。

**响应**：

```json
{
  "code": 0,
  "data": {
    "orderId": "uuid",
    "totalQuantity": 50,
    "totalAmount": 150000.00,
    "inboundQuantity": 30,
    "inboundAmount": 92000.00,
    "items": [
      {
        "styleNo": "ZZ-001",
        "orderedQty": 10,
        "inboundQty": 8,
        "remainingQty": 2,
        "variance": "-20%"
      }
    ]
  }
}
```

**采购单状态机**：

```
DRAFT → CONFIRMED → INBOUND → CLOSED
  │        │            │
  │可编辑   │可创建入库单  │已有入库记录
  │可删除   │不可编辑      │不可删除
```

---

### 5.2 入库单

#### GET /inbound-orders

入库单列表。

**参数**：`page`, `pageSize`, `status`, `purchaseOrderId`, `startDate`, `endDate`

#### GET /inbound-orders/:id

入库单详情（含饰品明细）。

**响应**：

```json
{
  "code": 0,
  "data": {
    "id": "uuid",
    "orderNo": "IN202605250001",
    "purchaseOrder": { "id": "uuid", "orderNo": "PO202605250001" },
    "vendor": { "id": "uuid", "vendorName": "供应商A" },
    "warehouse": { "id": "uuid", "warehouseName": "总仓" },
    "inboundDate": "2026-05-25",
    "status": "DRAFT",
    "totalQuantity": 10,
    "totalAmount": 30000.00,
    "totalWeight": 505.0,
    "operator": { "id": "uuid", "realName": "李四" },
    "remarks": "",
    "items": [
      {
        "id": "uuid",
        "materCode": "ZZ-01-0001",
        "barcode": "6901234567890",
        "materName": "淡水珍珠项链",
        "bigCateName": "珍珠",
        "smallCateName": "淡水珍珠",
        "styleNo": "ZZ-001",
        "quantity": 1,
        "weight": 50.5,
        "unitCost": 3000.00,
        "totalCost": 3000.00,
        "certNo": "GIA123456",
        "domesticCertNo": "NGTC2026001",
        "location": "A-01-03",
        "extData": {
          "mainStoneType": "珍珠",
          "mainStoneWeight": 8.5,
          "mainStoneCert": "",
          "mainStonePrice": 0,
          "subStoneType": "",
          "subStoneWeight": 0,
          "subStoneCount": 0,
          "settingFee": 0,
          "goldWeight": 5.2,
          "goldPurity": "S925"
        },
        "remarks": ""
      }
    ]
  }
}
```

#### POST /inbound-orders

创建入库单。

**请求**：

```json
{
  "purchaseOrderId": "uuid-or-null",
  "vendorId": "uuid",
  "warehouseId": "uuid",
  "inboundDate": "2026-05-25",
  "remarks": "",
  "items": [
    {
      "materName": "淡水珍珠项链",
      "bigCateId": "uuid",
      "smallCateId": "uuid",
      "styleId": "uuid",
      "quantity": 1,
      "weight": 50.5,
      "unitCost": 3000.00,
      "totalCost": 3000.00,
      "certNo": "GIA123456",
      "domesticCertNo": "NGTC2026001",
      "location": "A-01-03",
      "extData": {
        "mainStoneType": "珍珠",
        "mainStoneWeight": 8.5,
        "goldWeight": 5.2,
        "goldPurity": "S925"
      },
      "remarks": ""
    }
  ]
}
```

**规则**：
- 自动生成 `orderNo`: `IN` + YYYYMMDD + 4位流水号
- 自动为每条明细生成 `materCode`: 大类编码 + "-" + 小类编码 + "-" + 4位流水号
- 自动生成 `barcode`（可后续修改）
- 如关联采购单，校验供应商一致性

#### PUT /inbound-orders/:id

更新入库单（仅 DRAFT 状态）。

#### DELETE /inbound-orders/:id

删除入库单（仅 DRAFT 状态）。

**错误码**：40005

#### POST /inbound-orders/:id/validate

入库前校验。

**规则**：
- 如关联采购单：
  - 每行数量 ≤ 采购单对应行数量 × (1 + 容差%)
  - 容差默认 10%（可配置）
  - 总成本偏差 ≤ 采购单总金额 × 偏差容许%
  - 偏差容许默认 5%（可配置）
- 检查条码唯一性
- 检查必填字段完整

**响应**：

```json
{
  "code": 0,
  "data": {
    "valid": true,
    "warnings": [
      "第3行数量超出采购数量5%，但在容差范围内"
    ],
    "errors": []
  }
}
```

**错误码**：40003, 40004, 40006

#### PATCH /inbound-orders/:id/confirm

确认入库。DRAFT → CONFIRMED。

**规则**（在一个数据库事务中执行）：
1. 执行校验（同 validate）
2. 为每条明细创建 Material 记录
3. 为每条明细创建 StockLog (action: INBOUND)
4. 更新采购单状态（如全部入库 → INBOUND）
5. 如有应付，创建 Payable 记录

**入库单状态机**：

```
DRAFT → CONFIRMED
  │        │
  │可编辑   │不可修改
  │可删除   │触发库存创建
```

#### GET /materials/next-code

获取下一个饰品编码。

**参数**：`bigCateId`, `smallCateId`

**响应**：`{ "code": 0, "data": { "materCode": "ZZ-01-0001" } }`

---

## 6. 库存管理接口

### GET /materials

库存列表（多条件筛选）。

**参数**：`page`, `pageSize`, `bigCateId`, `smallCateId`, `status` (IN_STOCK/SOLD/LENT/DISPOSED/MODIFYING/RETURNED), `warehouseId`, `minPrice`, `maxPrice`, `minDays`, `maxDays`, `keyword`

**响应**：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": "uuid",
        "materCode": "ZZ-01-0001",
        "barcode": "6901234567890",
        "materName": "淡水珍珠项链",
        "bigCateName": "珍珠",
        "smallCateName": "淡水珍珠",
        "status": "IN_STOCK",
        "warehouseName": "总仓",
        "location": "A-01-03",
        "weight": 50.5,
        "totalCost": 3000.00,
        "sellingPrice": 5000.00,
        "daysInStock": 30,
        "vendorName": "供应商A",
        "inboundDate": "2026-04-25",
        "mainImageUrl": "/files/xxx/thumbnail.webp"
      }
    ]
  },
  "pagination": { "page": 1, "pageSize": 20, "total": 500 }
}
```

### GET /materials/:id

库存详情。

**响应**：包含完整 ext_data、供应商信息、入库单信息、流转记录。

### PUT /materials/:id

更新饰品信息（售价、仓位等）。

### PATCH /materials/batch

批量操作。

**请求**：

```json
{
  "materialIds": ["uuid1", "uuid2", "uuid3"],
  "action": "PRICE_ADJUST",
  "data": { "adjustType": "PERCENT", "adjustValue": 10 }
}
```

**action 类型**：
- `PRICE_ADJUST`: 调价，data: `{ adjustType: PERCENT|FIXED, adjustValue: number }`
- `LOCATION_TRANSFER`: 调仓，data: `{ warehouseId: string, location: string }`
- `STATUS_CHANGE`: 状态变更，data: `{ status: string, reason: string }`

### GET /materials/search

条码/编码搜索。

**参数**：`q` (搜索关键词)

**规则**：
- 条码精确匹配优先
- 无精确匹配时模糊搜索 mater_code / mater_name (pg_trgm)
- 返回最多 20 条

### GET /inventory/summary

库存汇总。

**参数**：`groupBy` (category | warehouse)

**响应**：

```json
{
  "code": 0,
  "data": [
    { "groupName": "珍珠", "quantity": 150, "totalCost": 450000.00, "totalSellingPrice": 750000.00 },
    { "groupName": "钻石", "quantity": 80, "totalCost": 1200000.00, "totalSellingPrice": 2000000.00 }
  ]
}
```

### GET /inventory/alerts

库存预警。

**参数**：`type` (LOW_STOCK | OVERDUE_LENT | LONG_IN_STOCK)

### GET /materials/:id/trace

饰品流转记录。

**响应**：

```json
{
  "code": 0,
  "data": [
    {
      "id": 100001,
      "actionType": "INBOUND",
      "quantityBefore": 0,
      "quantityChange": 1,
      "quantityAfter": 1,
      "referenceType": "inbound_order",
      "referenceNo": "IN202604250001",
      "operatorName": "李四",
      "warehouseName": "总仓",
      "createdAt": "2026-04-25T10:00:00+08:00"
    },
    {
      "id": 100002,
      "actionType": "SALE",
      "quantityBefore": 1,
      "quantityChange": -1,
      "quantityAfter": 0,
      "referenceType": "sale",
      "referenceNo": "SA202605250001",
      "operatorName": "张三",
      "warehouseName": "总仓",
      "createdAt": "2026-05-25T14:30:00+08:00"
    }
  ]
}
```

### 盘点接口 (Phase 2)

#### GET /stock-checks

盘点单列表。

#### GET /stock-checks/:id

#### POST /stock-checks

**请求**：`{ "warehouseId": "uuid", "checkDate": "2026-06-01", "remarks": "" }`

#### PATCH /stock-checks/:id/start

开始盘点。DRAFT → COUNTING。

#### POST /stock-checks/:id/scan

扫码盘点。

**请求**：`{ "barcode": "6901234567890", "actualQuantity": 1 }`

#### GET /stock-checks/:id/compare

系统对比（系统数量 vs 实际数量）。

#### PATCH /stock-checks/:id/complete

完成盘点。生成库存调整记录。

**盘点状态机**：DRAFT → COUNTING → COMPARING → COMPLETED

---

## 7. 销售管理接口

### GET /sales

销售单列表。

**参数**：`page`, `pageSize`, `status`, `vendorId` (客户), `startDate`, `endDate`, `paymentStatus`

**响应**：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": "uuid",
        "saleNo": "SA202605250001",
        "vendorName": "张女士",
        "saleDate": "2026-05-25",
        "status": "CONFIRMED",
        "sendStatus": "PENDING",
        "paymentStatus": "PAID",
        "totalAmount": 5000.00,
        "discountAmount": 500.00,
        "actualAmount": 4500.00,
        "pointsEarned": 45,
        "itemCount": 1,
        "operatorName": "张三",
        "createdAt": "2026-05-25T14:30:00+08:00"
      }
    ]
  },
  "pagination": { "page": 1, "pageSize": 20, "total": 200 }
}
```

### GET /sales/:id

销售单详情（含明细+支付）。

**响应**：

```json
{
  "code": 0,
  "data": {
    "id": "uuid",
    "saleNo": "SA202605250001",
    "vendor": { "id": "uuid", "vendorName": "张女士", "vendorCode": "C001", "pointsBalance": 195 },
    "saleDate": "2026-05-25",
    "status": "CONFIRMED",
    "sendStatus": "PENDING",
    "paymentStatus": "PAID",
    "totalAmount": 5000.00,
    "discountAmount": 500.00,
    "actualAmount": 4500.00,
    "pointsEarned": 45,
    "remarks": "",
    "operator": { "id": "uuid", "realName": "张三" },
    "items": [
      {
        "id": "uuid",
        "materialId": "uuid",
        "materCode": "ZZ-01-0001",
        "materName": "淡水珍珠项链",
        "bigCateName": "珍珠",
        "weight": 50.5,
        "unitPrice": 3000.00,
        "sellingPrice": 5000.00,
        "discount": 90,
        "actualPrice": 4500.00
      }
    ],
    "payments": [
      {
        "id": "uuid",
        "paymentMethod": "WECHAT",
        "amount": 4500.00,
        "paymentTime": "2026-05-25T14:31:00+08:00",
        "referenceNo": "wx202605250001",
        "operatorName": "张三"
      }
    ],
    "createdAt": "2026-05-25T14:30:00+08:00"
  }
}
```

### POST /sales

创建销售单。

**请求**：

```json
{
  "vendorId": "uuid",
  "saleDate": "2026-05-25",
  "remarks": "",
  "items": [
    {
      "materialId": "uuid",
      "discount": 90
    }
  ]
}
```

**规则**：
- 校验所有 materialId 状态为 IN_STOCK
- 自动计算: actualPrice = sellingPrice × discount / 100
- discount 范围: MIN_DISCOUNT(默认70) ~ 100
- 自动生成 `saleNo`: `SA` + YYYYMMDD + 4位流水号

### PUT /sales/:id

更新（仅 DRAFT 状态）。

### DELETE /sales/:id

删除（仅 DRAFT 状态）。

### POST /sales/calculate

实时价格计算。

**请求**：

```json
{
  "items": [
    { "materialId": "uuid", "discount": 90 },
    { "materialId": "uuid2", "discount": 85 }
  ]
}
```

**响应**：

```json
{
  "code": 0,
  "data": {
    "items": [
      {
        "materialId": "uuid",
        "materCode": "ZZ-01-0001",
        "materName": "淡水珍珠项链",
        "sellingPrice": 5000.00,
        "discount": 90,
        "actualPrice": 4500.00
      },
      {
        "materialId": "uuid2",
        "materCode": "ZS-01-0002",
        "materName": "钻石戒指",
        "sellingPrice": 20000.00,
        "discount": 85,
        "actualPrice": 17000.00
      }
    ],
    "totalAmount": 25000.00,
    "actualAmount": 21500.00,
    "discountAmount": 3500.00,
    "points": 215
  }
}
```

**错误码**：50003

### PATCH /sales/:id/confirm

确认销售。DRAFT → CONFIRMED。

**规则**（在一个数据库事务中执行）：
1. `SELECT ... FOR UPDATE` 锁定所有相关 material 行（悲观锁）
2. 校验所有 material 仍为 IN_STOCK
3. 更新 material: status → SOLD
4. 创建 StockLog (action: SALE) for each item
5. 如 actualAmount > 0，创建 PointEvent (EARN)
6. 更新 vendor points_balance
7. DRAFT → CONFIRMED

**错误码**：50002, 50006

### PATCH /sales/:id/cancel

取消销售。CONFIRMED → CANCELLED。

**规则**：
- 仅 CONFIRMED 状态可取消
- 如有支付记录，不可直接取消（需先退款）
- 恢复 material: status → IN_STOCK
- 创建 StockLog (action: RETURN)
- 扣回积分: 创建 PointEvent (EARN, pointsChange 为负值)

**错误码**：50004, 50005

### GET /sales/:id/payments

支付记录列表。

### POST /sales/:id/payments

添加支付记录。

**请求**：

```json
{
  "paymentMethod": "WECHAT",
  "amount": 4500.00,
  "referenceNo": "wx202605250001"
}
```

**规则**：
- `paymentMethod`: CASH / WECHAT / ALIPAY / BANK_CARD / OTHER
- 支付总额 ≤ actualAmount
- 支付总额 = actualAmount 时 paymentStatus → PAID

**销售单状态机**：

```
status:     DRAFT → CONFIRMED → CANCELLED
sendStatus: PENDING → SHIPPED
paymentStatus: UNPAID → PARTIAL → PAID
```

### POST /sales/:id/return (Phase 2)

销售退货。

**请求**：

```json
{
  "items": [
    { "saleItemId": "uuid", "returnReason": "质量问题" }
  ],
  "refundMethod": "ORIGINAL"
}
```

---

## 8. 出库扩展接口 (Phase 2)

### 8.1 借出归还

#### GET /lend-orders

借出单列表。

#### GET /lend-orders/:id

#### POST /lend-orders

**请求**：

```json
{
  "vendorId": "uuid",
  "lendDate": "2026-06-01",
  "expectedReturnDate": "2026-06-15",
  "items": [{ "materialId": "uuid" }],
  "remarks": "展会借出"
}
```

#### PATCH /lend-orders/:id/lend

确认借出。DRAFT → LENT。更新 material status → LENT。

#### PATCH /lend-orders/:id/return

归还操作。

**请求**：

```json
{
  "items": [
    { "materialId": "uuid", "returnStatus": "RETURNED" },
    { "materialId": "uuid2", "returnStatus": "SOLD", "saleId": "uuid" }
  ]
}
```

**状态机**：DRAFT → LENT → PARTIALLY_RETURNED → RETURNED

### 8.2 改款

#### GET /modify-orders

#### POST /modify-orders

**请求**：

```json
{
  "originalMaterialId": "uuid",
  "modifyType": "SIZE_CHANGE",
  "modifyCost": 500.00,
  "remarks": "改大一号"
}
```

**状态机**：DRAFT → PROCESSING → COMPLETED

### 8.3 处置

#### GET /dispose-orders

#### POST /dispose-orders

**请求**：

```json
{
  "disposeType": "SCRAP",
  "items": [{ "materialId": "uuid", "disposeReason": "损坏", "estimatedValue": 0 }]
}
```

#### PATCH /dispose-orders/:id/confirm

确认处置。更新 material status → DISPOSED。

**状态机**：DRAFT → CONFIRMED

---

## 9. 财务管理接口 (Phase 2)

### 9.1 费用管理

#### GET /charges

费用列表。

**参数**：`page`, `pageSize`, `chargeType` (EXPENSE/INCOME), `status` (DRAFT/APPROVED/REJECTED), `startDate`, `endDate`

#### GET /charges/:id

#### POST /charges

**请求**：

```json
{
  "chargeType": "EXPENSE",
  "amount": 5000.00,
  "chargeDate": "2026-06-01",
  "category": "办公用品",
  "description": "5月办公用品采购"
}
```

#### PATCH /charges/:id/approve

审批通过。DRAFT → APPROVED。

**规则**：审批人不能与申请人相同。

**错误码**：70005

#### PATCH /charges/:id/reject

审批驳回。

**请求**：`{ "reason": "缺少发票" }`

**状态机**：DRAFT → APPROVED / REJECTED

### 9.2 应收管理

#### GET /receivables

应收列表。

**参数**：`page`, `pageSize`, `vendorId`, `status` (PENDING/PARTIAL/COMPLETED/OVERDUE), `startDate`, `endDate`

#### GET /receivables/:id

**规则**：
- 销售确认时自动创建
- 每日定时任务标记逾期（超过 due_date → OVERDUE）

### 9.3 应付管理

#### GET /payables

应付列表。参数同应收。

**规则**：入库确认时自动创建。

### 9.4 收付流水

#### GET /transactions

收付流水。

**参数**：`page`, `pageSize`, `transactionType` (INCOME/EXPENSE), `paymentMethod`, `startDate`, `endDate`

---

## 10. 报表接口 (Phase 2)

### GET /reports/sales-detail

销售明细报表。

**参数**：`startDate`, `endDate`, `bigCateId`, `vendorId`, `operatorId`

**响应**：23列数据列表，支持汇总行。

### GET /reports/monthly-sales

月度销售统计。

**参数**：`year`, `month`

**响应**：月度汇总 + 同比增长 + 图表数据。

### GET /reports/sales-category

销售分类统计。

**参数**：`startDate`, `endDate`

**响应**：按大类汇总 + 饼图/柱状图数据。

### GET /reports/inventory-detail

在库明细报表。

**参数**：`bigCateId`, `status`, `warehouseId`

**响应**：67列数据列表（可折叠分组）。

### GET /reports/stock-summary

库存汇总报表。

**参数**：`groupBy` (category | warehouse)

**响应**：汇总数据 + 热力图数据。

### GET /reports/flow-records

流转记录报表。

**参数**：`materialId`, `startDate`, `endDate`

**响应**：时间线数据。

### GET /reports/receivables

应收报表。

**参数**：`vendorId`, `agingBucket` (30 / 60 / 90)

**响应**：账龄分析数据 (30天 / 30-60天 / 60+天)。

### GET /reports/cash-flow

现金流量表。

**参数**：`startDate`, `endDate`

**响应**：收支汇总卡片数据。

### POST /reports/export

通用导出。

**请求**：

```json
{
  "reportType": "SALES_DETAIL",
  "filters": { "startDate": "2026-05-01", "endDate": "2026-05-31" },
  "format": "EXCEL",
  "columns": ["saleNo", "saleDate", "materName", "actualPrice"]
}
```

**响应**：文件下载流。

**规则**：
- `format`: EXCEL / PDF
- 最大导出 100,000 行
- Excel 使用流式生成防止 OOM

---

## 11. 文件接口 (Phase 2)

### POST /files/upload

文件上传。

**请求**：`multipart/form-data`

- `file`: 文件 (max 10MB)
- `entityType`: 关联实体类型 (material / style / vendor)
- `entityId`: 关联实体 ID

**规则**：
- 允许扩展名: jpg, jpeg, png, webp, xlsx, pdf
- MIME type 校验
- 文件名随机化存储
- 自动生成缩略图（图片）
- 每个 material 最多 20 张图

**响应**：

```json
{
  "code": 0,
  "data": {
    "id": "uuid",
    "fileName": "image.jpg",
    "filePath": "/2026/05/25/abc123.jpg",
    "fileSize": 102400,
    "mimeType": "image/jpeg",
    "thumbnailPath": "/2026/05/25/abc123_thumb.webp"
  }
}
```

### GET /files/:id

文件信息。

### DELETE /files/:id

删除文件（软删除关联关系）。

### GET /files/entity/:entityType/:entityId

获取关联文件列表（按 sortOrder 排序）。

---

## 12. Dashboard 接口

### GET /dashboard/overview

首页数据看板。

**响应**：

```json
{
  "code": 0,
  "data": {
    "kpis": {
      "todaySales": { "amount": 25000.00, "count": 5, "yoyGrowth": 12.5 },
      "monthlySales": { "amount": 380000.00, "target": 500000.00, "progress": 76 },
      "inventoryCount": 520,
      "inventoryValue": 2800000.00,
      "receivablesBalance": 120000.00,
      "overdueReceivables": 30000.00,
      "pendingDocuments": 8,
      "todayCustomers": 12,
      "avgTransactionValue": 5000.00
    },
    "salesTrend": {
      "dates": ["05-01", "05-02", "...", "05-30"],
      "amounts": [15000, 22000, "..."],
      "margins": [25, 30, "..."]
    },
    "categoryDistribution": [
      { "name": "珍珠", "value": 150000 },
      { "name": "钻石", "value": 120000 }
    ],
    "topProducts": [
      { "materName": "淡水珍珠项链", "salesCount": 15, "salesAmount": 75000 }
    ],
    "topSalespeople": [
      { "realName": "张三", "salesAmount": 120000, "salesCount": 20 }
    ],
    "alerts": [
      { "type": "LOW_STOCK", "message": "钻石戒指库存低于预警线", "count": 3 },
      { "type": "OVERDUE_LENT", "message": "3件饰品借出超期", "count": 3 }
    ],
    "recentActivities": [
      { "action": "SALE", "description": "销售单 SA202605250001", "operator": "张三", "time": "2026-05-25T14:30:00+08:00" }
    ]
  }
}
```

### GET /dashboard/purchase (Phase 2)

采购看板。

### GET /dashboard/inventory (Phase 2)

库存看板。

### GET /dashboard/finance (Phase 2)

财务看板。
