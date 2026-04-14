# 门店采购管理小程序 - CloudBase 云开发

## 项目概述

基于微信小程序云开发（CloudBase）的门店采购管理系统，支持6种角色协同、动态权限配置、强制退出机制、图片上传等企业级功能。

## 功能模块

### 角色与权限

| 角色 | 代码 | 主题色 | Tab页 | 核心职责 |
|------|------|--------|-------|----------|
| 超级管理员 | SUPER_ADMIN | #6366F1 靛蓝 | 首页/管理/门店/我的 | 用户管理、门店管理、权限配置 |
| 门店店员 | SHOP_ASSISTANT | #0D9488 青绿 | 首页/采购/我的提报/我的 | 提报采购需求 |
| 门店店长 | SHOP_MANAGER | #0D9488 青绿 | 首页/采购/门店提报/我的 | 门店采购+门店报表 |
| 审核岗 | AUDITOR | #D97706 琥珀 | 首页/审核/我的 | 审核各门店采购需求 |
| 采购岗 | PURCHASER | #2563EB 蓝色 | 首页/全部订单/商品管理/我的 | 执行采购+商品管理 |
| 老板 | BOSS | #7C3AED 紫色 | 首页/报表/审批/我的 | 全局报表+采购审批 |

### 业务流程
```
门店提报 → 待审核 → 已通过 → 采购中 → 待到货 → 已到货
              ↓
           已驳回 (可重新提报)
```

## 项目结构

```
├── app.js                    # 应用入口（登录/同步/角色路由）
├── app.json                  # 应用配置（页面/TabBar）
├── libs/
│   └── cloudcall.js          # 云函数调用封装
├── utils/
│   ├── format.wxs            # WXS格式化工具
│   └── imageCache.js         # 商品图片本地缓存
├── components/
│   ├── custom-tabbar/        # 自定义TabBar（角色动态渲染）
│   ├── cart-float-bar/       # 购物车浮动栏
│   ├── cart-panel/           # 购物车面板
│   ├── auditor-tabbar/       # 审核岗TabBar
│   └── sync-dialog/          # 数据同步弹窗
├── pages/
│   ├── login/                # 登录注册
│   ├── super-admin/          # 超管后台（9页）
│   ├── shop-assistant/       # 店员端（7页）
│   ├── shop-manager/         # 店长端（9页）
│   ├── auditor/              # 审核岗（6页）
│   ├── purchaser/            # 采购岗（9页）
│   ├── boss/                 # 老板端（6页）
│   └── common/               # 公共页面（1页）
├── cloudfunctions/           # 云函数（12模块46个函数）
├── database/                 # 数据库Schema+触发器+初始化
│   ├── collections/          # 10个集合Schema定义
│   ├── triggers/             # 触发器
│   └── init/                 # 初始化脚本
├── images/                   # 静态图片资源
└── scripts/                  # 部署和导入脚本
```

## 前端页面清单（48个页面）

### 登录注册（2页）
| 页面路径 | 说明 |
|----------|------|
| pages/login/login/login | 登录页 |
| pages/login/register/register | 注册页 |

### 超级管理员（9页）
| 页面路径 | 说明 | 导航栏色 |
|----------|------|----------|
| pages/super-admin/home/index | 管理后台首页 | #4F46E5 |
| pages/super-admin/user-management/index | 用户管理 | #4F46E5 |
| pages/super-admin/user-create/index | 创建用户 | #4F46E5 |
| pages/super-admin/user-audit/index | 用户审核 | #4F46E5 |
| pages/super-admin/store-management/index | 门店管理 | #4F46E5 |
| pages/super-admin/category-management/index | 类别管理 | #4F46E5 |
| pages/super-admin/permission-config/index | 权限配置 | #4F46E5 |
| pages/super-admin/system-config/index | 系统配置 | #4F46E5 |
| pages/super-admin/profile/index | 我的 | #4F46E5 |

### 门店店员（7页）
| 页面路径 | 说明 | 导航栏色 |
|----------|------|----------|
| pages/shop-assistant/home/index | 首页 | #0D9488 |
| pages/shop-assistant/product-list/index | 采购TAB（左分类+右商品独立滚动） | #0D9488 |
| pages/shop-assistant/product-detail/index | 商品详情 | #0D9488 |
| pages/shop-assistant/cart/index | 购物车 | #0D9488 |
| pages/shop-assistant/my-orders/index | 我的提报 | #0D9488 |
| pages/shop-assistant/order-detail/index | 提报详情 | #0D9488 |
| pages/shop-assistant/profile/index | 我的 | #0D9488 |

