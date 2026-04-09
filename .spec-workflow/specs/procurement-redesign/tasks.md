# 采购环节改造任务分解

## 任务列表

### 阶段一：基础组件开发

#### Task 1.1: 创建 CartFloatBar 购物车悬浮栏组件
- **文件**: `components/cart-float-bar/index.*`
- **依赖**: 无
- **验收**: 悬浮栏显示总数量/金额，点击可展开面板

#### Task 1.2: 创建 CartPanel 购物车详情面板组件
- **文件**: `components/cart-panel/index.*`
- **依赖**: Task 1.1
- **验收**: 展示购物车列表，支持增删改

#### Task 1.3: 创建 SyncDialog 同步进度对话框组件
- **文件**: `components/sync-dialog/index.*`
- **依赖**: 无
- **验收**: 显示进度，不可取消，错误可重试

---

### 阶段二：云函数开发

#### Task 2.1: 创建 product/checkUpdate 云函数
- **文件**: `cloudfunctions/product/checkUpdate/index.js`
- **依赖**: 数据库有版本控制字段
- **验收**: 返回 hasUpdate、latestVersion

#### Task 2.2: 创建 product/getAllProducts 云函数
- **文件**: `cloudfunctions/product/getAllProducts/index.js`
- **依赖**: Task 2.1
- **验收**: 返回全量商品列表和版本号

---

### 阶段三：页面改造

#### Task 3.1: 改造商品列表页 - 增加购物车悬浮栏
- **文件**: `pages/product/product-list.*`
- **依赖**: Task 1.1
- **验收**: 底部显示悬浮栏，实时更新数量金额

#### Task 3.2: 改造商品详情页 - 增加购物车悬浮栏
- **文件**: `pages/product/product-detail.*`
- **依赖**: Task 1.1
- **验收**: 底部显示悬浮栏，操作按钮整合

#### Task 3.3: 改造主页 - 增加更新检查逻辑
- **文件**: `pages/index/index.*`
- **依赖**: Task 1.3, Task 2.1, Task 2.2
- **验收**: 首次进入检查更新，有更新时弹窗提示

#### Task 3.4: 重构购物车页面 - 改为草稿管理
- **文件**: `pages/purchase/cart.*`
- **依赖**: Task 1.2
- **验收**: 草稿列表展示，支持编辑/删除/提交

#### Task 3.5: 改造我的提报页面 - 区分草稿和云端订单
- **文件**: `pages/purchase/my-orders.*`
- **依赖**: Task 3.4
- **验收**: 两个Tab切换，草稿和云端订单分开显示

---

### 阶段四：业务流程集成

#### Task 4.1: 实现商品同步完整流程
- **文件**: 涉及 Task 2.x, Task 3.3
- **依赖**: Task 2.x, Task 3.3 完成
- **验收**: 从检查更新到下载完成的完整流程

#### Task 4.2: 实现采购单提交流程
- **文件**: 涉及 Task 3.2, Task 3.4
- **依赖**: Task 3.2, Task 3.4 完成
- **验收**: 草稿保存→提交申请→云端创建订单→清空购物车

---

## 任务状态

```
[ ] Task 1.1: 创建 CartFloatBar 购物车悬浮栏组件
[ ] Task 1.2: 创建 CartPanel 购物车详情面板组件
[ ] Task 1.3: 创建 SyncDialog 同步进度对话框组件
[ ] Task 2.1: 创建 product/checkUpdate 云函数
[ ] Task 2.2: 创建 product/getAllProducts 云函数
[ ] Task 3.1: 改造商品列表页 - 增加购物车悬浮栏
[ ] Task 3.2: 改造商品详情页 - 增加购物车悬浮栏
[ ] Task 3.3: 改造主页 - 增加更新检查逻辑
[ ] Task 3.4: 重构购物车页面 - 改为草稿管理
[ ] Task 3.5: 改造我的提报页面 - 区分草稿和云端订单
[ ] Task 4.1: 实现商品同步完整流程
[ ] Task 4.2: 实现采购单提交流程
```

---

## 详细任务描述

### Task 1.1: 创建 CartFloatBar 购物车悬浮栏组件

**需求**: REQ-2.1, REQ-2.2, REQ-2.3, REQ-2.4

**实现要点**:
- 使用组件 `Behavior` 监听 `wx.getStorageSync('cart')` 变化
- 计算总数量：`cart.reduce((sum, item) => sum + item.quantity, 0)`
- 计算总金额：`cart.reduce((sum, item) => sum + item.purchasePrice * item.quantity, 0)`
- 点击事件 `bindtap="onExpand"` 触发面板展开
- 提交按钮 `bindtap="onSubmit"` 跳转到购物车页面

**文件**:
- `components/cart-float-bar/index.wxml`
- `components/cart-float-bar/index.wxss`
- `components/cart-float-bar/index.js`
- `components/cart-float-bar/index.json`

---

### Task 1.2: 创建 CartPanel 购物车详情面板组件

**需求**: REQ-2.4, REQ-2.5, REQ-2.6, REQ-2.7

