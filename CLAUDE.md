# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Project Name**: 门店采购管理小程序 (Store Procurement Management Miniprogram)
**Project Type**: WeChat Miniprogram (微信小程序) + CloudBase (云开发)

> You MUST read the cloudbase-guidelines skill FIRST when working with CloudBase projects.

### Current Status
- **Stage**: 开发完成 (CloudFunctions 已实现，Pages 全部完成)
- **Requirements Document**: `门店采购管理小程序_需求规格说明书.md`

### 开发进度总览

#### 页面进度（48个页面）
| 模块 | 页面数 | 状态 |
|------|--------|------|
| 登录注册 | 2 | ✅ 完成 |
| 超级管理员 | 9 | ✅ 完成 |
| 门店店员 | 7 | ✅ 完成 |
| 门店店长 | 9 | ✅ 完成 |
| 审核岗 | 6 | ✅ 完成 |
| 采购岗 | 9 | ✅ 完成 |
| 老板 | 6 | ✅ 完成 |
| 公共 | 1 | ✅ 完成 |

#### 云函数进度（46个云函数，12个模块）
| 模块 | 云函数 | 状态 |
|------|--------|------|
| auth | login, logout, register, getUserInfo | ✅ |
| user | createUser, getUserList, updateUser, disableUser, auditRegisterUser, updatePassword | ✅ |
| store | createStore, getStoreList, updateStore, initHeadquarters | ✅ |
| category | createCategory, getCategoryList, updateCategory | ✅ |
| product | getProductList, getProductDetail, createProduct, updateProduct, getAllProducts, importProducts, batchImport, getImportTemplate, checkUpdate, batchUpdateImageUrl, updateImageUrls | ✅ |
| purchase | createPurchaseOrder, getMyPurchaseOrders, getPurchaseOrderDetail, resubmitPurchaseOrder | ✅ |
| audit | auditOrder, getAuditOrdersWithStatus, getPendingAuditOrders, getAuditHistory | ✅ |
| purchasing | getAllPurchaseOrders, executePurchase, markDelivered | ✅ |
| report | getBossDashboard, getMonthlyReport, getMultiDimensionReport, getStorePurchaseStats, getAuditorPurchaseStats | ✅ |
| sync | syncBaseData, checkDataVersion | ✅ |
| system | getSystemConfig, getPermissionConfig, updateSystemConfig, updatePermissionConfig | ✅ |
| database_init | 初始化脚本 | ✅ |

#### 数据库进度
| 组件 | 状态 |
|------|------|
| collections (10个Schema定义) | ✅ 完成 |
| triggers (触发器) | ✅ 完成 |
| init (初始化脚本) | ✅ 完成 |

### Core Business Model

```
角色: 超管 | 门店店员 | 门店店长 | 审核岗 | 采购岗 | 老板

采购流程:
门店提报 → 待审核 → 已通过 → 采购中 → 待到货 → 已到货
                ↓
             已驳回 (可重新提报)
```

### Key Technical Features
- **动态菜单权限**: 角色菜单由超管后台配置，非代码硬编码
- **强制退出机制**: 基础数据(商品/门店/权限配置)变更时强制所有用户重新登录
- **本地缓存**: 商品数据缓存至小程序本地，登录时检测版本号更新
- **金额双轨**: 区分"提报金额"与"实际执行金额"，均以分为单位存储
- **图片上传**: 采购岗商品管理支持拍照/相册上传图片到云存储
- **老板审批**: 老板角色拥有采购审批权限，审批记录含审批人信息

---

## Architecture

### 项目结构
```
cloudfunctions/     # 云函数（12模块46个）
pages/              # 小程序前端页面（48个）
database/           # 数据库 Schema、触发器、初始化脚本
components/         # 公共组件（custom-tabbar等）
libs/               # 公共库（cloudcall.js 云函数调用封装）
utils/              # 工具（format.wxs, imageCache.js）
images/             # 静态图片资源
scripts/            # 部署脚本
```

### 小程序端架构
- 基于微信小程序原生开发
- 使用 CloudBase 云开发模式 (前端直连云数据库)
- 本地缓存策略: 商品/品牌/类别/系统配置
- **角色首页路由**: `app.js` 中 `goToRoleHome()` 根据 userInfo.role 跳转
- **自定义TabBar**: `custom-tabbar` 组件实现角色专属导航

### 角色首页映射
```
SUPER_ADMIN    → /pages/super-admin/home/index     (#6366F1 靛蓝)
SHOP_ASSISTANT → /pages/shop-assistant/home/index   (#0D9488 青绿)
SHOP_MANAGER   → /pages/shop-manager/home/index     (#0D9488 青绿)
AUDITOR        → /pages/auditor/home/index          (#D97706 琥珀)
PURCHASER      → /pages/purchaser/home/index        (#2563EB 蓝色)
BOSS           → /pages/boss/home/index             (#7C3AED 紫色)
```