### 门店店长（9页）
| 页面路径 | 说明 | 导航栏色 |
|----------|------|----------|
| pages/shop-manager/home/index | 首页 | #0D9488 |
| pages/shop-manager/product-list/index | 采购TAB | #0D9488 |
| pages/shop-manager/product-detail/index | 商品详情 | #0D9488 |
| pages/shop-manager/cart/index | 购物车 | #0D9488 |
| pages/shop-manager/my-orders/index | 门店提报 | #0D9488 |
| pages/shop-manager/order-detail/index | 提报详情 | #0D9488 |
| pages/shop-manager/report/index | 门店报表 | #0D9488 |
| pages/shop-manager/store-report/index | 门店详情报表 | #0D9488 |
| pages/shop-manager/profile/index | 我的 | #0D9488 |

### 审核岗（6页）
| 页面路径 | 说明 | 导航栏色 |
|----------|------|----------|
| pages/auditor/home/index | 首页（统计+待审核+门店筛选） | #B45309 |
| pages/auditor/audit-list/index | 审核列表 | #B45309 |
| pages/auditor/audit-detail/index | 审核详情 | #B45309 |
| pages/auditor/history/index | 审核历史 | #B45309 |
| pages/auditor/profile/index | 我的 | #B45309 |
| pages/auditor/index | 审核岗入口 | #B45309 |

### 采购岗（9页）
| 页面路径 | 说明 | 导航栏色 |
|----------|------|----------|
| pages/purchaser/home/index | 首页 | #1D4ED8 |
| pages/purchaser/orders/index | 全部订单 | #1D4ED8 |
| pages/purchaser/order-detail/index | 订单详情 | #1D4ED8 |
| pages/purchaser/purchase-execute/index | 执行采购 | #1D4ED8 |
| pages/purchaser/product-list/index | 商品管理（左分类+右商品独立滚动） | #1D4ED8 |
| pages/purchaser/product-detail/index | 商品详情 | #1D4ED8 |
| pages/purchaser/product-edit/index | 新增/编辑商品（图片上传） | #1D4ED8 |
| pages/purchaser/import-products/index | 批量导入 | #1D4ED8 |
| pages/purchaser/profile/index | 我的 | #1D4ED8 |

### 老板（6页）
| 页面路径 | 说明 | 导航栏色 |
|----------|------|----------|
| pages/boss/home/index | 首页（数据大盘+审批记录+年度趋势） | #5B21B6 |
| pages/boss/report/index | 报表（月份切换+门店排名） | #5B21B6 |
| pages/boss/approval/index | 审批中心（待审批+审批记录双Tab） | #5B21B6 |
| pages/boss/profile/index | 我的（审批概览统计） | #5B21B6 |
| pages/boss/store-detail/index | 门店详情 | #5B21B6 |
| pages/boss/dashboard/index | 数据大盘 | #5B21B6 |

### 公共（1页）
| 页面路径 | 说明 |
|----------|------|
| pages/common/edit-password/index | 修改密码 |

## 云函数清单（46个）

### 认证模块 auth（4个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| auth/login | 手机号+密码登录 | phone, password |
| auth/register | 用户注册 | phone, password, name, role, storeId |
| auth/getUserInfo | 获取用户信息 | — |
| auth/logout | 退出登录 | — |

### 用户管理 user（6个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| user/createUser | 创建用户 | phone, password, name, role, storeId |
| user/updateUser | 更新用户 | id, name, role, storeId, status |
| user/disableUser | 停用用户 | id |
| user/getUserList | 获取用户列表 | role, status, page, pageSize |
| user/auditRegisterUser | 审核注册用户 | id, action, remark |
| user/updatePassword | 修改密码 | oldPassword, newPassword |

### 门店管理 store（4个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| store/createStore | 创建门店 | name, address, managerName, phone |
| store/updateStore | 更新门店 | id, name, address, status |
| store/getStoreList | 获取门店列表 | status, page, pageSize |
| store/initHeadquarters | 初始化总部门店 | — |