**实现要点**:
- 使用 `slot` 或直接内嵌实现
- 数量修改：`bindtap="onDecrease"` / `bindtap="onIncrease"`
- 删除：`bindtap="onDelete"`
- 清空：`bindtap="onClearAll"`
- 数据变化时同步到 `wx.setStorageSync('cart', cart)`

**文件**:
- `components/cart-panel/index.wxml`
- `components/cart-panel/index.wxss`
- `components/cart-panel/index.js`
- `components/cart-panel/index.json`

---

### Task 1.3: 创建 SyncDialog 同步进度对话框组件

**需求**: REQ-1.3, REQ-1.4, REQ-1.9

**实现要点**:
- `properties`: visible, progress, statusText, error
- 使用 `wx.showModal` 或自定义浮层实现
- 进度条使用 CSS `width: {{progress}}%`
- 错误状态显示重试按钮

**文件**:
- `components/sync-dialog/index.wxml`
- `components/sync-dialog/index.wxss`
- `components/sync-dialog/index.js`
- `components/sync-dialog/index.json`

---

### Task 2.1: 创建 product/checkUpdate 云函数

**需求**: REQ-1.1, REQ-1.2

**实现要点**:
- 获取系统配置表中的 `productVersion`
- 比较 `currentVersion` 与 `productVersion`
- 返回 `{ hasUpdate: boolean, latestVersion: string }`

**文件**:
- `cloudfunctions/product/checkUpdate/index.js`
- `cloudfunctions/product/checkUpdate/package.json`

---

### Task 2.2: 创建 product/getAllProducts 云函数

**需求**: REQ-1.6

**实现要点**:
- 查询商品表返回全量数据
- 包含 version 信息
- 支持分页或一次性返回

**文件**:
- `cloudfunctions/product/getAllProducts/index.js`
- `cloudfunctions/product/getAllProducts/package.json`

---

### Task 3.1: 改造商品列表页

**需求**: REQ-2.1

**实现要点**:
- 在 `product-list.wxml` 底部添加 `<cart-float-bar />`
- 引入组件：`usingComponents: { 'cart-float-bar': '/components/cart-float-bar/index' }`
- 商品卡片添加快速添加按钮 `catchtap="onQuickAdd"`

**文件**:
- `pages/product/product-list.wxml` (修改)
- `pages/product/product-list.js` (修改)
- `pages/product/product-list.json` (修改)

---

### Task 3.2: 改造商品详情页

**需求**: REQ-2.2

**实现要点**:
- 底部操作栏改为 `<cart-float-bar />`
- 当前商品默认添加一件到购物车（可选）
- 或提供"加入采购清单"按钮

**文件**:
- `pages/product/product-detail.wxml` (修改)
- `pages/product/product-detail.js` (修改)

---

### Task 3.3: 改造主页 - 增加更新检查

**需求**: REQ-1.1, REQ-1.2, REQ-1.3, REQ-1.5, REQ-1.6, REQ-1.7, REQ-1.8

**实现要点**:
- `onLoad` 时调用 `product/checkUpdate`
- 有更新时 `wx.showModal` 提示
- 点击更新后 `this.selectComponent('#syncDialog').show()`
- 执行同步：`清空本地` → `下载商品` → `下载图片` → `更新版本`
- 同步完成关闭对话框

**文件**:
- `pages/index/index.js` (修改)
- `pages/index/index.json` (修改，引入组件)

---

### Task 3.4: 重构购物车页面 - 改为草稿管理

**需求**: REQ-3.2, REQ-3.3, REQ-3.6, REQ-3.7

**实现要点**:
- 页面分为两个区域：当前购物车、草稿采购单
- 支持从购物车创建草稿
- 草稿列表：查看、编辑、删除、提交
- 提交后调用 `purchase/createOrder` 云函数

**文件**:
- `pages/purchase/cart.js` (重构)
- `pages/purchase/cart.wxml` (重构)
- `pages/purchase/cart.wxss` (重构)

---

### Task 3.5: 改造我的提报页面

**需求**: REQ-3.8

**实现要点**:
- 使用 `wx:if` 切换"草稿"和"已提交"Tab
- 草稿Tab：读取 `wx.getStorageSync('draftOrders')`
- 已提交Tab：调用云函数获取云端订单

**文件**:
- `pages/purchase/my-orders.js` (修改)
- `pages/purchase/my-orders.wxml` (修改)

---

## 执行顺序

```
阶段一（可并行）     阶段二（依赖阶段一基础）   阶段三（依赖阶段一二）   阶段四
    │                       │                        │                   │
    ├── Task 1.1 ───────────┤                        │                   │
    ├── Task 1.2            │                        │                   │
    ├── Task 1.3            │                        │                   │
    │                       │                        │                   │
    │                       ├── Task 2.1              │                   │
    │                       └── Task 2.2              │                   │
    │                                                │                   │
    │                                                ├── Task 3.1         │
    │                                                ├── Task 3.2         │
    │                                                ├── Task 3.3 ────────┤
    │                                                ├── Task 3.4 ────────┤
    │                                                └── Task 3.5         │
    │                                                                     │
    │                                                                     ├── Task 4.1
    │                                                                     └── Task 4.2
```