### 角色TabBar配置
| 角色 | Tab1 | Tab2 | Tab3 | Tab4 |
|------|------|------|------|------|
| 超管 | 首页 | 管理 | 门店 | 我的 |
| 店员 | 首页 | 采购 | 我的提报 | 我的 |
| 店长 | 首页 | 采购 | 门店提报 | 我的 |
| 审核岗 | 首页 | 审核 | — | 我的 |
| 采购岗 | 首页 | 全部订单 | 商品管理 | 我的 |
| 老板 | 首页 | 报表 | 审批 | 我的 |

### 核心业务逻辑

#### 商品数据同步流程
1. 登录成功后调用 `sync/syncBaseData` 获取商品/类别/门店数据
2. `app.downloadProductImages()` 下载商品图片到本地
3. 图片存储路径: `${wx.env.USER_DATA_PATH}/product_images/`
4. 商品列表优先从本地缓存读取，无数据时提示同步
5. 触发同步: `app.triggerProductSync()`

#### 图片上传流程（采购岗商品管理）
1. `wx.chooseMedia` 选择图片（拍照/相册，限制5MB）
2. `cloud.uploadFile` 上传到云存储 `products/` 目录
3. `imageCache.saveImageToLocal` 更新本地缓存
4. 编辑商品时支持更换/删除图片

#### 老板审批流程
1. 老板角色与审核岗共享 `audit/auditOrder` 云函数
2. 审批页双Tab：待审批 + 审批记录
3. 审批记录含审批人(auditor_name)和驳回原因
4. 首页展示最近审批记录和驳回金额

#### 订单状态流转
```
草稿(本地) → 待审核 → 已通过 → 采购中 → 待到货 → 已到货
                 ↓
              已驳回 → (调整后重新提报)
```

### 数据模型
```
用户 (user) ←→ 门店 (store)
采购订单 (purchase_order) ←→ 采购明细 (purchase_order_item) ←→ 商品 (product)
商品 (product) ←→ 商品类别 (product_category)
审核记录 (audit_log) ←→ 采购订单 (purchase_order)
角色权限 (role_permission) / 系统配置 (system_config) / 数据版本 (data_version)
```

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
- [x] 老板角色全部TAB页重构（紫色主题+审批权限+报表）
- [x] 采购岗商品管理重构（仿店员采购TAB+图片上传+编辑商品）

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

**注意**: 云函数部署时函数名需用 `-` 替代 `/`，如 `audit-auditOrder` 而非 `audit/auditOrder`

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

### 价格存储规范
- 所有价格以**分**为单位存储，避免浮点数精度问题
- 前端显示时需 /100 转为元
- 金额字段: retail_price, purchase_price, report_amount, actual_amount

### WXML注意事项
- WXML不支持数组方法如indexOf、includes，需用WXS或data预处理
- 条件渲染用 `wx:if` / `wx:elif` / `wx:else`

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
-- 流程：草稿态(本地) -> 待审核 -> 已通过 -> 采购中 -> 待到货 -> 已到货
--       或：待审核 -> 已驳回 -> (调整后重新提报)
ORDER_STATUS: PENDING_AUDIT | APPROVED | REJECTED | PURCHASING | PENDING_DELIVERY | DELIVERED

-- 商品/门店状态
ENTITY_STATUS: ENABLED | DISABLED

-- 商品类别类型
CATEGORY_TYPE: COSMETIC | OPERATION

-- 审核操作
AUDIT_ACTION: APPROVE | REJECT

-- 数据权限范围
DATA_SCOPE: SELF | STORE | ALL

-- 系统配置值类型
CONFIG_VALUE_TYPE: BOOLEAN | NUMBER | STRING | JSON

-- 强制退出范围
FORCE_LOGOUT_SCOPE: ALL | SPECIFIC_USERS

-- 版本类型
VERSION_TYPE: products | categories | stores | config | permission
```

---

## 常见问题与踩坑

### 云函数部署
- 部署时函数名用 `-` 替代 `/`，如 `product-createProduct`
- backup目录中的旧路径引用可能导致编译报错

### 价格单位
- 云端存储为**分**，前端显示为**元**（需/100）
- 购物车中价格字段需统一使用分→元的转换

### TabBar相关
- app.json tabBar.list 上限10个条目
- custom-tabbar智能导航：tabBar页用switchTab，非tabBar页用navigateTo/redirectTo
- 底部TabBar避让：bottom-placeholder高度 = calc(100rpx + env(safe-area-inset-bottom) + 20rpx)

### 图片缓存
- 登录时同步下载商品图片到 `${wx.env.USER_DATA_PATH}/product_images/`
- 商品编辑页通过 `imageCache.getImageSync` 获取本地图片路径
- 图片上传失败时保存操作终止，不会丢失已有图片