### 商品类别 category（3个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| category/createCategory | 创建类别 | name, categoryNo, categoryType |
| category/updateCategory | 更新类别 | id, name, status |
| category/getCategoryList | 获取类别列表 | — |

### 商品管理 product（11个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| product/createProduct | 创建商品 | name, categoryId, brand, spec, imageUrl, purchasePrice, retailPrice |
| product/updateProduct | 更新商品 | id, name, categoryId, brand, spec, imageUrl, purchasePrice, retailPrice, status |
| product/getProductList | 获取商品列表 | page, pageSize, categoryId, status |
| product/getProductDetail | 获取商品详情 | productId |
| product/getAllProducts | 获取全部商品 | — |
| product/importProducts | 导入商品（Excel） | data |
| product/batchImport | 批量导入 | products |
| product/getImportTemplate | 获取导入模板 | — |
| product/checkUpdate | 检查商品更新 | version |
| product/batchUpdateImageUrl | 批量更新图片URL | updates |
| product/updateImageUrls | 更新图片URL | — |

### 采购需求 purchase（4个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| purchase/createPurchaseOrder | 创建采购单 | storeId, items, remark |
| purchase/getMyPurchaseOrders | 我的提报记录 | page, pageSize, status, startDate, endDate |
| purchase/getPurchaseOrderDetail | 采购单详情 | orderId |
| purchase/resubmitPurchaseOrder | 重新提报 | orderId |

### 审核 audit（4个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| audit/getPendingAuditOrders | 待审核列表 | page, pageSize, storeId |
| audit/auditOrder | 审核操作 | orderId, action(APPROVE/REJECT), rejectReason |
| audit/getAuditHistory | 审核历史 | orderId, auditorId, limit |
| audit/getAuditOrdersWithStatus | 按状态查询审核 | status, page, pageSize |

### 采购执行 purchasing（3个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| purchasing/getAllPurchaseOrders | 全部采购单 | page, pageSize, status, startDate, endDate |
| purchasing/executePurchase | 执行采购 | orderId, items(actualQuantity, actualPrice) |
| purchasing/markDelivered | 标记已到货 | orderId |

### 报表 report（5个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| report/getBossDashboard | 老板数据大盘 | — |
| report/getMonthlyReport | 月度报表 | month |
| report/getMultiDimensionReport | 多维度分析 | dimension(STORE), startDate, endDate, topN |
| report/getStorePurchaseStats | 门店采购统计 | storeId, startDate, endDate |
| report/getAuditorPurchaseStats | 审核岗统计 | — |

### 系统配置 system（4个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| system/getSystemConfig | 获取系统配置 | — |
| system/updateSystemConfig | 更新系统配置 | configs |
| system/getPermissionConfig | 获取权限配置 | role |
| system/updatePermissionConfig | 更新权限配置 | role, menuCodes, permissions, dataScope |

### 数据同步 sync（2个）
| 云函数 | 说明 | 参数 |
|--------|------|------|
| sync/checkDataVersion | 检测数据版本 | currentVersions |
| sync/syncBaseData | 同步基础数据 | — |

## 数据库集合（10个）

### user - 用户表
| 字段 | 类型 | 说明 |
|------|------|------|
| phone | string | 手机号（登录账号，唯一索引） |
| password | string | 密码（bcrypt加密） |
| name | string | 姓名 |
| role | enum | 角色：SUPER_ADMIN/SHOP_ASSISTANT/SHOP_MANAGER/AUDITOR/PURCHASER/BOSS |
| roleName | string | 角色名称（冗余） |
| store_id | ObjectId | 所属门店ID（店员/店长必填） |
| storeName | string | 门店名称（冗余） |
| status | enum | 状态：PENDING_AUDIT/APPROVED/DISABLED/DELETED |
| loginToken | string | 登录Token（强制退出用） |
| loginTokenExpire | Date | Token过期时间 |
| passwordChangedAt | Date | 密码修改时间 |

**索引**: phone(唯一), role+status, store_id+status, created_at

### store - 门店表
| 字段 | 类型 | 说明 |
|------|------|------|
| store_no | string | 门店编号（格式STORE_YYYYMMDD_XXX，唯一索引） |
| name | string | 门店名称 |
| address | string | 门店地址 |
| managerName | string | 负责人姓名 |
| phone | string | 联系电话 |
| status | enum | 状态：ENABLED/DISABLED |

