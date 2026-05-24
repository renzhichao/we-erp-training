# 示例珠宝公司 ERP 系统 - 数据模型

## 实体关系概览

```
┌─────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  角色    │────→│  用户     │     │  客商     │←────│  销售单   │
│  Role    │     │  User    │     │  Vendor  │     │  Sale    │
└─────────┘     └──────────┘     └──────────┘     └──────────┘
                                     ↑                  │
┌─────────┐     ┌──────────┐         │            ┌────┴─────┐
│  分类    │────→│  款式     │         │            │ 销售明细  │
│  Cate    │     │  Style   │         │            │ SaleItem │
└─────────┘     └──────────┘         │            └──────────┘
                     │               │
                     ↓               │
┌──────────┐   ┌──────────┐   ┌─────┴────┐   ┌──────────┐
│  采购单   │──→│  入库单   │──→│  饰品/库存 │──→│ 出库单    │
│  PurOrder│   │  MaterHand│   │  Mater   │   │ SendOut  │
└──────────┘   └──────────┘   └──────────┘   └──────────┘
                                                     │
┌──────────┐   ┌──────────┐   ┌──────────┐     ┌────┴─────┐
│  费用     │   │  收付记录  │   │  应收/应付 │     │ 盘点单    │
│  Charge   │   │  Recall   │   │  Receive  │     │ Check    │
└──────────┘   └──────────┘   └──────────┘     └──────────┘
```

## 核心实体定义

### 1. 系统管理域

#### Role（角色）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| role_name | varchar(50) | 角色名称 |
| role_desc | varchar(200) | 角色说明 |
| data_days | int | 数据可见天数 |
| view_cost | boolean | 是否可查看成本 |

#### User（用户）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| username | varchar(50) | 登录名 |
| password | varchar(200) | 密码 |
| real_name | varchar(50) | 真实姓名 |
| org_id | int | 所属组织ID |
| role_id | int | 关联角色 |
| status | tinyint | 状态(启用/禁用) |

#### Org（组织/公司）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| org_name | varchar(100) | 公司名称 |

#### Log（操作日志）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| username | varchar(50) | 用户名 |
| ip | varchar(50) | IP地址 |
| source_page | varchar(200) | 来源页面 |
| action | varchar(500) | 操作说明 |
| created_at | datetime | 操作时间 |

### 2. 基础数据域

#### Cate（分类 - 大类/小类层级）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| parent_id | int | 父分类ID (null=大类) |
| cate_name | varchar(50) | 分类名称 |
| cate_type | enum('big','small') | 分类层级 |
| sort_order | int | 排序 |

**现有大类**: 珍珠、钻石、其它宝石、琥珀、翡翠、配件、足金、改款镶嵌、木制品、赠送、活动、时尚珠宝、大牌、卡梅奥(Cameo)、非洲翠、和田玉

#### Style（款式）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| big_cate_id | int | 大类 |
| small_cate_id | int | 小类 |
| series | varchar(50) | 系列 |
| style_no | varchar(50) | 款式款号 |
| style_name | varchar(100) | 款式名称 |
| quality_no | varchar(50) | 金属成色 |
| shape | varchar(50) | 款式形状 |
| www_url | varchar(500) | 链接 |
| remark | text | 备注 |

#### Vendor（客商 - 客户/供应商）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| vendor_no | varchar(30) | 客商编号 |
| vendor_name | varchar(100) | 客商名称 |
| points | decimal(12,2) | 可用积分 |
| wx_nickname | varchar(100) | 微信昵称 |
| wx_id | varchar(100) | 微信号 |
| referrer_name | varchar(50) | 推荐人姓名 |
| bind_mobile | varchar(20) | 绑定手机 |
| mobile | varchar(20) | 手机 |
| address | varchar(200) | 地址 |
| birthday | date | 生日 |
| ring_size_1 | varchar(10) | 手寸1-手寸 |
| ring_hand_1 | varchar(10) | 手寸1-佩戴左右手 |
| ring_finger_1 | varchar(10) | 手寸1-佩戴手指 |
| ring_size_2 | varchar(10) | 手寸2-手寸 |
| ring_hand_2 | varchar(10) | 手寸2-佩戴左右手 |
| ring_finger_2 | varchar(10) | 手寸2-佩戴手指 |
| wrist_size | varchar(10) | 手腕周长 |
| ear_hole_dist | varchar(10) | 耳洞到耳垂底部距离 |
| ear_lobe_thick | varchar(10) | 耳垂厚度 |
| remark | text | 备注 |
| vendor_type | enum | 类型(供应商/工厂/客户) |
| vendor_category | enum | 分类(个人/同行/BNI/贵人圈/视频号) |
| service_user_id | int | 客服管理员 |

#### Lable（标签模板）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| lable_type | int | 标签类型 |
| lable_desc | varchar(100) | 标签说明 |

### 3. 采购管理域

#### PurOrder（采购单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 采购单号 |
| doc_no | varchar(30) | 凭证号 |
| bill_date | datetime | 单据时间 |
| vendor_id | int | 供应商 |
| buyer_id | int | 采购员(用户) |
| total_weight | decimal(12,3) | 采购重量 |
| total_count | int | 采购粒数 |
| total_amount | decimal(14,2) | 采购金额(外币) |
| rmb_amount | decimal(14,2) | 人民币金额 |
| exchange_rate | decimal(10,4) | 汇率 |
| remark | text | 备注 |
| status | enum | 状态(草稿/已入库/已关闭) |

### 4. 库存/物料域

