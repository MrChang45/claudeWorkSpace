# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Project Name**: 门店采购管理小程序 (Store Procurement Management Miniprogram)
**Project Type**: WeChat Miniprogram (微信小程序) + CloudBase (云开发)

> You MUST read the cloudbase-guidelines skill FIRST when working with CloudBase projects.

### Current Status
- **Stage**: 开发接近完成 (CloudFunctions 已实现，Pages 基本完成)
- **Requirements Document**: `门店采购管理小程序_需求规格说明书.md`

### 开发进度总览

#### 页面进度 (36个页面)
| 模块 | 页面 | 状态 |
|------|------|------|
| 登录注册 | login/login, login/register | ✅ 完成 |
| 门店店员 | shop-assistant/index | ✅ 完成 |
| 审核岗 | auditor/index, audit-list, audit-detail, history, my | ✅ 完成 |
| 店长 | shop-manager/shop-home, shop-profile, shop-report | ✅ 完成 |
| 老板 | boss/boss-home, boss-approval, boss-profile, boss-report, boss-store-detail | ✅ 完成 |
| 商品 | product/product-list, product-detail | ✅ 完成 |
| 采购 | purchase/cart, my-orders, order-detail, purchaser-orders, purchase-execute | ✅ 完成 |
| 报表 | report/boss-dashboard, monthly-report, store-report | ✅ 完成 |
| 管理后台 | admin/* (7个页面) | ✅ 完成 |
| 公共 | common/edit-password, my/profile, import-products | ✅ 完成 |

#### 云函数进度 (33个云函数)
| 模块 | 云函数 | 状态 |
|------|--------|------|
| auth | login, logout, register, getUserInfo | ✅ |
| user | createUser, getUserList, updateUser, disableUser, auditRegisterUser, updatePassword | ✅ |
| store | createStore, getStoreList, updateStore, initHeadquarters | ✅ |
| product | getProductList, getProductDetail, createProduct, updateProduct, batchImport, importProducts, getImportTemplate, checkUpdate, getAllProducts, batchUpdateImageUrl, updateImageUrls | ✅ |
| purchase | createPurchaseOrder, getMyPurchaseOrders, getPurchaseOrderDetail, resubmitPurchaseOrder | ✅ |
| audit | auditOrder, getAuditOrdersWithStatus, getPendingAuditOrders, getAuditHistory | ✅ |
| report | getBossDashboard, getMonthlyReport, getMultiDimensionReport, getStorePurchaseStats, getAuditorPurchaseStats | ✅ |
| sync | syncBaseData, checkDataVersion | ✅ |
| system | getSystemConfig, getPermissionConfig, updateSystemConfig, updatePermissionConfig | ✅ |

#### 数据库进度
| 组件 | 状态 |
|------|------|
| collections (Schema定义) | ✅ 完成 |
| triggers (触发器) | ✅ 完成 |
| init (初始化脚本) | ✅ 完成 |

### Core Business Model

```
角色: 超管 | 门店店员 | 门店店长 | 审核岗 | 采购岗 | 老板

采购流程:
门店提报 → 待审核 → 待采购 → 采购中 → 待到货 → 已到货
                ↓
             已驳回 (可重新提报)
```

### Key Technical Features
- **动态菜单权限**: 角色菜单由超管后台配置，非代码硬编码
- **强制退出机制**: 基础数据(商品/门店/权限配置)变更时强制所有用户重新登录
- **本地缓存**: 商品数据缓存至小程序本地，登录时检测版本号更新
- **金额双轨**: 区分"提报金额"与"实际执行金额"

---

## Architecture

### 项目结构
```
cloudfunctions/     # 云函数（认证/用户/门店/商品/采购/审核/报表/系统）
pages/              # 小程序前端页面
database/           # 数据库 Schema、触发器、初始化脚本
│   ├── collections/ # 集合 Schema 定义
│   ├── triggers/   # 触发器
│   └── init/       # 初始化脚本
scripts/            # 部署脚本
libs/               # 公共库（cloudcall.js 云函数调用封装）
```

### 小程序端架构
- 基于微信小程序原生开发
- 使用 CloudBase 云开发模式 (前端直连云数据库)
- 本地缓存策略: 商品/品牌/类别/系统配置
- **角色首页路由**: `pages/index/index.js` 根据 userInfo.role 跳转
- **自定义TabBar**: `custom-tabbar` 组件实现角色专属导航，非 app.json 配置

### 角色首页映射
```
SUPER_ADMIN    → /pages/admin/* (管理后台)
AUDITOR        → /pages/auditor/index
SHOP_MANAGER   → /pages/shop-manager/shop-home
SHOP_ASSISTANT → /pages/shop-assistant/index
PURCHASER      → /pages/purchase/cart
BOSS           → /pages/boss/boss-home
```

### 核心业务逻辑

#### 商品数据同步流程
1. 登录成功后调用 `sync/syncBaseData` 获取商品/类别/门店数据
2. `app.downloadProductImages()` 下载商品图片到本地
3. 图片存储路径: `${wx.env.USER_DATA_PATH}/product_images/`
4. 商品列表优先从本地缓存读取，无数据时提示同步
5. 触发同步: `app.triggerProductSync()`

#### 本地存储键值
| 键名 | 说明 |
|------|------|
| products | 商品数据缓存 |
| categories | 类别数据缓存 |
| stores | 门店数据缓存 |
| productImageMap | 商品ID到本地图片路径映射 |
| cart | 购物车数据 |
| systemConfig | 系统配置 |
| dataVersion | 数据版本号 |
| userInfo | 用户信息 |
| token | 登录令牌 |

#### 订单状态流转
```
草稿(本地) → 待审核 → 待采购 → 采购中 → 待到货 → 已到货
                 ↓
              已驳回 → (调整后重新提报)
```

### 数据模型
```
用户 (user) ←→ 门店 (store)
采购订单 (purchase_order) ←→ 采购明细 (purchase_order_item)
商品 (product) ←→ 商品类别 (product_category)
角色权限 (role_permission) ←→ 系统配置 (system_config)
```

### 核心表结构
| 表名 | 说明 |
|------|------|
| user | 用户表 (手机号+密码登录) |
| store | 门店表 |
| product | 商品表 (含采购价/零售价) |
| product_category | 商品类别表 (17类) |
| purchase_order | 采购需求单 |
| purchase_order_item | 采购需求明细 |
| audit_log | 审核记录表 |
| role_permission | 角色权限配置 |
| system_config | 系统配置 |

---

## 待办事项与已知问题

### 待完成
- [ ] 老板报表图表可视化（折线图、柱状图）
- [ ] 超管后台权限细分（字段权限、功能权限配置页面）
- [ ] 消息通知功能（审核结果、采购进度）

### 已知问题
- [x] 审核岗登录跳转路径已修复
- [x] 店员角色商品列表本地数据加载已修复
- [x] 商品图片本地缓存下载已实现
- [x] 自定义TabBar在所有Tab页显示已修复
- [x] 采购岗完整工作流已实现（全部订单→执行采购→标记到货→确认签收）
- [x] 各角色TabBar动态渲染已修复
- [x] 门店管理页面已完善
- [x] 各角色导航跳转已修复（使用reLaunch替代switchTab）

---

## Commands

### 环境配置
```bash
# 安装依赖
npm install

# .env.local 配置 CloudBase 环境 ID
ENV_ID={{env.ENV_ID}}
```

### 云函数部署

```bash
# 增量部署 - 只部署新增或修改的云函数（推荐）
node scripts/deploy-changed.js

# 或使用 bash 脚本
bash scripts/deploy-changed.sh

# 部署全部云函数（不推荐，耗时较长）
tcb fn deploy --all --yes
```

### 项目初始化
```bash
# 解压小程序模板
unzip miniprogram-cloudbase-miniprogram-template.zip
```

### 开发调试
```bash
# 微信开发者工具打开项目目录
# 使用云开发控制台管理数据库和云函数
```

---

## Spec Workflow

本项目使用 spec-workflow 规范开发流程:

| 阶段 | 产物 | 模板位置 |
|------|------|---------|
| 需求分析 | requirements-template.md | .spec-workflow/templates/ |
| 系统设计 | design-template.md | .spec-workflow/templates/ |
| 任务分解 | tasks-template.md | .spec-workflow/templates/ |
| 产品设计 | product-template.md | .spec-workflow/templates/ |
| 技术方案 | tech-template.md | .spec-workflow/templates/ |
| 项目结构 | structure-template.md | .spec-workflow/templates/ |

---

## 编码规范

### 代码注释
- 注释语言: **中文**
- 类/函数必须有 Javadoc 风格注释

### 代码风格
- KISS原则: 追求代码简洁，避免过度工程
- DRY原则: 避免重复代码，主动抽象复用
- YAGNI原则: 仅实现当前所需功能
- SOLID原则: 单一职责、开闭原则、里氏替换、接口隔离、依赖反转

### 危险操作确认
| 操作类型 | 影响范围 | 风险评估 |
|---------|---------|---------|
| 文件删除 | 不可逆 | 可能丢失代码 |
| git reset --hard | 不可逆 | 可能丢失提交 |
| git push --force | 不可逆 | 可能覆盖远程 |
| 环境变量修改 | 全局影响 | 可能破坏其他程序 |
| 数据库删除/结构变更 | 不可逆 | 数据丢失 |

---

## 枚举值定义

```sql
-- 用户角色
ROLE: SUPER_ADMIN | SHOP_ASSISTANT | SHOP_MANAGER | AUDITOR | PURCHASER | BOSS

-- 用户状态
USER_STATUS: PENDING_AUDIT | APPROVED | DISABLED | DELETED

-- 订单状态
-- 流程：草稿态(本地) -> 待审核 -> 待采购 -> 采购中 -> 待到货 -> 已到货
--       或：待审核 -> 已驳回 -> (调整后重新提报)
ORDER_STATUS: PENDING_AUDIT | APPROVED | REJECTED | PURCHASING | PENDING_DELIVERY | DELIVERED

-- 商品类别类型
CATEGORY_TYPE: COSMETIC | OPERATION

-- 审核操作
AUDIT_ACTION: APPROVE | REJECT

-- 数据权限范围
DATA_SCOPE: SELF | STORE | ALL
```