**索引**: store_no(唯一), status+name, created_at

### product - 商品表
| 字段 | 类型 | 说明 |
|------|------|------|
| product_no | string | 商品编号（格式PROD_YYYYMMDD_XXX，唯一索引） |
| name | string | 商品名称 |
| category_id | ObjectId | 类别ID |
| category_name | string | 类别名称（冗余） |
| brand | string | 品牌（化妆品必填） |
| spec | string | 规格 |
| image_url | string | 商品主图URL |
| retail_price | number | 零售价（单位：**分**） |
| purchase_price | number | 采购价（单位：**分**） |
| version | number | 数据版本号（缓存控制） |
| status | enum | 状态：ENABLED/DISABLED |

**索引**: product_no(唯一), category_id+status, brand+status, name, status+version

### product_category - 商品类别表
| 字段 | 类型 | 说明 |
|------|------|------|
| category_no | string | 类别编码（如SKIN_CARE，唯一索引） |
| name | string | 类别名称 |
| category_type | enum | 类型：COSMETIC(化妆品)/OPERATION(门店经营) |
| parent_id | ObjectId | 父级ID（支持二级分类） |
| level | number | 层级深度 |
| sort_order | number | 排序号 |
| image_url | string | 类别图片 |
| status | enum | 状态：ENABLED/DISABLED |

**默认17类**: 护肤/彩妆/面膜/洁面/爽肤水/精华/乳液面霜/防晒/眼唇护理/身体护理/男士护理/婴幼护肤/头发护理/美容工具/零食/购物袋包装/其它

### purchase_order - 采购订单表
| 字段 | 类型 | 说明 |
|------|------|------|
| order_no | string | 订单编号（格式PO_YYYYMMDDHHmmss_XXX，唯一索引） |
| store_id | ObjectId | 门店ID |
| store_name | string | 门店名称（冗余） |
| applicant_id | ObjectId | 申请人ID |
| applicant_name | string | 申请人姓名（冗余） |
| status | enum | 状态：PENDING_AUDIT/APPROVED/REJECTED/PURCHASING/PENDING_DELIVERY/DELIVERED |
| report_amount | number | 提报金额（单位：**分**） |
| actual_amount | number | 实际执行金额（单位：**分**） |
| remark | string | 提报备注 |
| audit_remark | string | 审核备注 |
| reject_reason | string | 驳回原因 |
| reject_count | number | 驳回次数 |
| item_count | number | 商品种类数 |

**索引**: order_no(唯一), store_id+status+created_at, applicant_id+status+created_at, status+created_at, created_at

### purchase_order_item - 采购订单明细表
| 字段 | 类型 | 说明 |
|------|------|------|
| order_id | ObjectId | 关联订单ID |
| product_id | ObjectId | 商品ID |
| product_no | string | 商品编号（冗余） |
| product_name | string | 商品名称（冗余） |
| category_name | string | 类别名称（冗余） |
| brand | string | 品牌（冗余） |
| spec | string | 规格（冗余） |
| image_url | string | 商品图片（冗余） |
| quantity | number | 需求数量 |
| purchase_price | number | 采购价（单位：**分**） |
| subtotal_report | number | 提报小计（单位：**分**） |
| actual_quantity | number | 实际采购数量 |
| actual_price | number | 实际采购单价（单位：**分**） |
| subtotal_actual | number | 实际小计（单位：**分**） |
| purchase_remark | string | 采购备注 |

**索引**: order_id, product_id

### audit_log - 审核记录表
| 字段 | 类型 | 说明 |
|------|------|------|
| order_id | ObjectId | 关联订单ID |
| order_no | string | 订单编号（冗余） |
| auditor_id | ObjectId | 审核人ID |
| auditor_name | string | 审核人姓名（冗余） |
| action | enum | 操作：APPROVE/REJECT |
| remark | string | 审核备注 |
| reject_reason | string | 驳回原因 |

**索引**: order_id+created_at, auditor_id+created_at, created_at

### role_permission - 角色权限配置表
| 字段 | 类型 | 说明 |
|------|------|------|
| role | string | 角色编码（唯一索引） |
| role_name | string | 角色名称 |
| menu_codes | array | 可访问的菜单编码列表 |
| permissions | array | 功能权限列表 |
| data_scope | enum | 数据权限：SELF/STORE/ALL |