#### Mater（饰品/物料 - 核心实体）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| mater_code | varchar(30) | 饰品编码 |
| barcode | varchar(50) | 饰品条码 |
| name | varchar(100) | 品名 |
| big_cate_id | int | 大类 |
| small_cate_id | int | 小类 |
| series | varchar(50) | 系列 |
| style_id | int | 款式 |
| quantity | int | 数量 |
| weight | decimal(12,3) | 重量 |
| gold_weight | decimal(12,3) | 金重 |
| stone_weight | decimal(12,3) | 石重 |
| cost_price | decimal(14,2) | 成本价 |
| sale_price | decimal(14,2) | 售价 |
| tag_price | decimal(14,2) | 标签价 |
| cert_no | varchar(50) | 证书号 |
| material | varchar(50) | 材质 |
| warehouse_id | int | 库位 |
| location | varchar(50) | 存放位置 |
| status | enum | 状态(在库/已售/借出/处置/改款中) |
| image_url | varchar(500) | 图片路径 |
| pur_order_id | int | 来源采购单 |
| in_date | date | 入库日期 |
| remark | text | 备注 |

#### MaterHand（入库单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 入库单号 |
| bill_date | date | 入库日期 |
| vendor_id | int | 供应商 |
| pur_order_id | int | 关联采购单 |
| in_type | enum | 入库类型(采购入库/退货入库/其他) |
| warehouse_id | int | 库位 |
| mater_id | int | 关联饰品 |
| status | enum | 状态 |

### 5. 出库/销售域

#### Sale（销售单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 销售单号 |
| sale_date | datetime | 销售时间 |
| sale_user_id | int | 销售人员 |
| vendor_id | int | 客户 |
| plan_send_date | date | 预计发货时间 |
| total_amount | decimal(14,2) | 销售金额 |
| received_amount | decimal(14,2) | 收款金额 |
| status | enum | 状态(待发货/已发货/已完成) |
| remark | text | 备注 |

#### SaleItem（销售明细）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| sale_id | int | 销售单ID |
| mater_id | int | 饰品ID |
| price | decimal(14,2) | 售价 |
| discount | decimal(5,2) | 折扣 |
| quantity | int | 数量 |

#### SendOut（事务发料单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 发料单号 |
| bill_date | date | 日期 |
| receiver | varchar(50) | 领料人 |
| reason | varchar(200) | 事由 |
| status | enum | 状态 |

#### LendReturn（借出归还单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 借出单号 |
| lend_date | date | 借出日期 |
| borrower | varchar(50) | 借用人 |
| return_date | date | 归还日期 |
| mater_id | int | 饰品ID |
| status | enum | 状态(借出/已归还) |

#### CustomerRecord（客户需求单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 需求单号 |
| vendor_id | int | 客户 |
| description | text | 需求描述 |
| expected_date | date | 预计交付日 |
| status | enum | 状态 |

#### MaterModify（饰品改款单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 改款单号 |
| original_mater_id | int | 原饰品 |
| new_mater_id | int | 新饰品(改后) |
| modify_desc | text | 改款要求 |
| status | enum | 状态 |

#### MaterDispose（处置单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 处置单号 |
| mater_id | int | 饰品ID |
| dispose_reason | varchar(200) | 处置原因 |
| dispose_type | enum | 处置类型(报废/折价) |

### 6. 微信/客户服务域

#### WxExchange（兑换记录）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| vendor_id | int | 客户 |
| points_used | decimal(12,2) | 使用积分 |
| gift_item | varchar(100) | 兑换物品 |
| exchange_date | datetime | 兑换时间 |

#### WxCent（兑换管理）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| item_name | varchar(100) | 兑换项目 |
| points_required | decimal(12,2) | 所需积分 |
| stock | int | 库存 |

#### WxSale（电子保单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| sale_id | int | 关联销售单 |
| vendor_id | int | 客户 |
| policy_no | varchar(50) | 保单号 |

#### MobileBind（手机绑定）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| vendor_id | int | 客户 |
| mobile | varchar(20) | 手机号 |
| bind_date | datetime | 绑定时间 |
| status | enum | 状态 |

### 7. 财务管理域

#### Charge（费用）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| charge_date | date | 费用日期 |
| charge_type | varchar(50) | 费用类型 |
| amount | decimal(14,2) | 金额 |
| summary | varchar(200) | 摘要 |
| handler_id | int | 经办人 |
| check_status | enum | 审核状态(待审核/已通过/已拒绝) |
| checker_id | int | 审核人 |

#### Receive（应收管理）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| vendor_id | int | 客户 |
| sale_id | int | 关联销售单 |
| receivable_amount | decimal(14,2) | 应收金额 |
| received_amount | decimal(14,2) | 已收金额 |
| balance | decimal(14,2) | 余额 |
| due_date | date | 到期日 |

#### Pay（应付管理）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| vendor_id | int | 供应商 |
| pur_order_id | int | 关联采购单 |
| payable_amount | decimal(14,2) | 应付金额 |
| paid_amount | decimal(14,2) | 已付金额 |
| balance | decimal(14,2) | 余额 |

#### Recall（收付记录）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| recall_date | date | 收付日期 |
| recall_type | enum | 类型(收入/支出) |
| amount | decimal(14,2) | 金额 |
| counterparty | varchar(100) | 对方 |
| ref_bill_no | varchar(30) | 关联单号 |
| handler_id | int | 经办人 |

#### Check（盘点单）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| bill_no | varchar(30) | 盘点单号 |
| check_date | date | 盘点日期 |
| warehouse_id | int | 库位 |
| status | enum | 状态(进行中/已完成) |

#### CheckItem（盘点明细）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| check_id | int | 盘点单ID |
| mater_id | int | 饰品ID |
| system_qty | int | 系统数量 |
| actual_qty | int | 实际数量 |
| diff_qty | int | 差异数量 |
