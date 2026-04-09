# 门店采购管理小程序 - CloudBase 云开发

## 项目概述

基于微信小程序云开发（CloudBase）的门店采购管理系统，支持多角色协同、动态权限配置、强制退出机制等企业级功能。

## 功能模块

### 角色与权限
- **超管 (SUPER_ADMIN)**: 系统最高权限，负责用户管理、门店管理、基础数据维护、权限配置
- **门店店员 (SHOP_ASSISTANT)**: 提报采购需求
- **门店店长 (SHOP_MANAGER)**: 查看本门店采购明细和报表
- **审核岗 (AUDITOR)**: 审核各门店提交的采购需求
- **采购岗 (PURCHASER)**: 执行已审核通过的采购任务
- **老板 (BOSS)**: 查看全量数据和多维度报表

### 业务流程
```
门店提报 → 待审核 → 已通过 → 已采购 → 已到货
              ↓
           已驳回 (可重新提报)
```

## 项目结构

```
├── cloudfunctions/          # 云函数
│   ├── auth/               # 认证模块
│   │   ├── login/         # 登录
│   │   ├── register/      # 注册
│   │   ├── getUserInfo/   # 获取用户信息
│   │   └── logout/        # 退出
│   ├── user/              # 用户管理
│   ├── store/             # 门店管理
│   ├── category/          # 类别管理
│   ├── product/           # 商品管理
│   ├── purchase/          # 采购需求
│   ├── audit/             # 审核
│   ├── purchasing/       # 采购执行
│   ├── report/            # 报表
│   ├── system/            # 系统配置
│   └── sync/              # 数据同步
│
├── database/              # 数据库相关
│   ├── collections/       # 集合 Schema 定义
│   ├── triggers/          # 触发器
│   └── init/              # 初始化脚本
│
└── miniprogram/          # 小程序端（待开发）
```

## 数据库集合

| 集合名 | 说明 |
|--------|------|
| user | 用户表 |
| store | 门店表 |
| product_category | 商品类别表 |
| product | 商品表 |
| purchase_order | 采购订单表 |
| purchase_order_item | 采购订单明细表 |
| audit_log | 审核记录表 |
| role_permission | 角色权限配置表 |
| system_config | 系统配置表 |
| data_version | 数据版本表 |

## 核心特性

### 1. 动态菜单权限
角色的菜单权限由超管在后台动态配置，不在代码中硬编码。

### 2. 强制退出机制
当基础数据（商品/门店/类别/权限配置/系统配置）发生变更时，所有已登录的受影响用户被强制退出。

### 3. 本地缓存策略
商品数据缓存至小程序本地，登录时检测版本号更新，节省带宽。

### 4. 金额双轨制
- **提报金额**: Σ(采购价 × 需求数量)
- **实际执行金额**: Σ(实际采购价 × 实际采购数量)

## 快速开始

### 1. 初始化数据库
在云开发控制台中运行 `database/init/database_init.js` 脚本初始化：
- 系统配置
- 数据版本
- 角色权限
- 商品类别（17类）
- 超管账户（手机号: 13800138000）

### 2. 部署云函数
```bash
# 使用微信开发者工具部署所有云函数
# 或使用 tcb cli
tcb fn deploy --all
```

### 3. 配置云数据库安全规则
在云开发控制台中配置各集合的安全规则。

## API 文档

### 认证模块
| 云函数 | 方法 | 说明 |
|--------|------|------|
| auth/login | POST | 手机号+密码登录 |
| auth/register | POST | 用户注册 |
| auth/getUserInfo | GET | 获取用户信息 |
| auth/logout | POST | 退出登录 |

### 用户管理
| 云函数 | 方法 | 说明 |
|--------|------|------|
| user/createUser | POST | 创建用户 |
| user/updateUser | POST | 更新用户 |
| user/disableUser | POST | 停用用户 |
| user/getUserList | GET | 获取用户列表 |
| user/auditRegisterUser | POST | 审核注册用户 |

### 门店管理
| 云函数 | 方法 | 说明 |
|--------|------|------|
| store/createStore | POST | 创建门店 |
| store/updateStore | POST | 更新门店 |
| store/getStoreList | GET | 获取门店列表 |

### 商品类别管理
| 云函数 | 方法 | 说明 |
|--------|------|------|
| category/createCategory | POST | 创建类别 |
| category/updateCategory | POST | 更新类别 |
| category/getCategoryList | GET | 获取类别列表 |

### 商品管理
| 云函数 | 方法 | 说明 |
|--------|------|------|
| product/createProduct | POST | 创建商品 |
| product/updateProduct | POST | 更新商品 |
| product/getProductList | GET | 获取商品列表 |
| product/getProductDetail | GET | 获取商品详情 |

### 采购需求
| 云函数 | 方法 | 说明 |
|--------|------|------|
| purchase/createPurchaseOrder | POST | 创建采购单 |
| purchase/getMyPurchaseOrders | GET | 我的提报记录 |
| purchase/getPurchaseOrderDetail | GET | 采购单详情 |
| purchase/resubmitPurchaseOrder | POST | 重新提报 |

### 审核
| 云函数 | 方法 | 说明 |
|--------|------|------|
| audit/getPendingAuditOrders | GET | 待审核列表 |
| audit/auditOrder | POST | 审核操作 |
| audit/getAuditHistory | GET | 审核历史 |

### 采购执行
| 云函数 | 方法 | 说明 |
|--------|------|------|
| purchasing/getAllPurchaseOrders | GET | 全部采购单 |
| purchasing/executePurchase | POST | 执行采购 |
| purchasing/markDelivered | POST | 标记已到货 |

### 报表
| 云函数 | 方法 | 说明 |
|--------|------|------|
| report/getBossDashboard | GET | 老板大盘 |
| report/getMonthlyReport | GET | 月度收支报表 |
| report/getMultiDimensionReport | GET | 多维度分析 |
| report/getStorePurchaseStats | GET | 门店采购统计 |

### 系统配置
| 云函数 | 方法 | 说明 |
|--------|------|------|
| system/getSystemConfig | GET | 获取系统配置 |
| system/updateSystemConfig | POST | 更新系统配置 |
| system/getPermissionConfig | GET | 获取权限配置 |
| system/updatePermissionConfig | POST | 更新权限配置 |

### 数据同步
| 云函数 | 方法 | 说明 |
|--------|------|------|
| sync/checkDataVersion | POST | 检测数据版本 |
| sync/syncBaseData | POST | 同步基础数据 |

## 开发规范

### 代码注释
- 注释语言: **中文**
- 类/函数必须有 Javadoc 风格注释

### 代码风格
- KISS原则: 追求代码简洁，避免过度工程
- DRY原则: 避免重复代码，主动抽象复用
- YAGNI原则: 仅实现当前所需功能

### 价格存储
- 所有价格以**分**为单位存储，避免浮点数精度问题
- 金额字段: retail_price, purchase_price, report_amount, actual_amount

### 版本控制
- data_version 集合记录各模块版本号
- 基础数据变更时 version +1
- 客户端通过 checkDataVersion 检测更新

## 联系方式

技术问题请联系开发团队。