### system_config - 系统配置表
| 字段 | 类型 | 说明 |
|------|------|------|
| config_key | string | 配置键（唯一索引） |
| config_value | string | 配置值 |
| value_type | enum | 值类型：BOOLEAN/NUMBER/STRING/JSON |
| description | string | 配置说明 |
| version | number | 版本号 |
| impact_scope | enum | 影响范围：ALL_USERS/STORE_SPECIFIC |

**默认配置**: show_retail_price(false), show_purchase_price(true), max_products_per_order(50), auto_close_days(30)

### data_version - 数据版本表
| 字段 | 类型 | 说明 |
|------|------|------|
| version_type | string | 版本类型：products/categories/stores/config/permission（唯一索引） |
| version | number | 当前版本号 |
| force_logout_enabled | boolean | 是否启用强制退出 |
| force_logout_scope | enum | 强制退出范围：ALL/SPECIFIC_USERS |

## 角色TabBar映射

### custom-tabbar 组件
自定义TabBar根据角色动态渲染，非app.json配置。智能导航：
- tabBar页面（app.json中注册的10个）使用 `wx.switchTab`
- 非tabBar页面使用 `wx.navigateTo` 或 `wx.redirectTo`

### app.json tabBar.list（10个，上限10个）
| 页面路径 | Tab文字 | 角色 |
|----------|---------|------|
| pages/super-admin/home/index | 首页 | 超管 |
| pages/shop-assistant/home/index | 首页 | 店员 |
| pages/shop-assistant/product-list/index | 采购 | 店员 |
| pages/shop-assistant/my-orders/index | 提报 | 店员 |
| pages/shop-manager/home/index | 首页 | 店长 |
| pages/shop-manager/my-orders/index | 提报 | 店长 |
| pages/auditor/home/index | 首页 | 审核岗 |
| pages/auditor/audit-list/index | 审核 | 审核岗 |
| pages/purchaser/home/index | 首页 | 采购岗 |
| pages/boss/home/index | 首页 | 老板 |

## 核心特性

### 1. 动态菜单权限
角色的菜单权限由超管在后台动态配置，不在代码中硬编码。

### 2. 强制退出机制
当基础数据（商品/门店/类别/权限配置/系统配置）发生变更时，所有已登录的受影响用户被强制退出。

### 3. 本地缓存策略
商品数据缓存至小程序本地，登录时检测版本号更新，节省带宽。图片下载到 `${wx.env.USER_DATA_PATH}/product_images/` 目录。

### 4. 金额双轨制
- **提报金额**: Σ(采购价 × 需求数量)
- **实际执行金额**: Σ(实际采购价 × 实际采购数量)
- 所有价格以**分**为单位存储，前端显示时/100转为元

### 5. 图片上传
采购岗新增/编辑商品支持图片上传：
- `wx.chooseMedia` 支持拍照和相册选择
- `cloud.uploadFile` 上传到云存储 `products/` 目录
- 本地图片缓存 `imageCache` 工具统一管理

### 6. 老板审批
老板角色拥有采购审批权限（与审核岗共享 `audit/auditOrder` 云函数），审批记录中包含审批人(auditor_name)信息。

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
# 增量部署（推荐）
node scripts/deploy-changed.js

# 部署全部
tcb fn deploy --all --yes
```

### 3. 配置云数据库安全规则
在云开发控制台中配置各集合的安全规则。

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
- 前端显示时需/100转为元

### 版本控制
- data_version 集合记录各模块版本号
- 基础数据变更时 version +1
- 客户端通过 checkDataVersion 检测更新

### 本地存储键值
| 键名 | 说明 |
|------|------|
| products | 商品数据缓存 |
| categories | 类别数据缓存 |
| stores | 门店数据缓存 |
| productImageMap | 商品ID→本地图片路径映射 |
| cart | 购物车数据 |
| systemConfig | 系统配置 |
| dataVersion | 数据版本号 |
| userInfo | 用户信息 |
| token | 登录令牌 |
| loginTime | 登录时间 |
| savedPhone | 保存的手机号 |
| lastProductCheckTime | 上次商品检查时间 |
